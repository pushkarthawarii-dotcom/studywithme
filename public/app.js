import { answerLabel as label, explanationLanguage, hasBilingualWorkedSolution, hasExplanation, hasWorkedSolution, renderExplanation } from './solution.js';
import { diagram } from './diagram.js';
const $=(selector)=>document.querySelector(selector);
const params=new URLSearchParams(location.search);
const page=document.body.dataset.page;
const escape=(value)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stored=(key,fallback)=>{
  try{return JSON.parse(localStorage.getItem('swm:'+key))??fallback;}catch{return fallback;}
};
const save=(key,value)=>{try{localStorage.setItem('swm:'+key,JSON.stringify(value));}catch{}};
const data={attempts:stored('attempts',[]),bookmarks:new Set(stored('bookmarks',[])),wrong:new Set(stored('wrong',[])),seen:new Set(stored('seen',[])),language:stored('language','en')};
const questionDetails=new Map();
async function loadQuestionDetails(question){
  if(!question.detailGroup || question.promptMarkup)return;
  const group=question.detailGroup;
  if(!questionDetails.has(group)){
    questionDetails.set(group,fetch('/question-details/'+encodeURIComponent(group)+'.json').then(response=>{
      if(!response.ok)throw Error('question details');
      return response.json();
    }).catch(error=>{questionDetails.delete(group);throw error;}));
  }
  const details=(await questionDetails.get(group))[question.id];
  if(!details?.promptMarkup)throw Error('missing question details');
  Object.assign(question,details);
}
const viewer=$('.diagram-viewer');
const stage=viewer.querySelector('.diagram-stage');
const largeImage=stage.querySelector('img');
let zoom=1, trigger;
function updateZoom(){
  largeImage.style.width=Math.floor((stage.clientWidth-24)*zoom)+'px';
  viewer.querySelector('output').textContent=Math.round(zoom*100)+'%';
  viewer.querySelector('[data-zoom="-1"]').disabled=zoom===1;
  viewer.querySelector('[data-zoom="1"]').disabled=zoom===4;
}
document.addEventListener('click',event=>{
  const link=event.target.closest('[data-diagram]');
  if(!link||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  trigger=link;
  largeImage.alt=link.querySelector('img').alt;
  largeImage.src=link.href;
  zoom=1;
  viewer.showModal();
  updateZoom();
  stage.scrollTo(0,0);
});
viewer.querySelectorAll('[data-zoom]').forEach(button=>button.addEventListener('click',()=>{
  zoom=Math.max(1,Math.min(4,zoom+Number(button.dataset.zoom)*.5));
  updateZoom();
  if(button.disabled)stage.focus();
}));
viewer.addEventListener('close',()=>trigger?.focus());
window.addEventListener('resize',()=>{if(viewer.open)updateZoom();});
const menu=$('.menu');
if(params.get('mode')==='timed'&&page==='/practice'){document.querySelectorAll('nav a[aria-current="page"]').forEach(a=>a.removeAttribute('aria-current'));document.querySelectorAll('nav a[href^="/practice?mode=timed"]').forEach(a=>a.setAttribute('aria-current','page'));}
menu.addEventListener('click',()=>{
  const open=$('.sidebar').classList.toggle('open');
  menu.setAttribute('aria-expanded',open);
  menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&$('.sidebar').classList.contains('open')){menu.click();menu.focus();}
});
if(page==='/'){
  $('#attemptCount').textContent=data.attempts.length;
  $('#accuracy').textContent=data.attempts.length?Math.round(100*data.attempts.filter(a=>a.correct).length/data.attempts.length)+'%':'—';
  $('#revisionCount').textContent=data.wrong.size;
}
if($('#report')){
  $('[name=question]').value=params.get('id')||'';
  $('#report').addEventListener('submit',event=>{
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    const query=new URLSearchParams({title:'Question correction '+values.get('question'),body:values.get('details')});
    location.assign('https://github.com/pushkarthawarii-dotcom/studywithme/issues/new?'+query);
  });
}
function solution(q){
  const available=hasExplanation(q);
  const solutionTitle=q.solutionKind==='guided'?'Verified answer path':'Worked solution';
  const solutionLanguage=explanationLanguage(q,data.language);
  const state=available&&data.language!==solutionLanguage
    ?(solutionLanguage==='en'?'<p role="status">Hinglish is pending review. Showing the English solution.</p>'
      :'<p role="status">The English solution is pending review. Showing Hinglish.</p>'):'';
  const richAnswer=q.responseType==='integer'?'':(solutionLanguage==='hi'?q.optionMarkupHi?.[q.answer]:null)||q.optionMarkup?.[q.answer];
  const optionText=(solutionLanguage==='hi'?q.optionsHi?.[q.answer]:null)||q.options[q.answer];
  const answerText=!richAnswer&&optionText?' · '+escape(optionText):'';
  const answerImage=q.optionDiagrams?.[q.answer];
  return `<section class="solution"><h3>${available?solutionTitle:'Answer review'}</h3>
    ${available?`<div class="tabs" aria-label="Solution language">${[['en','English'],['hi','Hinglish']].map(([key,value])=>`<button class="button light" data-lang="${key}" data-language-area="solution" aria-pressed="${solutionLanguage===key}">${value}</button>`).join('')}</div>`:''}
    <div class="solution-answer"><strong>${q.original?'Answer':q.demo?'Demo answer':q.answerAuthority||'Official answer'} · ${label(q.answer,q)}${answerText}</strong>${richAnswer?`<div class="pyq-rich">${richAnswer}</div>`:''}${answerImage?`<img class="answer-image" src="${escape(answerImage)}" alt="${escape('Correct option '+label(q.answer,q))}">`:''}</div>
    ${state}${available?renderExplanation(q,solutionLanguage)+diagram(q.solutionDiagram,q.solutionAlt):q.solutionUrl?'':q.pdfFallback?'<p>The paper key gives the answer. The worked solution and chapter are pending review.</p>':'<p>Worked solution pending.</p>'}
    ${q.solutionUrl&&!available?`<p><a href="${escape(q.solutionUrl)}">${escape(q.attribution?'View solution on '+q.attribution:'View matched solution')} ↗</a></p>`:''}
    <a href="/report?id=${encodeURIComponent(q.id)}">Report an error</a></section>`;
}
function language(container,render){
  for(const img of container.querySelectorAll('.pyq-rich img')){
    if(img.closest('[data-option], [data-diagram]'))continue;
    const link=document.createElement('a');
    link.dataset.diagram='';
    link.href=img.currentSrc||img.src;
    link.setAttribute('aria-label','Enlarge diagram');
    img.replaceWith(link);
    link.append(img);
  }
  container.querySelectorAll('[data-lang]').forEach(button=>button.onclick=()=>{
    data.language=button.dataset.lang;save('language',data.language);render();
    container.querySelector('[data-lang='+data.language+'][data-language-area="'+button.dataset.languageArea+'"]')?.focus();
  });
}
const target=$('#practice')||$('#publicSolution');
if(target){
  try{
    const response=await fetch('/catalog.json');
    if(!response.ok)throw Error('catalog');
    const catalog=await response.json();
    if(page.startsWith('/solutions/')){
      const q=catalog.questions.find(item=>item.id===target.dataset.id);
      if(q){
        await loadQuestionDetails(q);
        const render=()=>{target.innerHTML=solution(q);language(target,render);};
        render();
      }
    }else{
      const banks=catalog.originalLessons||[];
      const original=banks.find(bank=>bank.id===params.get('original'));
      if(params.has('original')&&!original&&page==='/practice'){
        target.innerHTML='<p>This Original Practice lesson is unavailable. <a href="/chapters">Browse chapters</a>.</p>';
      }else{
        const saved=page==='/bookmarks'?data.bookmarks:page==='/revision'?data.wrong:null;
        const savedLessons=saved?new Set([...saved].filter(id=>id.startsWith('original:')).map(id=>id.split(':')[1])):new Set();
        const toLoad=original?[original]:banks.filter(bank=>savedLessons.has(bank.id));
        const results=await Promise.allSettled(toLoad.map(async bank=>{
          const response=await fetch('/original/'+bank.id+'.json');
          if(!response.ok)throw Error('original bank');
          return response.json();
        }));
        if(original&&results[0].status==='rejected')throw results[0].reason;
        const loaded=results.flatMap(result=>result.status==='fulfilled'?result.value:[]);
        catalog.questions=original?loaded:[...catalog.questions,...loaded];
        practice(catalog,target,original,results.some(result=>result.status==='rejected'));
      }
    }
  }catch{target.textContent='Questions could not load. Refresh to try again.';}
}
function practice(catalog,root,original,partial){
  const timed=params.get('mode')==='timed'&&page==='/practice';
  const smartMix=timed&&params.get('mix')==='1';
  if(timed){$('h1').textContent='Timed tests';$('#practiceSubtitle').textContent='Build a timed set. Each correct answer earns 4 marks and each incorrect answer loses 1 mark.';}
  if(smartMix)$('#practiceSubtitle').textContent='Mixed retrieval practice across subjects and chapters. Choose a test length and time limit.';
  if(original){
    $('h1').textContent=timed?'Timed Original Practice':'Original Practice';
    $('#practiceSubtitle').textContent=original.exam+' · '+original.subject+' · '+original.chapter;
  }
  if(page==='/bookmarks')$('#practiceSubtitle').textContent='Review questions saved on this device.';
  if(page==='/revision')$('#practiceSubtitle').textContent='Oldest missed questions appear first. A correct attempt clears the question from this spaced revision set.';
  const lastAttempt=new Map(data.attempts.map(attempt=>[attempt.id,attempt.at]));
  const pool=catalog.questions.filter(q=>page==='/bookmarks'?data.bookmarks.has(q.id):page==='/revision'?data.wrong.has(q.id):true);
  if(page==='/revision')pool.sort((a,b)=>(lastAttempt.get(a.id)||0)-(lastAttempt.get(b.id)||0));
  const fields=original?[]:[['exam','Exam'],['year','Year'],['shift','Shift / booklet'],['subject','Subject'],['chapter','Chapter']];
  const filters=Object.fromEntries(fields.map(([key])=>[key,params.get(key)||'']));
  let listingPage=0;
  let includeDemo=params.get('demo')==='1';
  let solvedOnly=params.get('solved')==='1';
  let bilingualOnly=params.get('bilingual')==='1';
  let set=[],current=0,selected={},checked=new Set(),deadline=0,clock,finished=false,revisit=false;
  function values(q,key){return key==='exam'?q.exams:[String(q[key]??'')].filter(Boolean);}
  function eligible(){return pool.filter(q=>(includeDemo||!q.demo||page!=='/practice')&&(!solvedOnly||hasWorkedSolution(q))&&(!bilingualOnly||hasBilingualWorkedSolution(q)));}
  function results(){return eligible().filter(q=>fields.every(([key])=>!filters[key]||values(q,key).includes(filters[key])));}
  function choices(index){
    const [key]=fields[index];
    return [...new Set(eligible().filter(q=>fields.slice(0,index).every(([parent])=>!filters[parent]||values(q,parent).includes(filters[parent]))).flatMap(q=>values(q,key)))];
  }
  function catalogView(){
    clearInterval(clock);
    const matches=results();
    const perPage=25;
    const lastPage=Math.max(0,Math.ceil(matches.length/perPage)-1);
    listingPage=Math.min(listingPage,lastPage);
    const pageStart=listingPage*perPage;
    const displayed=matches.slice(pageStart,pageStart+perPage);
    root.innerHTML=`<section class="panel">
      ${partial?'<p>Some saved Original Practice questions could not load. Refresh to retry.</p>':''}
      <div class="filters">${fields.map(([key,title],index)=>{
        const options=[...new Set([...choices(index),...(filters[key]?[filters[key]]:[])])].sort();
        if(key==='year')options.reverse();
        return `<label>${title}<select aria-label="${title}" data-filter="${key}"><option value="">All</option>${options.map(val=>`<option ${filters[key]===val?'selected':''}>${escape(val)}</option>`).join('')}</select></label>`;
      }).join('')}</div>
      ${page==='/practice'&&!original?`<label class="demo-toggle"><input id="show-demo" type="checkbox" ${includeDemo?'checked':''}> Include demo questions</label><label class="demo-toggle"><input id="solved-only" type="checkbox" ${solvedOnly?'checked':''}> Only questions with worked solutions</label><label class="demo-toggle"><input id="bilingual-only" type="checkbox" ${bilingualOnly?'checked':''}> English + Hinglish worked solutions</label>`:''}
      <p>${matches.length} ${original?'original questions':'available'} · ${matches.filter(hasWorkedSolution).length} with worked solutions${matches.some(q=>q.demo)?' · '+matches.filter(q=>q.demo).length+' demo':''}</p>
      ${timed?`<label>Questions in this test<select id="test-length"><option value="10">10 questions</option><option value="20" selected>20 questions</option><option value="45">45 questions</option><option value="75">75 questions</option>${filters.shift&&matches.length?`<option value="${matches.length}">All ${matches.length} available questions</option>`:''}</select></label>`:''}
      ${timed?'<label>Time limit<select id="duration"><option value="5">5 minutes</option><option value="10" selected>10 minutes</option><option value="20">20 minutes</option><option value="60">60 minutes</option><option value="180">180 minutes</option></select></label>':''}
      <div class="actions"><button class="button primary" id="begin" ${matches.length?'':'disabled'}>${timed?'Start test':'Start practice'} →</button>${original?'<a href="/chapters" class="button light">Browse chapters</a>':'<button class="button light" id="reset">Reset filters</button>'}${page==='/practice'?`<a class="button light" href="/practice?${new URLSearchParams({...Object.fromEntries(Object.entries(filters).filter(([,value])=>value)),...(timed?{}:{mode:'timed'}),...(original?{original:original.id}:{}),...(includeDemo?{demo:'1'}:{}),...(solvedOnly?{solved:'1'}:{}),...(bilingualOnly?{bilingual:'1'}:{})})}">${timed?'Switch to practice':'Use these filters for a timed test'}</a>`:''}</div>
    </section>${matches.length&&!timed?`<section class="panel question-catalog"><h2>Questions</h2><ul class="catalog-list">${displayed.map((q,i)=>`<li><button class="button light" data-open="${pageStart+i}"><small class="catalog-meta">${escape(q.exams?.[0]||'')} · ${escape(q.subject)} · ${escape(q.original?'Original':q.demo?'Demo':q.year+' · '+q.shift)}</small><strong>${escape(q.chapter)}</strong><span class="catalog-prompt">${escape(q.prompt||'Open question to view the original image.')}</span></button>${hasWorkedSolution(q)?'<span class="question-worked">Worked solution</span>':''}</li>`).join('')}</ul>${lastPage?`<nav class="actions" aria-label="Question pages"><button class="button light" data-list-page="-1" ${listingPage===0?'disabled':''}>Previous page</button><span>Page ${listingPage+1} of ${lastPage+1}</span><button class="button light" data-list-page="1" ${listingPage===lastPage?'disabled':''}>Next page</button></nav>`:''}</section>`:!matches.length?'<p>No questions match this set.</p>':''}`;
    root.querySelectorAll('[data-filter]').forEach(control=>control.onchange=()=>{
      filters[control.dataset.filter]=control.value;
      listingPage=0;
      const key=control.dataset.filter;
      const changed=fields.findIndex(([field])=>field===key);
      fields.forEach(([field],index)=>{
        if(index>changed&&filters[field]&&!choices(index).includes(filters[field]))filters[field]='';
      });
      catalogView();
      root.querySelector('[data-filter='+key+']')?.focus();
    });
    if($('#show-demo'))$('#show-demo').onchange=event=>{includeDemo=event.target.checked;listingPage=0;catalogView();$('#show-demo').focus();};
    if($('#solved-only'))$('#solved-only').onchange=event=>{solvedOnly=event.target.checked;listingPage=0;catalogView();$('#solved-only').focus();};
    if($('#bilingual-only'))$('#bilingual-only').onchange=event=>{bilingualOnly=event.target.checked;listingPage=0;catalogView();$('#bilingual-only').focus();};
    if($('#reset'))$('#reset').onclick=()=>{fields.forEach(([key])=>filters[key]='');listingPage=0;catalogView();};
    root.querySelectorAll('[data-list-page]').forEach(button=>button.onclick=()=>{
      listingPage+=Number(button.dataset.listPage);
      catalogView();
      const next=root.querySelector('[data-list-page="'+button.dataset.listPage+'"]');
      (next.disabled?root.querySelector('[data-open]'):next)?.focus();
    });
    $('#begin').onclick=()=>{
      const length=$('#test-length');
      const picked=length?(smartMix?interleave(matches,Number(length.value)):sample(matches,Number(length.value))):matches;
      if(length){picked.forEach(q=>data.seen.add(q.id));save('seen',[...data.seen]);}
      start(picked,0,timed?Number($('#duration').value):0);
    };
    root.querySelectorAll('[data-open]').forEach(button=>button.onclick=()=>start(matches,Number(button.dataset.open),0));
  }
  function sample(matches,count){
    let items=[...matches.filter(q=>!data.seen.has(q.id)),...matches.filter(q=>data.seen.has(q.id))];
    const fresh=items.findIndex(q=>data.seen.has(q.id));
    const boundary=fresh<0?items.length:fresh;
    for(let i=0;i<boundary;i++){
      const j=i+Math.floor(Math.random()*(boundary-i));
      [items[i],items[j]]=[items[j],items[i]];
    }
    if(boundary<count){
      for(let i=boundary;i<items.length;i++){
        const j=i+Math.floor(Math.random()*(items.length-i));
        [items[i],items[j]]=[items[j],items[i]];
      }
    }
    return items.slice(0,count);
  }
  function interleave(matches,count){
    const groups=new Map();
    for(const q of matches){const key=q.subject+'|'+q.chapter;(groups.get(key)||groups.set(key,[]).get(key)).push(q);}
    const queues=[...groups.values()].map(group=>sample(group,group.length));
    const picked=[];
    while(picked.length<count&&queues.some(group=>group.length)){
      for(const group of queues.sort(()=>Math.random()-.5))if(group.length&&picked.length<count)picked.push(group.shift());
    }
    return picked;
  }
  function start(matches,index,minutes){
    set=matches;current=index;finished=false;revisit=false;selected={};checked=new Set();
    deadline=minutes?Date.now()+minutes*60000:0;
    questionView(true);
    if(minutes)clock=setInterval(tick,200);
  }
  function tick(){
    const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
    if($('#clock'))$('#clock').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
    if(!remaining)finish();
  }
  function record(q){
    if(selected[q.id]===undefined)return;
    const correct=selected[q.id]===q.answer;
    data.attempts.push({id:q.id,correct,at:Date.now(),subject:q.subject,chapter:q.chapter,demo:!!q.demo});
    if(correct)data.wrong.delete(q.id);else data.wrong.add(q.id);
    save('attempts',data.attempts);save('wrong',[...data.wrong]);window.dispatchEvent(new Event('swm-progress'));
  }
  function finish(){
    if(finished)return;
    finished=true;clearInterval(clock);
    if(timed)set.forEach(record);
    const answered=set.filter(q=>selected[q.id]!==undefined&&(timed||checked.has(q.id)));
    const correct=answered.filter(q=>selected[q.id]===q.answer).length;
    const incorrect=answered.length-correct;
    root.innerHTML=`<section class="panel"><h2 tabindex="-1">Set results</h2><p>${correct} correct · ${incorrect} incorrect · ${set.length-answered.length} skipped</p>${timed?`<p><strong>${4*correct-incorrect} / ${4*set.length} marks</strong></p>`:''}<div class="actions"><button class="button light" id="review">Review answers</button><a class="button primary" href="/revision">Open revision</a><button class="button light" id="back">Back to filters</button></div></section>`;
    root.querySelector('h2').focus();
    $('#review').onclick=()=>{revisit=true;current=0;questionView(true);};
    $('#back').onclick=()=>location.reload();
  }
  function questionView(moveFocus=false){
    const q=set[current],reveal=finished||checked.has(q.id);
    if(q.detailGroup&&!q.promptMarkup){
      const activeSet=set;
      root.innerHTML='<p>Loading question…</p>';
      loadQuestionDetails(q).then(()=>{
        if(set===activeSet&&set[current]===q&&(!finished||revisit))questionView(moveFocus);
      }).catch(()=>{
        if(set!==activeSet||set[current]!==q||(finished&&!revisit))return;
        root.innerHTML='<p>Question could not load.</p><button class="button light" id="retry-question">Retry</button> <a href="/practice">Back to practice</a>';
        $('#retry-question').onclick=()=>questionView(true);
      });
      return;
    }
    const bookmark=data.bookmarks.has(q.id);
    const integer=q.responseType==='integer';
    const bilingualQuestion=Boolean(q.promptMarkupHi||q.promptHi);
    const questionLanguage=data.language==='hi'&&bilingualQuestion?'hi':'en';
    const questionText=(questionLanguage==='hi'?q.promptHi:null)||q.prompt;
    const options=(questionLanguage==='hi'?q.optionsHi:null)||q.options;
    const promptMarkup=questionLanguage==='hi'?q.promptMarkupHi:q.promptMarkup;
    const optionMarkup=questionLanguage==='hi'?q.optionMarkupHi:q.optionMarkup;
    root.innerHTML=`<section class="panel question-workspace"><div class="questionbar"><span>${current+1} / ${set.length} · ${escape(q.subject)} · ${escape(q.chapter)} · <strong>${q.original?'Original Practice':q.demo?'DEMO':escape(q.year+' · '+q.shift)}</strong></span>${timed&&!finished?'<strong id="clock" role="timer"></strong>':''}</div><div class="question-main">
      ${bilingualQuestion?`<div class="tabs" aria-label="Question language">${[['en','English'],['hi','Hinglish']].map(([key,value])=>`<button type="button" class="button light" data-lang="${key}" data-language-area="question" aria-pressed="${questionLanguage===key}">${value}</button>`).join('')}</div>`:''}
      ${promptMarkup?`<h2 class="visually-hidden" tabindex="-1">Question ${current+1}</h2><div class="question-title pyq-rich" lang="${questionLanguage==='hi'?'hi-Latn':'en'}">${promptMarkup}</div>`:`<h2 class="question-title math" lang="${questionLanguage==='hi'?'hi-Latn':'en'}" tabindex="-1">${escape(questionText||'Use the question image below.')}</h2>`}${diagram(q.diagram,q.alt,q.sourcePrompt?'Enlarge question':'Enlarge diagram')}${q.questionImage?diagram(q.questionImage,'Original question '+q.officialId+' and numbered options from the booklet','Enlarge question'):''}
      ${integer?`<div class="form"><label>Integer answer<input id="integer-answer" inputmode="numeric" maxlength="7" aria-describedby="integer-hint" value="${escape(selected[q.id])}" ${reveal?'readonly':''}></label><p id="integer-hint">${reveal?(selected[q.id]===undefined?'Skipped':selected[q.id]===q.answer?'Correct':'Incorrect'):'Enter a whole number.'}</p></div>`:
      `<div class="options" aria-label="Answer options" lang="${questionLanguage==='hi'?'hi-Latn':'en'}">${options.map((option,i)=>`<div class="option ${reveal?(i===q.answer?'correct':i===selected[q.id]?'wrong':''):''}" data-option="${i}" role="button" tabindex="${reveal?-1:0}" aria-pressed="${selected[q.id]===i}" aria-disabled="${reveal}"><span>${label(i,q)}</span>${optionMarkup?.[i]?`<div class="pyq-rich">${optionMarkup[i]}</div>`:escape(option||(!q.optionDiagrams?.[i]?'Option '+label(i,q):''))}${q.optionDiagrams?.[i]?`<img class="option-image" src="${escape(q.optionDiagrams[i])}" alt="${escape(q.optionAlts?.[i]||'Source image for option '+label(i,q))}">`:''}</div>`).join('')}</div>`}
      </div><aside class="question-side"><button class="button light" id="bookmark" aria-pressed="${bookmark}">${bookmark?'★ Saved':'☆ Add to revision deck'}</button>${reveal?solution(q):'<section class="solution solution-locked"><h3>Worked solution</h3><p>'+ (timed?'Solutions unlock after you submit the test.':'Answer the question to unlock the walkthrough.')+'</p></section>'}
      <div class="actions"><button class="button light" id="previous" ${current===0?'disabled':''}>← Previous</button>${!timed&&!reveal?`<button class="button primary" id="check" ${selected[q.id]===undefined?'disabled':''}>Check answer</button>`:''}<button class="button light" id="next" ${current===set.length-1?'disabled':''}>Next →</button>${revisit?'<button class="button light" id="restart">Back to filters</button>':'<button class="button light" id="finish">'+(timed?'Submit test':'Finish set')+'</button>'}</div>
      ${timed&&!finished?`<div class="testgrid" aria-label="Jump to question">${set.map((item,i)=>`<button class="button light ${selected[item.id]!==undefined?'answered':''}" data-jump="${i}" aria-label="Question ${i+1}${selected[item.id]!==undefined?', answered':''}" ${i===current?'aria-current="step"':''}>${i+1}</button>`).join('')}</div>`:''}
    </aside></section>`;
    if(moveFocus)root.querySelector('h2').focus();
    if(timed&&!finished){
      tick();
      if(finished)return;
    }
    $('#bookmark').onclick=()=>{
      if(data.bookmarks.has(q.id))data.bookmarks.delete(q.id);else data.bookmarks.add(q.id);
      save('bookmarks',[...data.bookmarks]);questionView();$('#bookmark').focus();
    };
    if(!reveal)root.querySelectorAll('[data-option]').forEach(btn=>{
      btn.onclick=()=>{
        if(timed&&Date.now()>=deadline){finish();return;}
        selected[q.id]=Number(btn.dataset.option);questionView();
        root.querySelector('[data-option="'+btn.dataset.option+'"]')?.focus();
      };
      btn.onkeydown=event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();btn.click();}
      };
    });
    if(integer&&!reveal){
      const input=$('#integer-answer'), check=$('#check');
      input.oninput=()=>{
        if(timed&&Date.now()>=deadline){finish();return;}
        const value=input.value.trim().replace(/^−/,'-');
        const valid=/^-?\d{1,6}$/.test(value);
        if(valid)selected[q.id]=Number(value);else delete selected[q.id];
        input.setAttribute('aria-invalid',String(Boolean(value&&!valid)));
        if(check)check.disabled=!valid;
        const jump=root.querySelector('[aria-current="step"]');
        if(jump){
          jump.classList.toggle('answered',valid);
          jump.setAttribute('aria-label','Question '+(current+1)+(valid?', answered':''));
        }
      };
      input.onkeydown=(event)=>{if(event.key==='Enter'&&check&&!check.disabled)check.click();};
    }
    if($('#check'))$('#check').onclick=()=>{checked.add(q.id);record(q);questionView();root.querySelector('.solution button')?.focus();};
    $('#previous').onclick=()=>{current--;questionView(true);};
    $('#next').onclick=()=>{current++;questionView(true);};
    if($('#finish'))$('#finish').onclick=finish;
    if($('#restart'))$('#restart').onclick=()=>location.reload();
    root.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>{current=Number(btn.dataset.jump);questionView(true);});
    language(root,questionView);
  }
  const direct=page==='/practice'&&!timed&&params.get('question');
  const directQuestion=direct&&pool.find(question=>question.id===direct);
  if(directQuestion)start([directQuestion],0);
  else catalogView();
}
