import { examPattern } from './exam.js';

const draftKey='swm:mock-draft';

export function mockDraft(){
  try{return JSON.parse(sessionStorage.getItem(draftKey));}catch{return null;}
}

export function saveMockDraft(draft){
  try{
    if(draft)sessionStorage.setItem(draftKey,JSON.stringify(draft));
    else sessionStorage.removeItem(draftKey);
    return true;
  }catch{return false;}
}

function keyVersion(question){
  return JSON.stringify([question.answer,question.contentFingerprint??null,question.optionIds??null,question.options]);
}

export function draftQuestions(questions){
  return questions.map(q=>[q.id,keyVersion(q)]);
}

export function restoreMock(draft,bank){
  const pattern=examPattern(draft.exam,draft.year);
  if(!pattern||!Number.isFinite(draft.deadline)||!Array.isArray(draft.questions)
    ||typeof draft.title!=='string'||typeof draft.runId!=='string'||!draft.runId)return null;
  const count=pattern.sections.reduce((total,section)=>total+section.count,0);
  if(draft.questions.length!==count||!Number.isInteger(draft.current)||draft.current<0||draft.current>=count)return null;
  const lookup=new Map(bank.map(q=>[q.id,q]));
  const questions=draft.questions.map(item=>{
    if(!Array.isArray(item))return null;
    const [id,version]=item;
    const q=lookup.get(id);
    return q&&keyVersion(q)===version?q:null;
  });
  if(questions.some(q=>!q)||new Set(questions).size!==count)return null;
  let offset=0;
  const sections=pattern.sections.map(section=>{
    const items=questions.slice(offset,offset+section.count);
    offset+=section.count;
    return {...section,questions:items};
  });
  const selected={};
  const secondsById={};
  for(const section of sections){
    let count=0;
    for(const q of section.questions){
      if(!q.exams.includes(draft.exam)||q.subject!==section.subject||q.demo||q.original
        ||(q.responseType==='integer')!==Boolean(section.integer))return null;
      const value=draft.selected?.[q.id];
      if(value!==undefined){
        if(!Number.isSafeInteger(value)||q.responseType!=='integer'&&(value<0||value>=q.options.length))return null;
        count++;
        selected[q.id]=value;
      }
      const seconds=draft.secondsById?.[q.id];
      if(Number.isFinite(seconds)&&seconds>=0)secondsById[q.id]=seconds;
    }
    if(count>section.limit)return null;
  }
  const ids=new Set(questions.map(q=>q.id));
  return {
    current:draft.current,deadline:draft.deadline,selected,secondsById,
    marked:new Set((Array.isArray(draft.marked)?draft.marked:[]).filter(id=>ids.has(id))),
    visited:new Set((Array.isArray(draft.visited)?draft.visited:[]).filter(id=>ids.has(id))),
    test:{title:draft.title,sections},pattern,
  };
}
