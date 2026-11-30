import { createHash } from 'node:crypto';
import { originalLessons } from '../data/original.mjs';
import { canonicalPyqChapter } from '../data/pyq-chapters.mjs';
import { answerLabel, hasBilingualWorkedSolution, hasEnglishSolution, hasExplanation, hasHinglishSolution, hasWorkedSolution, renderExplanation } from '../public/solution.js';
import { diagram } from '../public/diagram.js';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import demo from '../data/demo.mjs';
import { httpsUrl, validatePublishedQuestion } from './markup-security.mjs';
const load = (file, fallback) => {
  try { return JSON.parse(gunzipSync(readFileSync('data/'+file+'.json.gz')).toString()); }
  catch(error) { if(error.code!=='ENOENT') throw error; }
  try { return JSON.parse(readFileSync('data/'+file+'.json','utf8')); }
  catch(error) { if(error.code==='ENOENT') return fallback; throw error; }
};
const sources=load('sources',{});
const catalog=load('catalog',{questions:[],queue:[],stats:{},discovered:[]});
const archiveDir='data/mirror-years';
const yearFiles=existsSync(archiveDir)?readdirSync(archiveDir).filter(file=>/^20\d\d(?:-extra)?\.json\.gz$/.test(file)).sort():[];
const archive=yearFiles.map(file=>JSON.parse(gunzipSync(readFileSync(archiveDir+'/'+file)).toString()));
const pdfArchiveDir='data/mirror-pdf';
const pdfArchive=existsSync(pdfArchiveDir)?readdirSync(pdfArchiveDir)
  .filter(file=>/^20\d\d\.json\.gz$/.test(file)).sort()
  .map(file=>JSON.parse(gunzipSync(readFileSync(pdfArchiveDir+'/'+file)).toString())):[];
