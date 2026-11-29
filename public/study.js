import { renderMockComparison } from './mock-comparison.js';
import { mockRetryQuestions, mockSubjectResults, scoredMockAttempts } from './mock-review.js';
const $=s=>document.querySelector(s);
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('swm:'+k))??d}catch{return d}};
const put=(k,v)=>localStorage.setItem('swm:'+k,JSON.stringify(v));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const theme=$('#themeToggle');
function appearance(v){document.documentElement.dataset.theme=v;if(theme)theme.textContent=v==='dark'?'Bright':'Dark';}
appearance(get('theme','bright'));
if(theme)theme.onclick=()=>{const v=document.documentElement.dataset.theme==='dark'?'bright':'dark';put('theme',v);appearance(v)};
function progress(){const attempts=get('attempts',[]).filter(attempt=>!attempt.skipped), unique=new Set(attempts.filter(a=>a.correct&&!a.demo).map(a=>a.id)),xp=unique.size*10,level=1+Math.floor(xp/100);return {attempts,xp,level,rank:level>=20?'Expert':level>=10?'Advanced':level>=5?'Practitioner':'Beginner'};}
function summary(){const {xp,level,rank}=progress();let el=$('#xpSummary');if(!el){el=document.createElement('a');el.id='xpSummary';el.href='/performance';el.className='xp-summary';$('.top')?.append(el)}el.textContent='Lv '+level+' · '+xp+' XP';}
summary();window.addEventListener('swm-progress',summary);
if($('#performance')){const root=$('#performance');const {attempts,xp,level,rank}=progress();const correct=attempts.filter(a=>a.correct).length;const pct=(n,d)=>d?Math.round(n/d*100)+'%':'—';let catalog=[];try{catalog=(await (await fetch('/catalog.json')).json()).questions}catch{}const lookup=new Map(catalog.map(q=>[q.id,q]));const groups=new Map();for(const a of attempts){const q=lookup.get(a.id);const key=(a.subject||q?.subject||'Unknown')+' / '+(a.chapter||q?.chapter||'Unknown');const g=groups.get(key)||{n:0,c:0,ids:new Set()};g.n++;g.c+=Number(a.correct);g.ids.add(a.id);groups.set(key,g)}const rows=[...groups].sort((a,b)=>a[1].c/a[1].n-b[1].c/b[1].n);const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const n=attempts.filter(a=>a.at&&new Date(a.at).toDateString()===d.toDateString());return '<tr><td>'+esc(d.toLocaleDateString())+'</td><td>'+n.length+'</td><td>'+pct(n.filter(a=>a.correct).length,n.length)+'</td></tr>'}).join('');root.innerHTML='<section class="panel"><h2>Level '+level+' · '+rank+'</h2><p>'+xp+' XP · 10 XP per unique correctly solved non-demo question</p><progress max="100" value="'+xp%100+'"></progress><p>'+(100-xp%100)+' XP to next level</p></section><section class="panel"><h2>Overall performance</h2><p>Attempts: '+attempts.length+' · Correct: '+correct+' · Incorrect: '+(attempts.length-correct)+' · Accuracy: '+pct(correct,attempts.length)+'</p><p>Unique questions attempted: '+new Set(attempts.map(a=>a.id)).size+' · Pending revision: '+get('wrong',[]).length+'</p></section><section class="panel"><h2>Chapter analysis</h2><p>Lowest accuracy first. Small samples may not reflect mastery.</p><div class="table-scroll"><table><thead><tr><th>Chapter</th><th>Attempts</th><th>Unique</th><th>Accuracy</th></tr></thead><tbody>'+rows.map(([k,g])=>'<tr><td>'+esc(k)+'</td><td>'+g.n+'</td><td>'+g.ids.size+'</td><td>'+pct(g.c,g.n)+'</td></tr>').join('')+'</tbody></table></div>'+(!rows.length?'<p>Start practicing to see analysis.</p>':'')+'</section><section class="panel"><h2>Last 7 days</h2><table><thead><tr><th>Date</th><th>Attempts</th><th>Accuracy</th></tr></thead><tbody>'+days+'</tbody></table><p>Older attempts without dates are excluded from daily totals.</p></section>';
  const results=get('mock-results',[]);
  const detailUrl=id=>'/performance?mock='+encodeURIComponent(id)+'#mock-result';
  const selectedId=new URLSearchParams(location.search).get('mock');
  const active=results.find(result=>result.id===selectedId);
  const mockRows=results.map(result=>`<tr>
    <td>${esc(new Date(result.at).toLocaleDateString())}</td>
    <th scope="row"><a href="${detailUrl(result.id)}">${esc(result.exam)} ${esc(result.year)}<small class="review-subject">${esc(result.title)}</small></a></th>
    <td>${esc(result.marks)} / ${esc(result.maxMarks)}</td>
    <td>${esc(result.correct)}</td><td>${esc(result.incorrect)}</td><td>${esc(result.skipped)}</td>
  </tr>`).join('');
  root.insertAdjacentHTML('afterbegin',`<section class="panel" id="mock-history"><h2>Mock history</h2>
    ${results.length?'<p><a href="#mock-progress">Compare mock scores</a></p>':''}
    ${mockRows?`<div class="table-scroll"><table><thead><tr>
      <th>Date</th><th>Mock</th><th>Marks</th><th>Correct</th><th>Incorrect</th><th>Skipped</th>
    </tr></thead><tbody>${mockRows}</tbody></table></div>`:'<p>Scores from completed full mocks appear here.</p><a href="/practice?mode=exam">Take a full mock</a>'}
  </section>${results.length?'<section class="panel" id="mock-progress"></section>':''}`);
  if(results.length)renderMockComparison($('#mock-progress'),results,detailUrl,esc);
  if(selectedId){
    const attempts=active?scoredMockAttempts(selectedId,get('attempts',[])):[];
    const retry=mockRetryQuestions(attempts,catalog);
    const subjects=mockSubjectResults(attempts);
    const lookup=new Map(catalog.map(q=>[q.id,q]));
    const questionRows=attempts.map((attempt,index)=>{
      const q=lookup.get(attempt.id);
      const title=attempt.chapter||q?.chapter||'Question '+(index+1);
      const state=attempt.skipped?'Skipped':attempt.correct?'Correct':'Incorrect';
      return `<tr><th scope="row">${q?`<a href="/practice?question=${encodeURIComponent(q.id)}">${esc(title)}</a>`:esc(title)}</th>
        <td>${state}</td><td>${Number.isFinite(attempt.seconds)?esc(attempt.seconds)+' s':'—'}</td></tr>`;
    }).join('');
    root.insertAdjacentHTML('afterbegin',`<section class="panel" id="mock-result" tabindex="-1"><h2>Saved mock result</h2>
      ${active?`<p>${esc(active.exam)} ${esc(active.year)} · ${esc(active.title)}</p>
      <p><strong>${esc(active.marks)} / ${esc(active.maxMarks)} marks</strong> · ${esc(active.correct)} correct · ${esc(active.incorrect)} incorrect · ${esc(active.skipped)} skipped</p>
      ${subjects.length?`<div class="table-scroll"><table><thead><tr><th>Subject</th><th>Correct</th><th>Incorrect</th><th>Skipped</th></tr></thead>
        <tbody>${subjects.map(row=>`<tr><th scope="row">${esc(row.subject)}</th><td>${row.correct}</td><td>${row.wrong}</td><td>${row.skipped}</td></tr>`).join('')}</tbody></table></div>`:'<p>Question-level history is unavailable for this mock.</p>'}
      ${retry.length?`<div class="actions"><a class="button primary" href="/practice?retry-mock=${encodeURIComponent(selectedId)}">Retry ${retry.length} missed questions</a></div>`:''}
      ${questionRows?`<details class="mock-question-history"><summary>Question outcomes</summary><div class="table-scroll"><table>
        <thead><tr><th>Chapter</th><th>Outcome</th><th>Active time</th></tr></thead><tbody>${questionRows}</tbody></table></div></details>`:''}`:'<p>This result is unavailable in this browser.</p>'}
      <div class="actions"><a href="/performance#mock-history">All mock results</a></div>
    </section>`);
    const result=$('#mock-result');
    result.focus();
  }else if(location.hash==='#mock-history')$('#mock-history').scrollIntoView();
  else if(location.hash==='#mock-progress')$('#mock-progress')?.scrollIntoView();
}
if($('#flashcards')){
 const root=$('#flashcards');
 try{
 const response=await fetch('/revision-notes.json');if(!response.ok)throw Error();const notes=await response.json();
 let subject=Object.keys(notes)[0],chapter='',query='',language=get('notesLanguage','en')==='hi'?'hi':'en';let hinglish={};try{const res=await fetch('/revision-notes-hinglish.json');if(res.ok)hinglish=await res.json()}catch{}
 const subjects=Object.keys(notes),total=subjects.reduce((sum,s)=>sum+Object.keys(notes[s]).length,0);
 root.innerHTML='<section class="revision-toolbar"><div class="revision-topline"><div><span class="revision-kicker">REVISION LIBRARY</span><p>'+total+' chapters · JEE & NEET</p></div><div class="revision-language" role="group" aria-label="Notes language"><button data-lang="en">English</button><button data-lang="hi">Hinglish</button></div></div><div class="revision-subjects" role="group" aria-label="Subject">'+subjects.map(s=>'<button data-subject="'+esc(s)+'">'+esc(s)+'</button>').join('')+'</div><label class="revision-search"><span aria-hidden="true">⌕</span><input id="noteSearch" type="search" aria-label="Search chapters or formulas" placeholder="Search chapters or formulas"></label></section><div id="noteContent"></div>';
 const target=$('#noteContent');
 function itemsFor(name){return language==='hi'&&hinglish[subject]?.[name]?.length===notes[subject][name].length?hinglish[subject][name]:notes[subject][name]}
 function render(){
 root.querySelectorAll('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.lang===language)));
 root.querySelectorAll('[data-subject]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.subject===subject)));
 const entries=Object.entries(notes[subject]).filter(([name,items])=>(name+' '+items.join(' ')+' '+itemsFor(name).join(' ')).toLowerCase().includes(query.trim().toLowerCase()));
 if(chapter&&notes[subject][chapter]){
 target.innerHTML='<div class="revision-breadcrumb"><button id="backNotes">← All chapters</button><span>'+esc(subject)+' / '+itemsFor(chapter).length+' notes</span></div><h2 class="notes-heading">'+esc(chapter)+'</h2>'+(language==='hi'&&hinglish[subject]?.[chapter]?.length!==notes[subject][chapter].length?'<p>Hinglish translation not available yet. Showing English notes.</p>':'')+'<div class="sticky-grid">'+itemsFor(chapter).map((item,i)=>{const parts=item.split(' | ');const title=parts.length>1?parts.shift():('Revision point '+(i+1));const body=parts.length?parts.join(' | '):item;return '<article class="sticky-note"><h3>'+esc(title)+'</h3><ul>'+body.split('; ').map(line=>'<li>'+esc(line)+'</li>').join('')+'</ul></article>'}).join('')+'</div>';
 $('#backNotes').onclick=()=>{chapter='';render()};return;
 }
 target.innerHTML='<div class="revision-sectionhead"><h2>'+esc(subject)+'</h2><span>'+entries.length+' chapters</span></div>'+(entries.length?'<div class="chapter-grid">'+entries.map(([name,items],i)=>'<button class="chapter-tile" data-note="'+i+'"><span class="chapter-index">'+String(Object.keys(notes[subject]).indexOf(name)+1).padStart(2,'0')+'</span><strong>'+esc(name)+'</strong><small>'+items.length+' revision notes <span aria-hidden="true">↗</span></small></button>').join('')+'</div>':'<p class="revision-empty">No matching chapters. Try another search.</p>');
 target.querySelectorAll('[data-note]').forEach(el=>el.onclick=()=>{chapter=entries[Number(el.dataset.note)][0];render()});
 }
 root.querySelectorAll('[data-lang]').forEach(el=>el.onclick=()=>{language=el.dataset.lang;put('notesLanguage',language);render()});
 root.querySelectorAll('[data-subject]').forEach(el=>el.onclick=()=>{subject=el.dataset.subject;chapter='';render()});
 $('#noteSearch').oninput=e=>{query=e.target.value;chapter='';render()};render();
 }catch{root.textContent='Revision notes could not load. Please refresh.'}
}
if($('#planner')){const root=$('#planner');let tasks=get('planner',[]);function render(){root.innerHTML='<section class="panel"><form id="taskForm"><label>Study target<input id="taskText" required maxlength="150" placeholder="e.g. Revise electrostatics"></label><label>Due date<input type="date" id="taskDate"></label><button class="button primary">Add target</button></form><p>'+tasks.filter(t=>t.done).length+' / '+tasks.length+' completed</p>'+tasks.map((t,i)=>'<div class="task"><label><input type="checkbox" data-task="'+i+'" '+(t.done?'checked':'')+'>'+esc(t.text)+' '+esc(t.date)+'</label><button class="button light" data-remove="'+i+'">Remove</button></div>').join('')+'</section>';$('#taskForm').onsubmit=e=>{e.preventDefault();tasks.push({text:$('#taskText').value.trim(),date:$('#taskDate').value,done:false});put('planner',tasks);render()};root.querySelectorAll('[data-task]').forEach(el=>el.onchange=()=>{tasks[+el.dataset.task].done=el.checked;put('planner',tasks);render()});root.querySelectorAll('[data-remove]').forEach(el=>el.onclick=()=>{tasks.splice(+el.dataset.remove,1);put('planner',tasks);render()})}render()}
