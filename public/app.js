import { answerLabel as label, explanationLanguage, hasBilingualWorkedSolution, hasExplanation, hasWorkedSolution, renderExplanation } from './solution.js';
import { diagram } from './diagram.js';
import { examMarks, examPapers, examPattern, examYears, mixedExam } from './exam.js';
import { draftQuestions, mockDraft, restoreMock, saveMockDraft } from './mock-session.js';
import { mockRetryQuestions, reviewMock, scoredMockAttempts } from './mock-review.js';
import { dailyRevision, localDay, revisionHistory, revisionLabels, revisionReason, slowAttempt } from './revision.js';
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
if(page==='/practice'&&['timed','exam'].includes(params.get('mode'))){
  document.querySelectorAll('nav a[aria-current="page"]').forEach(a=>a.removeAttribute('aria-current'));
  if(params.get('mode')==='exam')document.querySelectorAll('nav a[href="/practice?mode=exam"]').forEach(a=>a.setAttribute('aria-current','page'));
}
menu.addEventListener('click',()=>{
  const open=$('.sidebar').classList.toggle('open');
  menu.setAttribute('aria-expanded',open);
  menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&$('.sidebar').classList.contains('open')){menu.click();menu.focus();}
});
if(page==='/'){
  const answered=data.attempts.filter(a=>!a.skipped);
  $('#attemptCount').textContent=answered.length;
  $('#accuracy').textContent=answered.length?Math.round(100*answered.filter(a=>a.correct).length/answered.length)+'%':'—';
  const history=revisionHistory(data.attempts,data.wrong);
  $('#revisionCount').textContent=[...history.byId.values()].filter(attempt=>
    revisionReason({exams:[attempt.exam]},attempt)
  ).length;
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
        const saved=page==='/bookmarks'?data.bookmarks:page==='/revision'?new Set([...data.wrong,...data.attempts.map(attempt=>attempt.id)]):null;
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
  const realExam=params.get('mode')==='exam'&&page==='/practice'&&!original;
  const timed=realExam||params.get('mode')==='timed'&&page==='/practice';
  const smartMix=timed&&params.get('mix')==='1';
  const retryId=page==='/practice'&&!timed&&!original?params.get('retry-mock'):null;
  const retryMock=retryId?stored('mock-results',[]).find(result=>result.id===retryId):null;
  const retryResultUrl='/performance?mock='+encodeURIComponent(retryId||'')+'#mock-result';
  if(timed&&!realExam){$('h1').textContent='Timed tests';$('#practiceSubtitle').textContent='Build a timed set. Each correct answer earns 4 marks and each incorrect answer loses 1 mark.';}
  if(smartMix)$('#practiceSubtitle').textContent='Mixed retrieval practice across subjects and chapters. Choose a test length and time limit.';
  if(original){
    $('h1').textContent=timed?'Timed Original Practice':'Original Practice';
    $('#practiceSubtitle').textContent=original.exam+' · '+original.subject+' · '+original.chapter;
  }
  if(page==='/bookmarks')$('#practiceSubtitle').textContent='Review questions saved on this device.';
  const isRevision=page==='/revision';
  if(isRevision){
    $('h1').textContent='Smart Revision';
    $('#practiceSubtitle').textContent='Review incorrect, skipped and slow questions from your practice and tests.';
  }
  if(realExam){
    $('h1').textContent='Real Exam Mode';
    $('#practiceSubtitle').textContent='Take a full-length JEE Main Paper 1 or NEET UG mock.';
  }
  const pool=catalog.questions.filter(q=>page==='/bookmarks'?data.bookmarks.has(q.id):true);
  let history=isRevision?revisionHistory(data.attempts,data.wrong):null;
  let revisionFilter='all';
  const latestExam=data.attempts.slice().reverse().find(a=>!a.demo&&a.exam)?.exam||'';
  let revisionExam=params.get('exam')??stored('revision-exam',latestExam);
  if(!['','JEE Main','NEET'].includes(revisionExam))revisionExam='';
  let realExamName=params.get('exam')==='NEET'?'NEET':'JEE Main';
  let realYear=examYears.includes(Number(params.get('year')))?Number(params.get('year')):examYears[0];
  let realPaperIndex=0;
  let activeExam=null, examSections=[], mockQuestionKeys=[], reviewIndexes=null, marked=new Set(), visited=new Set(), onlyMarked=false;
  let activeDaily=null, secondsById={}, timing=null;
  const fields=original?[]:[['exam','Exam'],['year','Year'],['shift','Shift / booklet'],['subject','Subject'],['chapter','Chapter']];
  const filters=Object.fromEntries(fields.map(([key])=>[key,params.get(key)||'']));
  let listingPage=0;
  let includeDemo=params.get('demo')==='1';
  let solvedOnly=params.get('solved')==='1';
  let bilingualOnly=params.get('bilingual')==='1';
  let set=[],current=0,selected={},checked=new Set(),deadline=0,clock,finished=false,revisit=false;
  function values(q,key){return key==='exam'?q.exams:[String(q[key]??'')].filter(Boolean);}
  function revisionCategory(q){
    return revisionReason(q,history?.byId.get(q.id));
  }
  function eligible(){return pool.filter(q=>(!isRevision||revisionCategory(q)&&(revisionFilter==='all'||revisionCategory(q)===revisionFilter))&&(includeDemo||!q.demo||page!=='/practice')&&(!isRevision||!q.demo&&(!revisionExam||q.exams.includes(revisionExam)))&&(!solvedOnly||hasWorkedSolution(q))&&(!bilingualOnly||hasBilingualWorkedSolution(q)));}
  function results(){return eligible().filter(q=>fields.every(([key])=>!filters[key]||values(q,key).includes(filters[key])));}
  function choices(index){
    const [key]=fields[index];
    return [...new Set(eligible().filter(q=>fields.slice(0,index).every(([parent])=>!filters[parent]||values(q,parent).includes(filters[parent]))).flatMap(q=>values(q,key)))];
  }
  function revisionPanel(){
    const today=localDay();
    const key=revisionExam||'all';
    const revisions=stored('daily-revision',{});
    const existing=revisions[key];
    const lookup=new Map(pool.filter(q=>!q.demo&&(!revisionExam||q.exams.includes(revisionExam))).map(q=>[q.id,q]));
    const daily=existing?.day===today?existing:{
      day:today, completed:[], items:dailyRevision([...lookup.values()],history),
    };
    const pending=daily.items.filter(item=>lookup.has(item.id)&&!daily.completed.includes(item.id));
    const complete=daily.items.filter(item=>daily.completed.includes(item.id)).length;
    const counts={wrong:0,skipped:0,slow:0};
    for(const q of lookup.values()){
      const reason=revisionCategory(q);
      if(reason)counts[reason]++;
    }
    root.insertAdjacentHTML('afterbegin',`<section class="panel revision-today">
      <h2>Today's revision</h2><div class="revision-controls"><label>Exam<select id="revision-exam">
        ${[['','All exams'],['JEE Main','JEE Main'],['NEET','NEET UG']].map(([value,title])=>`<option value="${value}" ${revisionExam===value?'selected':''}>${title}</option>`).join('')}
      </select></label><button class="button primary" id="daily-start" ${pending.length?'':'disabled'}>${complete?'Continue revision':'Start revision'}${pending.length?' · '+pending.length+' questions':''}</button></div>
      <p>${complete} / ${daily.items.length} completed today. Repeated mistakes and weak chapters come first.</p>
      <div class="actions" aria-label="Revision categories">${[['all','All'],...Object.entries(revisionLabels).filter(([id])=>id!=='new')].map(([id,title])=>`<button class="button light" data-revision="${id}" aria-pressed="${revisionFilter===id}">${title} · ${id==='all'?Object.values(counts).reduce((a,b)=>a+b,0):counts[id]}</button>`).join('')}</div>
      </section>`);
    $('#revision-exam').onchange=event=>{
      revisionExam=event.target.value;
      save('revision-exam',revisionExam);
      listingPage=0;
      catalogView();
      $('#revision-exam').focus();
    };
    root.querySelectorAll('[data-revision]').forEach(button=>button.onclick=()=>{
      revisionFilter=button.dataset.revision;
      listingPage=0;
      catalogView();
      root.querySelector('[data-revision="'+revisionFilter+'"]').focus();
    });
    $('#daily-start').onclick=()=>{
      save('revision-exam',revisionExam);
      revisions[key]=daily;
      save('daily-revision',revisions);
      activeDaily={key,daily};
      start(pending.map(item=>lookup.get(item.id)),0,0);
    };
  }

  function examSetup(){
    let saved=mockDraft();
    if(saved&&stored('attempts',[]).some(attempt=>attempt.mockId===saved.runId)){
      saveMockDraft(null);
      saved=null;
    }
    const pattern=examPattern(realExamName,realYear);
    const papers=examPapers(pool,realExamName,realYear);
    // Preserve the selected sitting while changing unrelated controls.
    if(realPaperIndex>=papers.length)realPaperIndex=-1;
    const mixed=mixedExam(pool,realExamName,realYear);
    if(realPaperIndex<0&&!mixed&&papers.length)realPaperIndex=0;
    const test=realPaperIndex<0?mixed:papers[realPaperIndex];
    const total=pattern.sections.reduce((sum,section)=>sum+section.count,0);
    const optional=pattern.sections.filter(section=>section.limit<section.count);
    root.innerHTML=`${saved?`<section class="panel saved-mock"><h2>Saved mock</h2>
      <p>${escape(saved.exam)} ${escape(saved.year)} · ${escape(saved.title)} · ${Date.now()>=saved.deadline?'Time expired':Object.keys(saved.selected||{}).length+' answers saved'}</p>
      <p>The timer keeps running while you are away. Use this tab to resume.</p>
      <div class="actions"><button class="button primary" id="mock-resume">${Date.now()>=saved.deadline?'Open expired mock':'Resume mock'}</button><button class="button light" id="mock-discard">Discard saved mock</button></div>
      </section><dialog id="discard-mock-dialog" aria-labelledby="discard-heading"><h2 id="discard-heading">Discard this saved mock?</h2>
      <p>Your saved answers for this mock will be removed.</p><form method="dialog" class="actions"><button class="button light">Keep mock</button><button type="button" id="discard-confirm" class="button primary">Discard mock</button></form></dialog>`:''}
      <section class="panel"><div class="filters">
      <label>Exam<select id="mock-exam"><option value="JEE Main" ${realExamName==='JEE Main'?'selected':''}>JEE Main · Paper 1</option><option value="NEET" ${realExamName==='NEET'?'selected':''}>NEET UG</option></select></label>
      <label>Year<select id="mock-year">${examYears.map(year=>`<option ${year===realYear?'selected':''}>${year}</option>`).join('')}</select></label>
      </div><label>Paper<select id="mock-paper" ${papers.length||mixed?'':'disabled'}>
      ${papers.map((paper,index)=>`<option value="${index}" ${index===realPaperIndex?'selected':''}>${escape(paper.title)}</option>`).join('')}
      ${mixed?`<option value="-1" ${realPaperIndex<0?'selected':''}>Mixed PYQ mock</option>`:''}
      </select></label>
      <p><strong>${total} questions · ${pattern.minutes} minutes · ${pattern.maxMarks} marks</strong></p>
      <p>Correct +4 · Incorrect −1 · Skipped 0</p>
      ${optional.length?`<p>Answer up to ${optional[0].limit} of ${optional[0].count} questions in each Section B. Maximum ${pattern.attempts} answers overall.</p>`:''}
      ${realPaperIndex<0&&mixed?`<p>Assembled from available PYQs from ${[...new Set(mixed.sections.flatMap(section=>section.questions.map(q=>q.year)))].sort().join(' and ')} using the ${realYear} exam pattern.</p>`:''}
      ${!test?'<p>A complete test for this pattern is currently unavailable.</p>':''}
      <p id="mock-status" role="status">${saved?'Resume or discard your saved mock to start another.':''}</p>
      <button class="button primary" id="mock-start" ${test&&!saved?'':'disabled'}>Start full mock</button>
      <a class="button light" href="/practice?mode=timed&amp;mix=1">Custom timed test</a></section>`;
    for(const [id,update] of [
      ['mock-exam',value=>{realExamName=value;realPaperIndex=0;}],
      ['mock-year',value=>{realYear=Number(value);realPaperIndex=0;}],
      ['mock-paper',value=>{realPaperIndex=Number(value);}],
    ]){
      document.getElementById(id).onchange=event=>{
        update(event.target.value);
        examSetup();
        document.getElementById(id).focus();
      };
    }
    $('#mock-start').onclick=()=>openMock(test,pattern);
    if(saved){
      $('#mock-resume').onclick=()=>{
        const restored=restoreMock(saved,pool);
        if(!restored){
          $('#mock-status').textContent='This saved paper changed in the question bank. Discard the saved mock to start a fresh paper.';
          return;
        }
        realExamName=saved.exam;realYear=saved.year;
        openMock(restored.test,restored.pattern,restored,saved.runId);
      };
      $('#mock-discard').onclick=()=>$('#discard-mock-dialog').showModal();
      $('#discard-confirm').onclick=()=>{
        if(!saveMockDraft(null)){
          $('#discard-mock-dialog').close();
          $('#mock-status').textContent='This browser could not remove the saved mock.';
          return;
        }
        examSetup();
        $('#mock-start').focus();
      };
    }
  }

  async function openMock(test,pattern,restored=null,runId=crypto.randomUUID()){
    const status=$('#mock-status');
    const controls=[...root.querySelectorAll('select,button')].filter(control=>!control.disabled);
    const questions=test.sections.flatMap(section=>section.questions);
    controls.forEach(control=>control.disabled=true);
    status.textContent='Loading the full paper…';
    try{
      await Promise.all(questions.map(loadQuestionDetails));
    }catch{
      status.textContent='Some questions could not load. Try opening the mock again.';
      controls.forEach(control=>control.disabled=false);
      return;
    }
    activeExam={...pattern,title:test.title,runId};
    examSections=test.sections.flatMap(section=>section.questions.map(()=>section));
    mockQuestionKeys=draftQuestions(questions);
    start(questions,restored?.current||0,pattern.minutes,restored);
  }

  function catalogView(){
    clearInterval(clock);
    if(isRevision)history=revisionHistory(data.attempts,data.wrong);
    const matches=results();
    if(isRevision)matches.sort((a,b)=>(history.byId.get(a.id)?.at||0)-(history.byId.get(b.id)?.at||0));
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
    if(isRevision)revisionPanel();
    $('#begin').onclick=()=>{
      activeDaily=null;
      const length=$('#test-length');
      const picked=length?(smartMix?interleave(matches,Number(length.value)):sample(matches,Number(length.value))):matches;
      if(length){picked.forEach(q=>data.seen.add(q.id));save('seen',[...data.seen]);}
      start(picked,0,timed?Number($('#duration').value):0);
    };
    root.querySelectorAll('[data-open]').forEach(button=>button.onclick=()=>{activeDaily=null;start(matches,Number(button.dataset.open),0);});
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
  function start(matches,index,minutes,restored=null){
    clearInterval(clock);
    set=matches;current=index;finished=false;revisit=false;selected={};checked=new Set();
    secondsById={};marked=new Set();visited=new Set();onlyMarked=false;timing=null;
    deadline=restored?.deadline??(minutes?Date.now()+minutes*60000:0);
    reviewIndexes=null;
    if(restored){
      ({selected,marked,visited,secondsById}=restored);
    }
    questionView(true);
    if(minutes&&!finished)clock=setInterval(tick,200);
  }
  function stopTiming(){
    if(!timing)return;
    secondsById[timing.id]=(secondsById[timing.id]||0)+(performance.now()-timing.since)/1000;
    timing=null;
  }
  function beginTiming(q){
    if(!finished&&!checked.has(q.id)&&!document.hidden)timing={id:q.id,since:performance.now()};
  }
  function storeMock(){
    if(!activeExam||finished)return;
    return saveMockDraft({
      exam:realExamName,year:realYear,title:activeExam.title,runId:activeExam.runId,deadline,current,
      questions:mockQuestionKeys,selected,secondsById,marked:[...marked],visited:[...visited],
    });
  }
  if(realExam){
    window.addEventListener('pagehide',()=>{stopTiming();storeMock();});
    window.addEventListener('pageshow',event=>{
      if(event.persisted&&activeExam&&!finished){
        if(mockDraft()?.runId!==activeExam.runId)location.reload();
        else questionView();
      }
    });
  }
  document.addEventListener('visibilitychange',()=>{
    stopTiming();
    storeMock();
    if(set.length&&root.querySelector('.question-workspace'))beginTiming(set[current]);
  });
  function tick(){
    const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
    if($('#clock'))$('#clock').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
    if(!remaining)finish();
  }
  function saveProgress(){
    save('attempts',data.attempts);
    save('wrong',[...data.wrong]);
    window.dispatchEvent(new Event('swm-progress'));
  }
  function record(q){
    const skipped=selected[q.id]===undefined;
    const correct=!skipped&&selected[q.id]===q.answer;
    data.attempts.push({
      id:q.id,correct,skipped,seconds:Math.round(secondsById[q.id]||0),at:Date.now(),
      exam:q.exams[0],subject:q.subject,chapter:q.chapter,demo:!!q.demo,
      ...(activeExam?{mockId:activeExam.runId}:{}),
    });
    if(correct)data.wrong.delete(q.id);
    else if(!skipped)data.wrong.add(q.id);
    if(activeDaily&&!skipped&&!activeDaily.daily.completed.includes(q.id)){
      activeDaily.daily.completed.push(q.id);
      const revisions=stored('daily-revision',{});
      revisions[activeDaily.key]=activeDaily.daily;
      save('daily-revision',revisions);
    }
  }
  function sectionResults(){
    const summaries=new Map();
    if(activeExam)activeExam.sections.forEach(section=>summaries.set(section.name,{
      name:section.name,limit:section.limit,correct:0,incorrect:0,unanswered:[],
    }));
    const general={limit:set.length,correct:0,incorrect:0,unanswered:[]};
    set.forEach((q,i)=>{
      const row=activeExam?summaries.get(examSections[i].name):general;
      if(selected[q.id]===undefined||!timed&&!checked.has(q.id))row.unanswered.push(q);
      else if(selected[q.id]===q.answer)row.correct++;
      else row.incorrect++;
    });
    return activeExam?[...summaries.values()]:[general];
  }
  function finish(){
    if(finished)return;
    stopTiming();
    finished=true;clearInterval(clock);
    if(timed){
      if(activeExam){
        data.attempts=stored('attempts',data.attempts);
        data.wrong=new Set(stored('wrong',[...data.wrong]));
      }
      if(!activeExam||!data.attempts.some(attempt=>attempt.mockId===activeExam.runId)){
        set.filter(q=>selected[q.id]!==undefined).forEach(record);
        const totals=resultTotals(sectionResults());
        totals.skipped.forEach(record);
        saveProgress();
        if(activeExam)saveMockResult(totals);
      }
      if(activeExam&&mockDraft()?.runId===activeExam.runId)saveMockDraft(null);
    }
    showResults();
  }
  function unansweredForScore(rows){
    return rows.flatMap(row=>{
      const missing=row.limit-row.correct-row.incorrect;
      if(!activeExam||missing===row.unanswered.length)return row.unanswered;
      const seen=row.unanswered.filter(q=>visited.has(q.id));
      const unseen=row.unanswered.filter(q=>!visited.has(q.id));
      return [...seen,...unseen].slice(0,missing);
    });
  }
  function resultTotals(rows){
    return {
      correct:rows.reduce((sum,row)=>sum+row.correct,0),
      incorrect:rows.reduce((sum,row)=>sum+row.incorrect,0),
      skipped:unansweredForScore(rows),
    };
  }
  function saveMockResult({correct,incorrect,skipped}){
    const previous=stored('mock-results',[]).filter(result=>result.id!==activeExam.runId);
    save('mock-results',[{
      id:activeExam.runId,at:Date.now(),exam:realExamName,year:realYear,title:activeExam.title,
      marks:examMarks(correct,incorrect),maxMarks:activeExam.maxMarks,correct,incorrect,skipped:skipped.length,
    },...previous].slice(0,30));
  }
  function showResults(){
    revisit=false;
    reviewIndexes=null;
    const rows=sectionResults();
    const {correct,incorrect,skipped}=resultTotals(rows);
    const slow=set.filter(q=>selected[q.id]===q.answer&&(timed||checked.has(q.id))&&slowAttempt(q,Math.round(secondsById[q.id]||0))).length;
    const sectionTable=activeExam?`<div class="table-scroll"><table>
      <thead><tr><th>Section</th><th>Correct</th><th>Incorrect</th><th>Unfilled</th><th>Marks</th></tr></thead>
      <tbody>${rows.map(row=>`<tr><th scope="row">${escape(row.name)}</th><td>${row.correct}</td><td>${row.incorrect}</td><td>${row.limit-row.correct-row.incorrect}</td><td>${examMarks(row.correct,row.incorrect)} / ${4*row.limit}</td></tr>`).join('')}</tbody>
      </table></div>`:'';
    const diagnostics=activeExam?reviewMock(set,selected,skipped,secondsById):null;
    const chapterReview=diagnostics?.chapters.length?`<section class="panel"><h2>Chapters to practice next</h2>
      <p>Based on mistakes, skips and slow correct answers in this mock.</p>
      <div class="table-scroll"><table><thead><tr><th>Chapter</th><th>Wrong</th><th>Skipped</th><th>Slow</th></tr></thead>
      <tbody>${diagnostics.chapters.slice(0,5).map(row=>`<tr><th scope="row">
        <a href="/practice?${escape(new URLSearchParams({exam:realExamName,subject:row.subject,chapter:row.chapter}))}">${escape(row.chapter)}</a><small class="review-subject">${escape(row.subject)}</small>
      </th><td>${row.wrong}</td><td>${row.skipped}</td><td>${row.slow}</td></tr>`).join('')}</tbody></table></div>
      </section>`:'';
    root.innerHTML=`<section class="panel"><h2 tabindex="-1">${activeExam?'Mock results':retryMock?'Retry results':'Set results'}</h2>
      ${activeExam?`<p>${escape(activeExam.title)}</p>`:''}
      <p>${correct} correct · ${incorrect} incorrect · ${skipped.length} skipped${slow?' · '+slow+' correct but slow':''}</p>
      ${timed?`<p><strong>${examMarks(correct,incorrect)} / ${activeExam?.maxMarks||4*set.length} marks</strong></p>`:''}
      ${sectionTable}
      <div class="actions"><button class="button light" id="review">Review answers</button>${diagnostics?.priority.length?'<button class="button light" id="review-priority">Review priority questions</button>':''}<a class="button primary" href="/revision">Open Smart Revision</a>${activeExam?'<a class="button light" href="/performance#mock-history">View mock history</a>':''}<button class="button light" id="back">${realExam?'Choose another mock':retryMock?'Back to mock result':'Back to filters'}</button></div></section>${chapterReview}`;
    root.querySelector('h2').focus();
    $('#review').onclick=()=>{revisit=true;current=0;questionView(true);};
    if($('#review-priority'))$('#review-priority').onclick=()=>{
      revisit=true;reviewIndexes=diagnostics.priority;current=reviewIndexes[0];questionView(true);
    };
    $('#back').onclick=()=>{
      activeDaily=null;activeExam=null;
      if(realExam)examSetup();
      else if(retryMock)location.assign(retryResultUrl);
      else catalogView();
    };
  }

  function paletteLabel(index){
    const q=set[index];
    const state=selected[q.id]!==undefined?'answered':visited.has(q.id)?'unanswered':'unseen';
    return 'Question '+(index+1)+', '+state+(marked.has(q.id)?', marked for review':'');
  }
  function updatePalette(index){
    const button=root.querySelector('[data-jump="'+index+'"]');
    if(!button)return;
    button.classList.toggle('answered',selected[set[index].id]!==undefined);
    button.setAttribute('aria-label',paletteLabel(index));
  }
  function selectionAllowed(q){
    if(timed&&Date.now()>=deadline){finish();return false;}
    const section=examSections[current];
    if(!activeExam||!section||section.count===section.limit||selected[q.id]!==undefined)return true;
    const answered=set.filter((item,index)=>examSections[index]===section&&selected[item.id]!==undefined).length;
    if(answered<section.limit)return true;
    $('#response-status').textContent='This section allows '+section.limit+' answers. Clear another response in this section to select this one.';
    return false;
  }
  function questionView(moveFocus=false){
    stopTiming();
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
    visited.add(q.id);
    const examSection=activeExam?examSections[current]:null;
    const position=reviewIndexes?reviewIndexes.indexOf(current):current;
    const total=reviewIndexes?.length||set.length;
    const bookmark=data.bookmarks.has(q.id);
    const integer=q.responseType==='integer';
    const bilingualQuestion=Boolean(q.promptMarkupHi||q.promptHi);
    const questionLanguage=data.language==='hi'&&bilingualQuestion?'hi':'en';
    const questionText=(questionLanguage==='hi'?q.promptHi:null)||q.prompt;
    const options=(questionLanguage==='hi'?q.optionsHi:null)||q.options;
    const promptMarkup=questionLanguage==='hi'?q.promptMarkupHi:q.promptMarkup;
    const optionMarkup=questionLanguage==='hi'?q.optionMarkupHi:q.optionMarkup;
    root.innerHTML=`<section class="panel question-workspace ${realExam&&!finished?'real-exam-workspace':''}"><div class="questionbar"><span>${position+1} / ${total} · ${escape(examSection?.name||q.subject)} · ${escape(q.chapter)} · <strong>${q.original?'Original Practice':q.demo?'DEMO':escape(q.year+' · '+q.shift)}</strong></span>${timed&&!finished?'<strong id="clock" role="timer"></strong>':''}</div><div class="question-main">
      ${bilingualQuestion?`<div class="tabs" aria-label="Question language">${[['en','English'],['hi','Hinglish']].map(([key,value])=>`<button type="button" class="button light" data-lang="${key}" data-language-area="question" aria-pressed="${questionLanguage===key}">${value}</button>`).join('')}</div>`:''}
      ${promptMarkup?`<h2 class="visually-hidden" tabindex="-1">Question ${current+1}</h2><div class="question-title pyq-rich" lang="${questionLanguage==='hi'?'hi-Latn':'en'}">${promptMarkup}</div>`:`<h2 class="question-title math" lang="${questionLanguage==='hi'?'hi-Latn':'en'}" tabindex="-1">${escape(questionText||'Use the question image below.')}</h2>`}${diagram(q.diagram,q.alt,q.sourcePrompt?'Enlarge question':'Enlarge diagram')}${q.questionImage?diagram(q.questionImage,'Original question '+q.officialId+' and numbered options from the booklet','Enlarge question'):''}
      ${integer?`<div class="form"><label>Integer answer<input id="integer-answer" inputmode="numeric" maxlength="7" aria-describedby="integer-hint" value="${escape(selected[q.id])}" ${reveal?'readonly':''}></label>${!reveal?`<button type="button" class="button light" id="toggle-sign" aria-label="Toggle negative sign">±</button>`:''}<p id="integer-hint">${reveal?(selected[q.id]===undefined?'Skipped':selected[q.id]===q.answer?'Correct':'Incorrect'):'Enter a whole number.'}</p></div>`:
      `<div class="options" aria-label="Answer options" lang="${questionLanguage==='hi'?'hi-Latn':'en'}">${options.map((option,i)=>`<div class="option ${reveal?(i===q.answer?'correct':i===selected[q.id]?'wrong':''):''}" data-option="${i}" role="button" tabindex="${reveal?-1:0}" aria-pressed="${selected[q.id]===i}" aria-disabled="${reveal}"><span>${label(i,q)}</span>${optionMarkup?.[i]?`<div class="pyq-rich">${optionMarkup[i]}</div>`:escape(option||(!q.optionDiagrams?.[i]?'Option '+label(i,q):''))}${q.optionDiagrams?.[i]?`<img class="option-image" src="${escape(q.optionDiagrams[i])}" alt="${escape(q.optionAlts?.[i]||'Source image for option '+label(i,q))}">`:''}</div>`).join('')}</div>`}
      ${timed&&!reveal?`<p id="response-status" role="status"></p><div class="actions"><button class="button light" id="clear-response" ${selected[q.id]===undefined?'disabled':''}>Clear response</button>${realExam?`<button class="button light" id="mark-review" aria-pressed="${marked.has(q.id)}">${marked.has(q.id)?'Remove review mark':'Mark for review'}</button>`:''}</div>`:''}
      </div><aside class="question-side"><button class="button light" id="bookmark" aria-pressed="${bookmark}">${bookmark?'★ Saved':'☆ Add to revision deck'}</button>${reveal?solution(q):'<section class="solution solution-locked"><h3>Worked solution</h3><p>'+ (timed?'Solutions unlock after you submit the test.':'Answer the question to unlock the walkthrough.')+'</p></section>'}
      <div class="actions"><button class="button light" id="previous" ${position===0?'disabled':''}>← Previous</button>${!timed&&!reveal?`<button class="button primary" id="check" ${selected[q.id]===undefined?'disabled':''}>Check answer</button>`:''}<button class="button light" id="next" ${position===total-1?'disabled':''}>Next →</button>${revisit?'<button class="button light" id="restart">Back to results</button>':'<button class="button light" id="finish">'+(timed?'Submit test':'Finish set')+'</button>'}</div>
      ${realExam&&!finished?`<div class="palette-toolbar"><label>Question palette<select id="palette-filter"><option value="all">All questions</option><option value="marked" ${onlyMarked?'selected':''}>Marked for review</option></select></label><label>Jump to section<select id="section-jump"><option value="">Select section</option>${activeExam.sections.map(section=>`<option value="${examSections.findIndex(item=>item.name===section.name)}">${escape(section.name)}</option>`).join('')}</select></label></div>`:''}
      ${timed&&!finished?`<div class="testgrid" aria-label="Jump to question">${set.map((item,i)=>onlyMarked&&!marked.has(item.id)?'':`<button class="button light ${selected[item.id]!==undefined?'answered':''} ${marked.has(item.id)?'marked':''}" data-jump="${i}" aria-label="${paletteLabel(i)}" ${i===current?'aria-current="step"':''}>${i+1}</button>`).join('')}</div>`:''}
      ${realExam&&!finished&&onlyMarked&&!marked.size?'<p>No questions marked for review.</p>':''}
      ${realExam&&!finished?'<p class="palette-legend">Green means answered. An outline marks a question for review.</p><button type="button" class="button light" id="save-exit">Save and exit mock</button>':''}
    </aside></section>${realExam&&!finished?`<dialog id="confirm-submit" aria-labelledby="submit-heading"><h2 id="submit-heading">Submit this mock?</h2><p>${Object.keys(selected).length} of ${activeExam.attempts} answer slots filled · ${marked.size} marked for review</p><form method="dialog" class="actions"><button class="button light">Keep working</button><button type="button" class="button primary" id="submit-mock">Submit and view score</button></form></dialog>`:''}`;
    if(moveFocus)root.querySelector('h2').focus();
    if(timed&&!finished){
      tick();
      if(finished)return;
    }
    storeMock();
    beginTiming(q);
    $('#bookmark').onclick=()=>{
      if(data.bookmarks.has(q.id))data.bookmarks.delete(q.id);else data.bookmarks.add(q.id);
      save('bookmarks',[...data.bookmarks]);questionView();$('#bookmark').focus();
    };
    if(!reveal)root.querySelectorAll('[data-option]').forEach(btn=>{
      btn.onclick=()=>{
        if(!selectionAllowed(q))return;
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
        if(valid&&!selectionAllowed(q)){input.value='';return;}
        if(valid)selected[q.id]=Number(value);else delete selected[q.id];
        if($('#clear-response'))$('#clear-response').disabled=!valid;
        input.setAttribute('aria-invalid',String(Boolean(value&&!valid)));
        if(check)check.disabled=!valid;
        updatePalette(current);
        storeMock();
      };
      $('#toggle-sign').onclick=()=>{
        input.value=input.value.startsWith('-')?input.value.slice(1):'-'+input.value;
        input.dispatchEvent(new Event('input'));
        input.focus();
      };
      input.onkeydown=(event)=>{if(event.key==='Enter'&&check&&!check.disabled)check.click();};
    }
    if($('#check'))$('#check').onclick=()=>{stopTiming();checked.add(q.id);record(q);saveProgress();questionView();root.querySelector('.solution button')?.focus();};
    $('#previous').onclick=()=>{current=reviewIndexes?reviewIndexes[position-1]:current-1;questionView(true);};
    $('#next').onclick=()=>{current=reviewIndexes?reviewIndexes[position+1]:current+1;questionView(true);};
    if($('#clear-response'))$('#clear-response').onclick=()=>{
      delete selected[q.id];questionView();
      (root.querySelector('#integer-answer')||root.querySelector('[data-option]'))?.focus();
    };
    if($('#mark-review'))$('#mark-review').onclick=()=>{
      if(marked.has(q.id))marked.delete(q.id);else marked.add(q.id);
      questionView();$('#mark-review').focus();
    };
    if($('#finish'))$('#finish').onclick=()=>{if(realExam)$('#confirm-submit').showModal();else finish();};
    if($('#submit-mock'))$('#submit-mock').onclick=finish;
    if($('#restart'))$('#restart').onclick=showResults;
    if($('#save-exit'))$('#save-exit').onclick=()=>{
      stopTiming();
      if(!storeMock()){
        $('#response-status').textContent='This browser could not save your mock. Keep this page open to continue.';
        $('#response-status').scrollIntoView({block:'nearest'});
        beginTiming(q);
        return;
      }
      clearInterval(clock);activeExam=null;
      examSetup();$('#mock-resume')?.focus();
    };
    if($('#palette-filter'))$('#palette-filter').onchange=event=>{
      onlyMarked=event.target.value==='marked';
      questionView();
      $('#palette-filter').focus();
    };
    if($('#section-jump'))$('#section-jump').onchange=event=>{
      if(!event.target.value)return;
      current=Number(event.target.value);
      questionView(true);
    };
    root.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>{current=Number(btn.dataset.jump);questionView(true);});
    const palette=root.querySelector('.testgrid');
    const currentButton=palette?.querySelector('[aria-current="step"]');
    if(currentButton&&currentButton.offsetTop+currentButton.offsetHeight>palette.clientHeight){
      palette.scrollTop=currentButton.offsetTop-palette.clientHeight/2;
    }
    language(root,questionView);
  }
  if(retryId){
    const questions=retryMock?mockRetryQuestions(scoredMockAttempts(retryId,data.attempts),pool):[];
    $('h1').textContent='Retry mock questions';
    $('#practiceSubtitle').textContent=retryMock?retryMock.exam+' '+retryMock.year+' · '+retryMock.title:'Mock history is saved in this browser.';
    if(questions.length)start(questions,0,0);
    else root.innerHTML=`<section class="panel"><p>No missed questions are available to retry.</p><a href="${retryResultUrl}">Open mock history</a></section>`;
    return;
  }
  const direct=page==='/practice'&&!timed&&params.get('question');
  const directQuestion=direct&&pool.find(question=>question.id===direct);
  if(directQuestion)start([directQuestion],0);
  else if(realExam)examSetup();
  else catalogView();
}
