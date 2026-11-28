import { diagram } from '../public/diagram.js';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import demo from '../data/demo.mjs';
const load = (file, fallback) => {
  try { return JSON.parse(readFileSync('data/'+file+'.json','utf8')); }
  catch(error) { if(error.code==='ENOENT') return fallback; throw error; }
};
const sources=load('sources',{});
const papers=load('papers',[]);
const neetPapers=load('neet-papers',[]);
const catalog=load('catalog',{questions:[],queue:[],stats:{},discovered:[]});
const questions=[...catalog.questions,...demo];
const site=new URL(process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'https://studywithme.vercel.app')).origin;
const contact=/^https:\/\//.test(process.env.CONTACT_URL || '') ? process.env.CONTACT_URL : 'https://github.com/pushkarthawarii-dotcom/studywithme/issues';
const ad=process.env.AD_SPONSOR_LABEL && /^https:\/\//.test(process.env.AD_SPONSOR_URL || '') ? {label:process.env.AD_SPONSOR_LABEL,url:process.env.AD_SPONSOR_URL} : null;
const esc=(text)=>String(text??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const slug=text=>text.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const nav=[['/','⌂','Overview'],['/practice','▤','Question bank'],['/papers','▧','Past papers'],['/practice?mode=timed','◷','Timed tests'],['/bookmarks','♧','Bookmarks'],['/revision','↻','Revision']];
rmSync('dist',{recursive:true,force:true});
mkdirSync('dist',{recursive:true});
cpSync('public','dist',{recursive:true});
writeFileSync('dist/catalog.json',JSON.stringify({questions,sources:sources.papers,ad,contact}));
const indexed=[];
const verifiedChapterPaths=[];
function page(path,title,body,{index=true,description='Practice JEE Main and NEET questions by chapter with explained answers in English and Roman Hinglish.'}={}){
  if(index) indexed.push(path);
  const destination=path==='/'?'dist/index.html':'dist'+path+'.html';
  mkdirSync(destination.slice(0,destination.lastIndexOf('/')),{recursive:true});
  writeFileSync(destination,`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · StudyWithMe</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(site+path)}">${index?'':'<meta name="robots" content="noindex, nofollow">'}<link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script></head><body data-page="${esc(path)}"><a class="skip" href="#main">Skip to content</a><aside class="sidebar"><a href="/" class="brand"><span class="logo">S</span><span>StudyWithMe<small>EXAM PRACTICE</small></span></a><div class="navlabel">WORKSPACE</div><nav aria-label="Main navigation">${nav.map(([url,icon,label])=>`<a href="${url}" ${url===path?'aria-current="page"':''}><span aria-hidden="true">${icon}</span>${label}</a>`).join('')}</nav><div class="sidefoot"><a href="/sources">◎ &nbsp; Paper sources</a><a href="/report">⚑ &nbsp; Report an error</a><a href="/editor">⚙ &nbsp; Editor queue</a></div></aside><div class="shell"><header class="top"><button class="menu" aria-label="Open navigation" aria-expanded="false">☰</button><a class="mobilebrand" href="/"><span class="logo">S</span> StudyWithMe</a><span class="crumb">Study workspace <b>/</b> ${esc(title)}</span><a class="toplink" href="/practice"><span aria-hidden="true">↗</span> Start practice</a></header><main id="main">${body}</main><footer><span>StudyWithMe</span><a href="/privacy">Privacy</a><a href="/contact">Contact</a><a href="/report">Report an error</a></footer></div><dialog class="diagram-viewer" aria-labelledby="diagram-title"><div class="diagram-toolbar"><strong id="diagram-title">Diagram</strong><button type="button" class="button light" data-zoom="-1" aria-label="Zoom out">−</button><output aria-live="polite">100%</output><button type="button" class="button light" data-zoom="1" aria-label="Zoom in">+</button><form method="dialog" class="close-diagram"><button class="button light" aria-label="Close diagram">✕</button></form></div><div class="diagram-stage" tabindex="0" aria-label="Scrollable diagram"><img alt=""></div></dialog></body></html>`);
}
page('/','Overview',`
<section class="hero"><div><span class="eyebrow"><i></i> THE PRACTICE WORKSPACE</span><h1>Small steps.<br><em>Big rank energy.</em></h1><p>Build exam confidence one chapter at a time. Practice for JEE Main and NEET, then revise the questions you missed.</p><div class="heroactions"><a class="button mint" href="/practice">Explore question bank <span>→</span></a><a class="button outline" href="/practice?mode=timed">◷ &nbsp; Take a timed test</a></div></div><div class="orbit" aria-hidden="true"><div class="ring r1"></div><div class="ring r2"></div><div class="ring r3"></div><i class="star s1">✦</i><i class="star s2">✦</i><i class="star s3">✧</i><div class="formula">π</div><div class="formula f2">∑</div><div class="formula f3">+4</div></div></section>
<section class="metricrow" aria-label="Your practice activity"><article><span class="stat-icon lilac">▤</span><div><strong id="attemptCount">0</strong><span>Questions attempted</span></div></article><article><span class="stat-icon mintbg">◎</span><div><strong id="accuracy">—</strong><span>Practice accuracy</span></div></article><article><span class="stat-icon orange">↻</span><div><strong id="revisionCount">0</strong><span>Ready for revision</span></div></article></section>
<div class="sectionhead"><div><h2>Choose your exam</h2><p>Find practice organized by subject and chapter.</p></div><a href="/papers">Browse past papers →</a></div>
<section class="examgrid"><a class="examcard" href="/practice?exam=JEE+Main"><span class="examicon lilac">∫</span><span class="pill lilac">ENGINEERING</span><h3>JEE Main</h3><p>Physics, Chemistry and Mathematics</p><span class="examfoot">Browse JEE Main <b>↗</b></span></a><a class="examcard" href="/papers/neet"><span class="examicon mintbg">✚</span><span class="pill mintbg">MEDICAL</span><h3>NEET UG</h3><p>Physics, Chemistry and Biology</p><span class="examfoot">Browse NEET papers <b>↗</b></span></a></section>
<div class="notice"><span>ⓘ</span><div><strong>${catalog.questions.length?'Official JEE Main questions':'Demo question bank'}</strong><p>${catalog.questions.length?`${catalog.questions.length} questions checked against NTA’s final answer key. Original demo questions are labeled separately.`:'Original demo questions are labeled in practice. Official papers and answer keys are available from the source archive.'}</p></div><a href="/sources">Open archive →</a></div>`);
for(const [path,title] of [['/practice','Question bank'],['/bookmarks','Bookmarks'],['/revision','Revision']]) page(path,title,`<div class="sectionhead"><div><h1>${title}</h1><p id="practiceSubtitle">Choose a set and answer at your own pace.</p></div></div><div id="practice" aria-live="polite"><p>Loading questions…</p></div>`,{index:false});
page('/sources','Paper sources',`<h1>Official paper sources</h1><p>Browse NTA papers and their final answer keys.</p>${sources.papers.map(p=>`<article class="panel"><h2>${esc(p.exam)} ${esc(p.year)}</h2><p>${esc(p.shift)}</p><p><a href="${esc(p.paperUrl)}">NTA question paper ↗</a> · <a href="${esc(p.keyUrl)}">Final answer key ↗</a> · <a href="${esc(p.policyUrl)}">Reuse policy ↗</a></p><small>${p.permission?'Permission recorded':'Permission pending for republication'}</small>${catalog.questions.some(q=>q.sourceUrl===p.paperUrl)?`<p><a class="button primary" href="/practice?exam=${encodeURIComponent(p.exam)}&year=${p.year}&shift=${encodeURIComponent(p.shift)}">Practice this paper →</a></p>`:''}</article>`).join('')}${sources.archives.map(a=>`<p><a href="${esc(a.url)}">${esc(a.exam)} official archive ↗</a></p>`).join('')}`);
function paperArchive({path, title, description, rows, yearLabel, neet=false}) {
  const years=[...new Set(rows.map(row=>row.year))].sort((a,b)=>b-a);
  const examLinks=[['/papers','JEE Main / AIEEE'],['/papers/neet','NEET / AIPMT']];
  page(path,title,`
    <h1>${esc(title)}</h1>
    <p>${esc(description)}</p>
    <nav class="paper-years" aria-label="Paper exams">${examLinks.map(([url,label])=>`<a class="button ${url===path?'primary':'light'}" href="${url}" ${url===path?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
    ${neet?'<p><a href="/practice?exam=NEET">Try NEET demo questions →</a></p>':''}
    <nav class="paper-years" aria-label="Paper years">${years.map(year=>`<a class="button light" href="#year-${year}">${year}</a>`).join('')}</nav>
    ${years.map(year=>`<section class="panel" id="year-${year}">
      <h2>${year} ${esc(yearLabel(year))}</h2>
      <ul class="paper-list">${rows.filter(row=>row.year===year).map(p=>`<li>
        <div><strong>${esc(p.title)}</strong><small>${p.official?'Official NTA paper':'Archive PDF'}</small></div>
        <div class="actions">
          ${p.practice?`<a class="button primary" href="${esc(p.practice)}">Practice 10 questions</a>`:''}
          ${p.key?`<a class="button light" href="${esc(p.key)}">NTA final key ↗</a>`:''}
          <a class="button light" href="${esc(p.url)}" target="_blank" rel="noopener" aria-label="Open PDF for ${esc(p.title)}">Open PDF ↗</a>
        </div>
      </li>`).join('')}</ul>
    </section>`).join('')}`,{description});
}
paperArchive({
  path:'/papers',title:'JEE Main and AIEEE past papers',
  description:'Browse JEE Main and AIEEE Paper 1 PDFs by year and shift, from 2010 to 2026.',
  rows:papers,yearLabel:year=>year<2013?'AIEEE':'JEE Main'
});
paperArchive({
  path:'/papers/neet',title:'NEET and AIPMT past papers',
  description:'Browse English NEET and AIPMT question paper PDFs from 2010 to 2026, including re-examinations and regional papers.',
  rows:neetPapers,neet:true,yearLabel:year=>year<2013||year===2014||year===2015?'AIPMT':'NEET'
});
page('/privacy','Privacy',`<h1>Privacy</h1><p>Bookmarks, attempts and revision history are stored in this browser. Clear the site’s browser storage to remove them.</p><p>External sources and reports open on other websites and follow their own privacy policies. The site does not require an account.</p>${ad?'<p>Eligible content pages include a configurable sponsor link.</p>':''}`);
page('/contact','Contact',`<h1>Contact</h1><p>For project questions or feedback, use the project contact channel.</p><a class="button primary" href="${esc(contact)}">Open contact channel ↗</a>`);
page('/report','Report an error',`<h1>Report an error</h1><p>Include the question ID, source when available, and what should be corrected. GitHub issues are public.</p><form id="report" class="panel"><label>Question ID<input name="question" maxlength="150"></label><label>What needs correcting?<textarea name="details" required maxlength="1500" rows="5"></textarea></label><button class="button primary">Continue to GitHub ↗</button></form>`,{index:false});
page('/editor','Editor queue',`<h1>Editor queue</h1><p>Public summary of the import. Editors with repository access can review workflow artifacts and update the source configuration.</p><div class="metricrow">${[['Matched solutions','matched'],['Republishable solutions','republishable'],['Translations needing review','translationReview']].map(([label,key])=>`<article><div><strong>${Number(catalog.stats[key]||0)}</strong><span>${label}</span></div></article>`).join('')}</div><div class="panel"><h2>Import status</h2><p>${catalog.stats.mapped||0} IDs mapped to the final key · ${catalog.questions.length} official questions published</p>${catalog.queue.map(item=>`<p>${esc(item.paper)} · ${esc(item.reason)}</p>`).join('')}<p><a href="https://github.com/pushkarthawarii-dotcom/studywithme/actions">Workflow runs ↗</a> · <a href="https://github.com/pushkarthawarii-dotcom/studywithme/edit/main/data/sources.json">Review source configuration ↗</a></p></div>`,{index:false});
const chapters=new Map();
for(const q of questions.filter(q=>!q.demo)){
  const path='/chapters/'+slug(q.exams[0])+'/'+slug(q.subject)+'/'+slug(q.chapter);
  if(!chapters.has(path)) chapters.set(path,[]);
  chapters.get(path).push(q);
  if(!q.en&&!q.solutionUrl)continue;
  page('/solutions/'+q.id,q.chapter+' · '+q.exams[0],`<section class="panel"><h1>${esc(q.chapter)}</h1><p>${esc(q.prompt)}</p>${diagram(q.diagram,q.alt)}<p>Official answer: ${esc(q.options[q.answer]||String.fromCharCode(65+q.answer))}</p><div id="publicSolution" data-id="${esc(q.id)}"><section class="solution">${q.en?`<p>${esc(q.en)}</p>`:''}${q.solutionDiagram?`<img class="diagram" src="${esc(q.solutionDiagram)}" alt="${esc(q.solutionAlt)}">`:''}${q.solutionUrl&&!q.en?`<a href="${esc(q.solutionUrl)}">${esc(q.attribution||'Matched solution source')} ↗</a>`:''}</section></div><p><a href="${esc(q.sourceUrl)}">NTA question paper ↗</a> · <a href="${esc(q.keyUrl)}">Final key ↗</a></p>${ad?`<aside class="notice">Sponsored · <a href="${esc(ad.url)}" rel="sponsored">${esc(ad.label)}</a></aside>`:''}</section>`);
}
for(const [path,qs] of chapters) {
  verifiedChapterPaths.push([path, qs[0].chapter, qs[0].exams[0]]);
  page(path,qs[0].chapter+' · '+qs[0].exams[0],`<h1>${esc(qs[0].chapter)}</h1><p>${esc(qs[0].exams[0])} · ${esc(qs[0].subject)} · ${qs.length} questions</p><a class="button primary" href="/practice?exam=${encodeURIComponent(qs[0].exams[0])}&subject=${encodeURIComponent(qs[0].subject)}&chapter=${encodeURIComponent(qs[0].chapter)}">Practice this chapter</a>${ad?`<aside class="notice">Sponsored · <a href="${esc(ad.url)}" rel="sponsored">${esc(ad.label)}</a></aside>`:''}<ul>${qs.filter(q=>q.en||q.solutionUrl).map(q=>`<li><a href="/solutions/${esc(q.id)}">Solution for question ${esc(q.officialId)}</a></li>`).join('')}</ul>`);
}
page('/chapters','Chapters',`<h1>Practice by chapter</h1>${verifiedChapterPaths.length?'<ul>'+verifiedChapterPaths.map(([path,name,exam])=>'<li><a href="'+esc(path)+'">'+esc(name)+' · '+esc(exam)+'</a></li>').join('')+'</ul>':'<p>Official chapter pages will appear as papers are cleared for republication.</p>'}<p><a href="/practice">Browse the demo question bank →</a></p>`);
writeFileSync('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${indexed.map(p=>`<url><loc>${esc(site+p)}</loc></url>`).join('')}</urlset>`);
writeFileSync('dist/robots.txt',`User-agent: *\nSitemap: ${site}/sitemap.xml\n`);
