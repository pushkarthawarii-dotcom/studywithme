import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeLd, pageSchema } from '../scripts/search-metadata.mjs';
import { examGuides } from '../data/exam-guide.mjs';
import { examPattern } from '../public/exam.js';

test('public exam guides distinguish shown and answerable questions and link to supported mock years',()=>{
  const [jee,neet]=examGuides;
  assert.deepEqual(jee.patterns.map(p=>[p.year,p.shown,p.attempts,p.minutes,p.maxMarks,p.mock]),[
    [2027,75,75,180,300,false],[2026,75,75,180,300,true],[2025,75,75,180,300,true],[2024,90,75,180,300,true],
  ]);
  assert.deepEqual(neet.patterns.map(p=>[p.year,p.shown,p.attempts,p.minutes,p.maxMarks]),[
    [2026,180,180,180,720],[2025,180,180,180,720],[2024,200,180,200,720],
  ]);
  for(const guide of examGuides)for(const row of guide.patterns){
    assert(row.sources.length);
    if(row.mock)assert.deepEqual(row.sections,examPattern(guide.exam,row.year).sections);
  }
});

test('search metadata links canonical breadcrumbs, the site and the visible learning resource',()=>{
  const site='https://studywithme-weld.vercel.app';
  const path='/exam-pattern/jee-main';
  const data=pageSchema({site,path,title:'JEE Main Paper 1',description:'Worked examples and questions',
    breadcrumbs:[{name:'StudyWithMe',path:'/'},{name:'JEE Main Paper 1',path}],
    kind:'WebPage',resource:{type:'Exam guide',languages:['en'],topics:['JEE Main Paper 1']}});
  const graph=data['@graph'];
  const page=graph.find(node=>node['@type']==='WebPage');
  const crumbs=graph.find(node=>node['@type']==='BreadcrumbList');
  const resource=graph.find(node=>node['@type']==='LearningResource');
  assert.equal(page.url,site+path);
  assert.equal(page.mainEntity['@id'],resource['@id']);
  assert.equal(page.breadcrumb['@id'],crumbs['@id']);
  assert.equal(crumbs.itemListElement.at(-1).item,site+path);
  assert.equal(page.isPartOf['@id'],site+'/#website');
  const name='<StudyWithMe>';
  assert(!encodeLd({name}).includes('<'));
  assert.deepEqual(JSON.parse(encodeLd({name})),{name});
});
