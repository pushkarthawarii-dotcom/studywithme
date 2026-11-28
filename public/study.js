const $=s=>document.querySelector(s);
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('swm:'+k))??d}catch{return d}};
const put=(k,v)=>localStorage.setItem('swm:'+k,JSON.stringify(v));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const theme=$('#themeToggle');
function appearance(v){document.documentElement.dataset.theme=v;if(theme)theme.textContent=v==='dark'?'Bright':'Dark';}
appearance(get('theme','bright'));
if(theme)theme.onclick=()=>{const v=document.documentElement.dataset.theme==='dark'?'bright':'dark';put('theme',v);appearance(v)};
function progress(){const attempts=get('attempts',[]), unique=new Set(attempts.filter(a=>a.correct&&!a.demo).map(a=>a.id)),xp=unique.size*10,level=1+Math.floor(xp/100);return {attempts,xp,level,rank:level>=20?'Expert':level>=10?'Advanced':level>=5?'Practitioner':'Beginner'};}
function summary(){const {xp,level,rank}=progress();let el=$('#xpSummary');if(!el){el=document.createElement('a');el.id='xpSummary';el.href='/performance';el.className='xp-summary';$('.top')?.append(el)}el.textContent='Lv '+level+' · '+xp+' XP';}
summary();window.addEventListener('swm-progress',summary);
if($('#performance')){const root=$('#performance');const {attempts,xp,level,rank}=progress();const correct=attempts.filter(a=>a.correct).length;const pct=(n,d)=>d?Math.round(n/d*100)+'%':'—';let catalog=[];try{catalog=(await (await fetch('/catalog.json')).json()).questions}catch{}const lookup=new Map(catalog.map(q=>[q.id,q]));const groups=new Map();for(const a of attempts){const q=lookup.get(a.id);const key=(a.subject||q?.subject||'Unknown')+' / '+(a.chapter||q?.chapter||'Unknown');const g=groups.get(key)||{n:0,c:0,ids:new Set()};g.n++;g.c+=Number(a.correct);g.ids.add(a.id);groups.set(key,g)}const rows=[...groups].sort((a,b)=>a[1].c/a[1].n-b[1].c/b[1].n);const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const n=attempts.filter(a=>a.at&&new Date(a.at).toDateString()===d.toDateString());return '<tr><td>'+esc(d.toLocaleDateString())+'</td><td>'+n.length+'</td><td>'+pct(n.filter(a=>a.correct).length,n.length)+'</td></tr>'}).join('');root.innerHTML='<section class="panel"><h2>Level '+level+' · '+rank+'</h2><p>'+xp+' XP · 10 XP per unique correctly solved non-demo question</p><progress max="100" value="'+xp%100+'"></progress><p>'+(100-xp%100)+' XP to next level</p></section><section class="panel"><h2>Overall performance</h2><p>Attempts: '+attempts.length+' · Correct: '+correct+' · Incorrect: '+(attempts.length-correct)+' · Accuracy: '+pct(correct,attempts.length)+'</p><p>Unique questions attempted: '+new Set(attempts.map(a=>a.id)).size+' · Pending revision: '+get('wrong',[]).length+'</p></section><section class="panel"><h2>Chapter analysis</h2><p>Lowest accuracy first. Small samples may not reflect mastery.</p><div class="table-scroll"><table><thead><tr><th>Chapter</th><th>Attempts</th><th>Unique</th><th>Accuracy</th></tr></thead><tbody>'+rows.map(([k,g])=>'<tr><td>'+esc(k)+'</td><td>'+g.n+'</td><td>'+g.ids.size+'</td><td>'+pct(g.c,g.n)+'</td></tr>').join('')+'</tbody></table></div>'+(!rows.length?'<p>Start practicing to see analysis.</p>':'')+'</section><section class="panel"><h2>Last 7 days</h2><table><thead><tr><th>Date</th><th>Attempts</th><th>Accuracy</th></tr></thead><tbody>'+days+'</tbody></table><p>Older attempts without dates are excluded from daily totals.</p></section>';}
if($('#flashcards')){
 const root=$('#flashcards');
 try{
 const response=await fetch('/revision-notes.json');if(!response.ok)throw Error();const notes=await response.json();
 let subject=Object.keys(notes)[0],chapter='',query='';
 root.innerHTML='<section class="panel notes-controls"><label>Subject<select id="noteSubject">'+Object.keys(notes).map(s=>'<option>'+esc(s)+'</option>').join('')+'</select></label><label>Search chapters or formulas<input id="noteSearch" type="search" placeholder="Search revision notes"></label></section><div id="noteContent"></div>';
 const target=$('#noteContent');
 function render(){
 const entries=Object.entries(notes[subject]).filter(([name,items])=>(name+' '+items.join(' ')).toLowerCase().includes(query.toLowerCase()));
 if(chapter&&notes[subject][chapter]){
 target.innerHTML='<button class="button light" id="backNotes">← All chapters</button><h2 class="notes-heading">'+esc(chapter)+'</h2><div class="sticky-grid">'+notes[subject][chapter].map((item,i)=>'<article class="sticky-note"><small>KEY POINT '+(i+1)+'</small><p>'+esc(item)+'</p></article>').join('')+'</div>';
 $('#backNotes').onclick=()=>{chapter='';render()};return;
 }
 target.innerHTML='<p>'+entries.length+' chapters · Quick revision essentials</p><div class="chapter-grid">'+entries.map(([name,items],i)=>'<button class="chapter-tile" data-note="'+i+'"><strong>'+esc(name)+'</strong><small>'+items.length+' key points · Open notes →</small></button>').join('')+'</div>';
 target.querySelectorAll('[data-note]').forEach(el=>el.onclick=()=>{chapter=entries[Number(el.dataset.note)][0];render()});
 }
 $('#noteSubject').onchange=e=>{subject=e.target.value;chapter='';render()};
 $('#noteSearch').oninput=e=>{query=e.target.value;chapter='';render()};render();
 }catch{root.textContent='Revision notes could not load. Please refresh.'}
}
if($('#planner')){const root=$('#planner');let tasks=get('planner',[]);function render(){root.innerHTML='<section class="panel"><form id="taskForm"><label>Study target<input id="taskText" required maxlength="150" placeholder="e.g. Revise electrostatics"></label><label>Due date<input type="date" id="taskDate"></label><button class="button primary">Add target</button></form><p>'+tasks.filter(t=>t.done).length+' / '+tasks.length+' completed</p>'+tasks.map((t,i)=>'<div class="task"><label><input type="checkbox" data-task="'+i+'" '+(t.done?'checked':'')+'>'+esc(t.text)+' '+esc(t.date)+'</label><button class="button light" data-remove="'+i+'">Remove</button></div>').join('')+'</section>';$('#taskForm').onsubmit=e=>{e.preventDefault();tasks.push({text:$('#taskText').value.trim(),date:$('#taskDate').value,done:false});put('planner',tasks);render()};root.querySelectorAll('[data-task]').forEach(el=>el.onchange=()=>{tasks[+el.dataset.task].done=el.checked;put('planner',tasks);render()});root.querySelectorAll('[data-remove]').forEach(el=>el.onclick=()=>{tasks.splice(+el.dataset.remove,1);put('planner',tasks);render()})}render()}