const paperCrops=new Map(pdfArchive.flatMap(part=>part.questions.map(question=>[question.id,question])));
const previousMirror=load('mirror-pyqs',{questions:[],deferred:[],coverage:[]});
const hinglishSolutions=load('hinglish-solutions',{});
const hinglishDir='data/mirror-hinglish';
const hinglishFiles=existsSync(hinglishDir)?readdirSync(hinglishDir).filter(file=>/^20\d\d\.json\.gz$/.test(file)).sort():[];
const hinglishEditions=new Map();
for(const file of hinglishFiles){
  const entries=JSON.parse(gunzipSync(readFileSync(hinglishDir+'/'+file)).toString());
  for(const [id,edition] of Object.entries(entries))hinglishEditions.set(id,edition);
}
const mirror={questions:[],deferred:[],coverage:[]};
const localizedOptionConflicts=[];
const seenMirrorIds=new Set();
const seenFingerprints=new Set();
const seenPlainQuestions=new Set();
function plainQuestionKey(question){
  if(question.responseType==='integer'||question.options.length!==4||question.options.some(option=>!option.trim()))return null;
  if(question.diagram||question.questionImage||question.optionDiagrams?.some(Boolean))return null;
  const markup=(question.promptMarkup||'')+(question.optionMarkup||[]).join('');
  if(/<(?:svg|img|table)\b/i.test(markup))return null;
  const normalize=value=>value.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
  return JSON.stringify([normalize(question.prompt),question.options.map(normalize).sort()]);
}
function isolatedNumber(value){
  const text=(value||'').trim().replace(/^−/,'-');
  return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)?Number(text):null;
}
function preservesNumericOptions(question,edition){
  return !edition.options||edition.options.every((markup,index)=>{
    if (/<(?:img|svg)\b/i.test(markup)) return true;
    const hindi=isolatedNumber(markup.replace(/<[^>]*>/g,''));
    const english=isolatedNumber(question.options[index]);
    return hindi===null||english===null||hindi===english;
  });
}
function optionSignature(markup){
  const text=markup.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
  const figures=[...markup.matchAll(/<(img|use|path)\b[^>]*?\s(?:src|href|d)="([^"]+)"/g)]
    .map(([,element,asset])=>[element,asset]);
  return JSON.stringify([text,figures]);
}
function preservesOptionOrder(question,edition){
  if(!question.optionMarkup?.length||!edition.options?.length)return true;
  const original=question.optionMarkup.map(optionSignature);
  const localized=edition.options.map(optionSignature);
  const positions=new Map(original.map((signature,index)=>[signature,index]));
  if(positions.size!==original.length||new Set(localized).size!==original.length)return true;
  return !localized.every(signature=>positions.has(signature))||localized.every((signature,index)=>positions.get(signature)===index);
}
function matchesEdition(question,edition){
  if(!edition||edition.answer!==question.answer||edition.source!==question.solutionSourceUrl)return false;
  if(edition.fingerprint===(question.contentFingerprint??null))return true;
  const crop=paperCrops.get(question.id);
  return Boolean(crop&&crop.contentFingerprint&&edition.fingerprint===crop.contentFingerprint
    &&crop.sourceUrl===question.sourceUrl&&crop.paperNumber===question.paperNumber
    &&crop.solutionSourceUrl===question.solutionSourceUrl&&crop.officialId===question.officialId
    &&crop.answer===question.answer&&crop.responseType===question.responseType);
}
for(const part of [...archive,previousMirror,...pdfArchive]){
  for(const q of part.questions){
    if(seenMirrorIds.has(q.id)||q.contentFingerprint&&seenFingerprints.has(q.contentFingerprint))continue;
    const plainKey=plainQuestionKey(q);
    if(plainKey&&seenPlainQuestions.has(plainKey))continue;
    seenMirrorIds.add(q.id);
    if(q.contentFingerprint)seenFingerprints.add(q.contentFingerprint);
    if(plainKey)seenPlainQuestions.add(plainKey);
    const translation=hinglishSolutions[q.id];
    const reviewedHinglish=translation&&(typeof translation.expectedAnswer==='string'
      ?q.options[q.answer]===translation.expectedAnswer
      :translation.expectedFingerprint===q.contentFingerprint&&translation.expectedOptionIndex===q.answer);
    const edition=hinglishEditions.get(q.id);
    const matchedEdition=matchesEdition(q,edition);
    const usePaperOptions=reviewedHinglish&&translation.usePaperOptions===true;
    const validEdition=matchedEdition&&(usePaperOptions||preservesNumericOptions(q,edition)&&preservesOptionOrder(q,edition));
    if(matchedEdition&&!validEdition)localizedOptionConflicts.push(q);
    const chapter=q.chapter==='Chapter pending'&&validEdition&&edition.chapter?edition.chapter:q.chapter;
    mirror.questions.push({
      ...q,
      chapter:canonicalPyqChapter(q.exams[0],chapter),
      ...(validEdition?{promptMarkupHi:edition.prompt,optionMarkupHi:usePaperOptions?q.optionMarkup:edition.options,solutionMarkupHi:edition.solution}:{}),
      ...(reviewedHinglish?{steps:{...q.steps,hi:translation.steps}}:{})
    });
  }
  mirror.deferred.push(...part.deferred);
  mirror.coverage.push(...(part.coverage||[]));
}
const officialIds=new Set();
const officialSources=new Set();
for(const question of [...catalog.questions,...mirror.questions]){
  if(officialIds.has(question.id)) throw new Error('Duplicate published question ID: '+question.id);
  officialIds.add(question.id);
  const source=[question.sourceUrl,question.officialId].join('|');
  if(officialSources.has(source)) throw new Error('Duplicate official source question: '+source);
  officialSources.add(source);
}
const questions=[...catalog.questions,...mirror.questions,...demo];
for(const question of questions)validatePublishedQuestion(question);
const configuredSite=process.env.SITE_URL || 'https://studywithme-weld.vercel.app';
if(!httpsUrl(configuredSite))throw new Error('SITE_URL must be an HTTPS URL');
const site=new URL(configuredSite).origin;
const contact=httpsUrl(process.env.CONTACT_URL) ? process.env.CONTACT_URL : 'https://github.com/pushkarthawarii-dotcom/studywithme/issues';
const ad=process.env.AD_SPONSOR_LABEL && httpsUrl(process.env.AD_SPONSOR_URL) ? {label:process.env.AD_SPONSOR_LABEL,url:process.env.AD_SPONSOR_URL} : null;
const esc=(text)=>String(text??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const slug=text=>text.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const nav=[['/','⌂','Overview'],['/practice','▤','Question bank'],['/chapters','▧','Chapters'],['/practice?mode=exam','◷','Real Exam Mode'],['/bookmarks','♧','Bookmarks'],['/revision','↻','Smart Revision'],['/performance','▥','Performance'],['/flashcards','▤','Quick notes'],['/planner','✓','Study planner']];
rmSync('dist',{recursive:true,force:true});
mkdirSync('dist',{recursive:true});
cpSync('public','dist',{recursive:true});
const glyphSources=[...(existsSync('public/mirror-math.svg')?['public/mirror-math.svg']:[]),
  ...yearFiles.map(file=>archiveDir+'/'+file.replace(/\.json\.gz$/,'.svg')),
  ...hinglishFiles.map(file=>hinglishDir+'/'+file.replace(/\.json\.gz$/,'.svg'))];
const glyphPaths=new Map();
for(const file of glyphSources){
  for(const match of readFileSync(file,'utf8').matchAll(/<path id="(g[a-f0-9]+)" d="([A-Za-z0-9. ,+-]+)"\/>/g)){
    glyphPaths.set(match[1],match[2]);
  }
}
if(glyphPaths.size)writeFileSync('dist/mirror-math.svg','<svg xmlns="http://www.w3.org/2000/svg"><defs>'+
  [...glyphPaths].map(([id,path])=>`<path id="${id}" d="${path}"/>`).join('')+'</defs></svg>');
const original = originalLessons(slug,catalog.questions.filter(q=>q.chapter!=='Chapter pending'));
const originalByPath = new Map();
mkdirSync('dist/original',{recursive:true});
for(const {id,exam,subject,chapter,questions:items} of original){
  originalByPath.set('/chapters/'+[exam,subject,chapter].map(slug).join('/'), {id,exam,subject,chapter,count:items.length});
  writeFileSync('dist/original/'+id+'.json',JSON.stringify(items));
}
const paperDetails = new Map();
const practiceCatalog = questions.map(q=>{
  const {permissionEvidence,solutionPermission,...published}=q;
  if(!q.promptMarkup)return published;
  const {promptMarkup,optionMarkup,solutionMarkup,promptMarkupHi,optionMarkupHi,solutionMarkupHi,...summary}=published;
  const detailGroup = slug(q.sourceUrl.split('/').at(-2));
  if(!paperDetails.has(detailGroup)) paperDetails.set(detailGroup,{});
  paperDetails.get(detailGroup)[q.id] = {promptMarkup,optionMarkup,solutionMarkup,promptMarkupHi,optionMarkupHi,solutionMarkupHi};
  return {...summary,detailGroup,richSolution:Boolean(solutionMarkup),richSolutionHi:Boolean(solutionMarkupHi),richQuestionHi:Boolean(promptMarkupHi)};
});
const mirrorCounts=new Map();
function countPaperQuestions(items){
  for(const q of items){
    const counts=mirrorCounts.get(q.sourceUrl)||{published:0,worked:0,bilingual:0};
    counts.published++;
    if(hasWorkedSolution(q))counts.worked++;
    if(hasBilingualWorkedSolution(q))counts.bilingual++;
    mirrorCounts.set(q.sourceUrl,counts);
  }
}
countPaperQuestions(mirror.questions);
countPaperQuestions(catalog.questions);
const coverageByUrl=new Map();
for(const paper of mirror.coverage){
  if(!paper.expected&&coverageByUrl.get(paper.url)?.expected)continue;
  coverageByUrl.set(paper.url,paper);
}
const coveragePapers=[...coverageByUrl.values()].map(paper=>({
  ...paper,...(mirrorCounts.get(paper.url)||{published:0,worked:0,bilingual:0})
})).sort((a,b)=>a.year-b.year||a.exam.localeCompare(b.exam)||a.shift.localeCompare(b.shift));
const officialCoverage=sources.papers.map(paper=>({
  exam:paper.exam,year:paper.year,shift:paper.shift,url:paper.paperUrl,
  expected:paper.format==='neet-booklet-2020'?180:75,
  ...(mirrorCounts.get(paper.paperUrl)||{published:0,worked:0,bilingual:0})
}));
const publishedPyqs=[...catalog.questions,...mirror.questions];
const pyqTotals={
  workedSolutions: publishedPyqs.filter(hasWorkedSolution).length,
  bilingualSolutions: publishedPyqs.filter(hasBilingualWorkedSolution).length,
  bilingualQuestions: publishedPyqs.filter(q=>q.promptHi||q.promptMarkupHi).length,
};
writeFileSync('dist/pyq-coverage.json',JSON.stringify({
  papers:coveragePapers,
  officialPapers:officialCoverage,
  published:mirror.questions.length,
  totalPublished:mirror.questions.length+catalog.questions.length,
  ...pyqTotals,
}));
mkdirSync('dist/question-details',{recursive:true});
for(const [name,details] of paperDetails){
  writeFileSync('dist/question-details/'+name+'.json',JSON.stringify(details));
}
writeFileSync('dist/catalog.json',JSON.stringify({questions:practiceCatalog,originalLessons:[...originalByPath.values()]}));
const indexed=[];
const verifiedChapterPaths=[];
const examLabel=exam=>exam==='NEET'?'NEET UG':exam;
const seoText=value=>String(value||'').replace(/\s+/g,' ').trim();
const shortText=(value,max=155)=>{
  const text=seoText(value);
  if(text.length<=max)return text;
  const end=text.lastIndexOf(' ',max-1);
  return text.slice(0,end>max/2?end:max-1)+'…';
};
const encodeLd=value=>JSON.stringify(value).replace(/</g,'\\u003c');
const homeCrumb={name:'StudyWithMe',path:'/'};
const chaptersCrumb={name:'Chapters',path:'/chapters'};
function chapterTrail(exam,subject,chapter){
  const examPath='/chapters/'+slug(exam);
  const subjectPath=examPath+'/'+slug(subject);
  const trail=[homeCrumb,chaptersCrumb,{name:examLabel(exam),path:examPath},{name:subject,path:subjectPath}];
  if(chapter)trail.push({name:chapter,path:subjectPath+'/'+slug(chapter)});
  return trail;
}
function page(path,title,body,{index=true,description='Practice JEE Main and NEET questions by chapter with explained answers in English and Roman Hinglish.',breadcrumbs=[]}={}){
  if(index) indexed.push(path);
  const url=site+path;
  const fullTitle=title+' · StudyWithMe';
  const publicMetadata=index?`<meta property="og:site_name" content="StudyWithMe"><meta property="og:type" content="${path.startsWith('/solutions/')?'article':'website'}"><meta property="og:title" content="${esc(fullTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}">`:'';
  const itemList=breadcrumbs.map(({name,path},i)=>({'@type':'ListItem',position:i+1,name,item:site+path}));
  const schema=index&&path==='/'?{'@context':'https://schema.org','@type':'WebSite',name:'StudyWithMe',url}
    :index&&itemList.length>1?{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:itemList}:null;
  const structuredData=schema?`<script type="application/ld+json">${encodeLd(schema)}</script>`:'';
  const breadcrumbNav=breadcrumbs.length>1?`<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${breadcrumbs.map(({name,path},i)=>
    `<li>${i===breadcrumbs.length-1?`<span aria-current="page">${esc(name)}</span>`:`<a href="${esc(path)}">${esc(name)}</a>`}</li>`).join('')}</ol></nav>`:'';
  const destination=path==='/'?'dist/index.html':'dist'+path+'.html';
  mkdirSync(destination.slice(0,destination.lastIndexOf('/')),{recursive:true});
  writeFileSync(destination,`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(fullTitle)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(url)}">${publicMetadata}${structuredData}${index?'':'<meta name="robots" content="noindex, nofollow">'}<link rel="icon" type="image/svg+xml" href="/logo.svg"><link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script><script type="module" src="/study.js"></script></head><body data-page="${esc(path)}"><a class="skip" href="#main">Skip to content</a><aside class="sidebar"><a href="/" class="brand"><img class="logo" src="/logo.svg" alt="" width="44" height="44"><span>StudyWithMe<small>EXAM PRACTICE</small></span></a><div class="navlabel">WORKSPACE</div><nav aria-label="Main navigation">${nav.map(([url,icon,label])=>`<a href="${url}" ${url===path?'aria-current="page"':''}><span aria-hidden="true">${icon}</span>${label}</a>`).join('')}</nav><div class="sidefoot"><a href="/report">⚑ &nbsp; Report an error</a><a href="/editor">⚙ &nbsp; Editor queue</a></div></aside><div class="shell"><header class="top"><button class="menu" aria-label="Open navigation" aria-expanded="false">☰</button><a class="mobilebrand" href="/"><img class="logo" src="/logo.svg" alt="" width="44" height="44"> StudyWithMe</a><nav class="header-nav" aria-label="Primary navigation">${nav.slice(0,4).concat([nav[5],nav[7]]).map(([url,icon,label])=>`<a href="${url}" ${url===path?'aria-current="page"':''}>${label}</a>`).join('')}</nav><button id="themeToggle" class="button light" type="button">Dark</button><a class="toplink" href="/practice"><span aria-hidden="true">↗</span> Start practice</a></header><main id="main">${breadcrumbNav}${body}</main><footer><span>StudyWithMe</span><a href="/privacy">Privacy</a><a href="/contact">Contact</a><a href="/report">Report an error</a></footer></div><dialog class="diagram-viewer" aria-labelledby="diagram-title"><div class="diagram-toolbar"><strong id="diagram-title">Diagram</strong><button type="button" class="button light" data-zoom="-1" aria-label="Zoom out">−</button><output aria-live="polite">100%</output><button type="button" class="button light" data-zoom="1" aria-label="Zoom in">+</button><form method="dialog" class="close-diagram"><button class="button light" aria-label="Close diagram">✕</button></form></div><div class="diagram-stage" tabindex="0" aria-label="Scrollable diagram"><img alt=""></div></dialog></body></html>`);
}
page('/','JEE Main and NEET UG PYQ Practice',`
<section class="hero"><div><h1>JEE Main and NEET UG practice</h1><p>Build exam confidence one chapter at a time. Practice for JEE Main and NEET, then revise the questions you missed.</p><div class="heroactions"><a class="button mint" href="/practice">Explore question bank <span>→</span></a><a class="button outline" href="/practice?mode=exam">◷ &nbsp; Take a full mock</a></div></div><div class="orbit" aria-hidden="true"><div class="ring r1"></div><div class="ring r2"></div><div class="ring r3"></div><i class="star s1">✦</i><i class="star s2">✦</i><i class="star s3">✧</i><div class="formula">π</div><div class="formula f2">∑</div><div class="formula f3">+4</div></div></section>
<section class="metricrow" aria-label="Your practice activity"><article><span class="stat-icon lilac">▤</span><div><strong id="attemptCount">0</strong><span>Questions attempted</span></div></article><article><span class="stat-icon mintbg">◎</span><div><strong id="accuracy">—</strong><span>Practice accuracy</span></div></article><article><span class="stat-icon orange">↻</span><div><strong id="revisionCount">0</strong><span>Ready for revision</span></div></article></section>
<div class="sectionhead"><div><h2>Choose your exam</h2><p>Find practice organized by subject and chapter.</p></div><a href="/chapters">Browse chapters →</a></div>
<section class="examgrid"><a class="examcard" href="/chapters/jee-main"><span class="examicon lilac">∫</span><span class="pill lilac">ENGINEERING</span><h3>JEE Main</h3><p>Physics, Chemistry and Mathematics</p><span class="examfoot">Browse JEE Main <b>↗</b></span></a><a class="examcard" href="/chapters/neet"><span class="examicon mintbg">✚</span><span class="pill mintbg">MEDICAL</span><h3>NEET UG</h3><p>Physics, Chemistry and Biology</p><span class="examfoot">Browse NEET questions <b>↗</b></span></a></section>
<div class="notice"><span>ⓘ</span><div><strong>Previous-year questions</strong><p>${catalog.questions.length+mirror.questions.length} questions available across JEE Main, NEET UG, AIEEE and AIPMT.</p></div><a href="/coverage">See year and shift coverage →</a></div>`);
for(const [path,title] of [['/practice','Question bank'],['/bookmarks','Bookmarks'],['/revision','Smart Revision']]) page(path,title,`<div class="sectionhead"><div><h1>${title}</h1><p id="practiceSubtitle">Choose a set and answer at your own pace.</p></div></div><div id="practice" aria-live="polite"><p>Loading questions…</p></div>`,{index:false});
page('/privacy','Privacy',`<h1>Privacy</h1><p>Bookmarks, attempts and revision history are stored in this browser. Clear the site’s browser storage to remove them.</p><p>External sources and reports open on other websites and follow their own privacy policies. The site does not require an account.</p>${ad?'<p>Eligible content pages include a configurable sponsor link.</p>':''}`);
page('/contact','Contact',`<h1>Contact</h1><p>For project questions or feedback, use the project contact channel.</p><a class="button primary" href="${esc(contact)}">Open contact channel ↗</a>`);
page('/report','Report an error',`<h1>Report an error</h1><p>Include the question ID, source when available, and what should be corrected. GitHub issues are public.</p><form id="report" class="panel"><label>Question ID<input name="question" maxlength="150"></label><label>What needs correcting?<textarea name="details" required maxlength="1500" rows="5"></textarea></label><button class="button primary">Continue to GitHub ↗</button></form>`,{index:false});
page('/editor','Editor queue',`<h1>Editor queue</h1><p>Public summary of the import. Editors with repository access can review workflow artifacts and update the source configuration.</p><div class="metricrow">${[['Official papers found',catalog.stats.officialPaperInventory],['Papers configured',catalog.stats.configuredPapers],['Official papers pending',catalog.stats.pendingOfficialPapers],['Permission-confirmed PYQs',mirror.questions.length],['Mirror questions deferred',mirror.deferred.length],['Hinglish option conflicts',localizedOptionConflicts.length],['Mirror worked solutions',mirror.questions.filter(q=>hasEnglishSolution(q)&&q.solutionKind!=='guided').length],['Mirror Hinglish solutions pending',mirror.questions.filter(q=>!hasHinglishSolution(q)||q.solutionKind==='guided').length]].map(([label,value])=>`<article><div><strong>${Number(value||0)}</strong><span>${label}</span></div></article>`).join('')}</div><div class="panel"><h2>Import status</h2><p>${catalog.stats.mapped||0} IDs mapped to the NTA final key · ${catalog.questions.length} NTA-hosted questions · ${mirror.questions.length} permission-confirmed mirror questions published</p>${localizedOptionConflicts.map(q=>`<p>${esc(q.shift)} · Question ${q.paperNumber} · Hinglish option text or order needs review</p>`).join('')}${catalog.queue.map(item=>`<p>${esc(item.paper)} · ${esc(item.reason)}</p>`).join('')}<p><a href="https://github.com/pushkarthawarii-dotcom/studywithme/actions">Workflow runs ↗</a> · <a href="https://github.com/pushkarthawarii-dotcom/studywithme/edit/main/data/sources.json">Review source configuration ↗</a></p></div>`,{index:false});
page('/performance','Performance', '<h1>Performance</h1><div id="performance"></div>',{index:false});
page('/flashcards','Quick revision notes','<h1>Quick revision notes</h1><p>Chapter-wise formulas and essential concepts for JEE and NEET.</p><div id="flashcards"></div>');
page('/planner','Study planner','<h1>Study planner</h1><div id="planner"></div>',{index:false});
page('/coverage','PYQ coverage',`<h1>PYQ coverage</h1><p>${publishedPyqs.length} previous-year questions in practice. ${pyqTotals.bilingualQuestions} have questions and options in English and Hinglish.</p><p>${pyqTotals.workedSolutions} have worked solutions, including ${pyqTotals.bilingualSolutions} with both languages available.</p><div class="table-scroll"><table><thead><tr><th>Exam</th><th>Year</th><th>Sitting</th><th>Questions</th><th>Worked solutions</th><th>English + Hinglish solutions</th></tr></thead><tbody>${[
  ...officialCoverage,
  ...coveragePapers,
].map(paper=>`<tr><td>${esc(paper.exam)}</td><td>${paper.year}</td><td>${esc(paper.shift)}</td><td>${paper.published?`<a href="/practice?${esc(new URLSearchParams({exam:paper.exam,year:paper.year,shift:paper.shift}))}">${paper.published} questions</a>`:'Pending'}${paper.expected?' / '+paper.expected:''}</td><td>${paper.worked}</td><td>${paper.bilingual}</td></tr>`).join('')}</tbody></table></div>`);
const chapters=new Map();
for(const q of questions.filter(q=>!q.demo)){
  const path='/chapters/'+slug(q.exams[0])+'/'+slug(q.subject)+'/'+slug(q.chapter);
  if(!chapters.has(path)) chapters.set(path,[]);
  chapters.get(path).push(q);
}
const publicSolutionIds=new Set();
function eligibleSolution(q){
  return q.chapter!=='Chapter pending'&&!q.pdfFallback&&q.solutionKind!=='guided'&&hasEnglishSolution(q)
    &&seoText(q.prompt).length>=32&&!/^\s*(?:paper question|question|booklet [^·]+ · question)\s+\d+\s*$/i.test(q.prompt);
}
function solutionPage(q,index){
  const exam=q.exams[0];
  const sitting=shortText(seoText(q.shift).replace(/\b(?:JEE Main|NEET(?: UG)?|20\d{2})\b|\(?Online\)?/gi,'').trim(),36);
  const title=shortText(q.chapter,48)+' PYQ · '+examLabel(exam)+' '+q.year+(sitting?' · '+sitting:'')+' Q'+(q.paperNumber||q.officialId);
  const path='/solutions/'+q.id;
  const question=q.promptMarkup?`<div class="pyq-rich">${q.promptMarkup}</div>`:`<p class="math">${esc(q.prompt)}</p>`;
  const options=q.options.length&&q.options.some((value,i)=>value||q.optionMarkup?.[i]||q.optionDiagrams?.[i])
    ?`<ol class="solution-options">${q.options.map((value,i)=>`<li><strong>${esc(answerLabel(i,q))}.</strong> ${q.optionMarkup?.[i]?`<div class="pyq-rich">${q.optionMarkup[i]}</div>`:esc(value)}${diagram(q.optionDiagrams?.[i],q.optionAlts?.[i]||'Option '+answerLabel(i,q))}</li>`).join('')}</ol>`:'';
  const answer=q.optionMarkup?.[q.answer]?`<div class="pyq-rich">${q.optionMarkup[q.answer]}</div>`:esc(q.options[q.answer]||'');
  page(path,title,`<section class="panel"><h1>${esc(q.chapter)} PYQ solution</h1><p>${esc(examLabel(exam))} · ${q.year} · ${esc(q.shift||'')}${q.paperNumber?' · Question '+q.paperNumber:''}</p>
    <h2>Question</h2>${question}${diagram(q.diagram,q.alt,q.sourcePrompt?'Enlarge question':'Enlarge diagram')}${diagram(q.questionImage,'Original question '+q.officialId,'Enlarge question')}${options}
    <div id="publicSolution" data-id="${esc(q.id)}"><section class="solution"><h2>${hasWorkedSolution(q)?'Worked solution':'Answer review'}</h2>
    <div class="solution-answer"><strong>${esc(q.answerAuthority||'Official answer')} · ${esc(answerLabel(q.answer,q))}</strong>${answer}</div>
    ${renderExplanation(q)}${diagram(q.solutionDiagram,q.solutionAlt)}${q.solutionUrl&&!hasExplanation(q)?`<a href="${esc(q.solutionUrl)}">${esc(q.attribution||'Matched solution source')} ↗</a>`:''}</section></div>
    <div class="actions"><a class="button primary" href="/practice?question=${encodeURIComponent(q.id)}">Practice this question</a></div>
    ${ad?`<aside class="notice">Sponsored · <a href="${esc(ad.url)}" rel="sponsored">${esc(ad.label)}</a></aside>`:''}</section>`,{
      index,description:shortText(examLabel(exam)+' '+q.year+' '+q.chapter+' worked PYQ. '+q.prompt),
      breadcrumbs:[...chapterTrail(exam,q.subject,q.chapter),{name:'Question solution',path}],
    });
  publicSolutionIds.add(q.id);
}
for(const q of publishedPyqs){
  if(q.promptMarkup){
    // An ID-based cohort keeps public URLs stable as new papers enter the bank.
    if(eligibleSolution(q)&&createHash('sha256').update(q.id).digest()[0]<16)solutionPage(q,true);
  }else if(hasExplanation(q)||q.solutionUrl)solutionPage(q,eligibleSolution(q));
}
for(const path of new Set([...chapters.keys(),...originalByPath.keys()])){
  const qs=chapters.get(path)||[];
  const bank=originalByPath.get(path);
  const {exam,subject,chapter}=bank||{exam:qs[0].exams[0],subject:qs[0].subject,chapter:qs[0].chapter};
  const solved=qs.filter(hasWorkedSolution).length;
  const practice=new URLSearchParams({exam,subject,chapter});
  const officialLinks=qs.length?`<div class="actions"><a class="button primary" href="/practice?${esc(practice)}">Practice PYQs</a><a class="button light" href="/practice?mode=timed&amp;${esc(practice)}">Timed PYQ test</a></div>`:'';
  const originalLinks=bank?`<section class="panel lesson-section"><h2>Original Practice</h2><p>${bank.count} questions · ${bank.count} with worked solutions</p><div class="actions"><a class="button primary" href="/practice?original=${bank.id}">Practice original questions</a><a class="button light" href="/practice?original=${bank.id}&amp;mode=timed">Timed original test</a></div></section>`:'';
  verifiedChapterPaths.push({path,chapter,exam,subject,count:qs.length,solved,original:bank?.count||0});
  page(path,chapter+' PYQs and practice · '+examLabel(exam),`<h1>${esc(chapter)} PYQs and practice</h1><p>${esc(examLabel(exam))} · ${esc(subject)}</p>
    ${qs.length?`<section class="panel lesson-section"><h2>Previous-year questions</h2><p>${qs.length} PYQs · ${solved} with worked solutions</p>${officialLinks}
    ${solved?`<ul class="catalog-list">${qs.filter(hasWorkedSolution).map(q=>`<li><a href="${publicSolutionIds.has(q.id)?'/solutions/'+esc(q.id):'/practice?question='+encodeURIComponent(q.id)}">${q.paperNumber?esc(q.year+' · '+q.shift+' · Question '+q.paperNumber):'Solution for question '+esc(q.officialId)}</a></li>`).join('')}</ul>`:''}</section>`:''}
    ${originalLinks}
    ${ad?`<aside class="notice">Sponsored · <a href="${esc(ad.url)}" rel="sponsored">${esc(ad.label)}</a></aside>`:''}`,{
      index:chapter!=='Chapter pending',
      description:shortText('Practice '+chapter+' for '+examLabel(exam)+' '+subject+'. '+(qs.length?qs.length+' PYQs and '+solved+' worked solutions. ':'')+(bank?bank.count+' original practice questions.':'')),
      breadcrumbs:chapterTrail(exam,subject,chapter),
    });
}
function publicLessons(lessons){
  return `<ul class="chapter-catalog">${[...lessons].sort((a,b)=>a.chapter.localeCompare(b.chapter)).map(lesson=>
    `<li><a href="${esc(lesson.path)}"><strong>${esc(lesson.chapter)}</strong><small>${lesson.count} PYQs · ${lesson.solved} worked solutions${lesson.original?' · '+lesson.original+' original':''}</small></a></li>`).join('')}</ul>`;
}
const examGroups=new Map();
for(const lesson of verifiedChapterPaths){
  if(lesson.chapter==='Chapter pending')continue;
  if(!examGroups.has(lesson.exam))examGroups.set(lesson.exam,new Map());
  const subjects=examGroups.get(lesson.exam);
  if(!subjects.has(lesson.subject))subjects.set(lesson.subject,[]);
  subjects.get(lesson.subject).push(lesson);
}
for(const [exam,subjects] of examGroups){
  const examPath='/chapters/'+slug(exam);
  const name=examLabel(exam);
  const examTrail=[homeCrumb,chaptersCrumb,{name,path:examPath}];
  page(examPath,name+' PYQs and chapter practice',`<h1>${esc(name)} PYQs and chapter practice</h1>
    <p>Browse previous-year questions and worked solutions by subject.</p>
    <ul class="chapter-catalog">${[...subjects].sort(([a],[b])=>a.localeCompare(b)).map(([subject,lessons])=>
      `<li><a href="${examPath}/${slug(subject)}"><strong>${esc(subject)}</strong><small>${lessons.length} chapters · ${lessons.reduce((sum,lesson)=>sum+lesson.count,0)} PYQs</small></a></li>`).join('')}</ul>
    <div class="actions"><a class="button primary" href="/practice?${esc(new URLSearchParams({exam}))}">Open question bank</a>
      <a class="button light" href="/practice?${esc(new URLSearchParams({mode:'exam',exam}))}">Take a full mock</a></div>`,{
      description:'Browse '+name+' previous-year questions, worked solutions and chapter practice by subject.',breadcrumbs:examTrail,
    });
  for(const [subject,lessons] of subjects){
    const subjectPath=examPath+'/'+slug(subject);
    page(subjectPath,name+' '+subject+' PYQs by chapter',`<h1>${esc(name+' '+subject)} PYQs by chapter</h1>
      <p>Choose a chapter to practice previous-year questions or explore worked solutions.</p>${publicLessons(lessons)}`,{
        description:'Browse '+name+' '+subject+' PYQs, worked solutions and original practice questions by chapter.',
        breadcrumbs:[...examTrail,{name:subject,path:subjectPath}],
      });
  }
}
page('/chapters','JEE Main and NEET UG chapter practice',`<h1>Practice by chapter</h1>
  <p>Choose an exam for previous-year questions, Original Practice and timed tests.</p>
  <ul class="chapter-catalog">${[...examGroups.keys()].map(exam=>`<li><a href="/chapters/${slug(exam)}"><strong>${esc(examLabel(exam))}</strong></a></li>`).join('')}</ul>`,{
  description:'Explore JEE Main and NEET UG chapters across Physics, Chemistry, Mathematics and Biology.',breadcrumbs:[homeCrumb,chaptersCrumb],
});
const sitemapUrls=[...new Set(indexed)].sort();
writeFileSync('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemapUrls.map(p=>`<url><loc>${esc(site+p)}</loc></url>`).join('')}</urlset>`);
writeFileSync('dist/robots.txt',`User-agent: *\nSitemap: ${site}/sitemap.xml\n`);
