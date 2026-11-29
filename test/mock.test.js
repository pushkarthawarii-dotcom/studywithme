import { test } from 'node:test';
import assert from 'node:assert/strict';
import { examPattern } from '../public/exam.js';
import { draftQuestions, restoreMock } from '../public/mock-session.js';
import { mockRetryQuestions, mockSubjectResults, reviewMock, scoredMockAttempts } from '../public/mock-review.js';

function savedJeeMock(){
  const pattern=examPattern('JEE Main',2024);
  const bank=pattern.sections.flatMap(rule=>Array.from({length:rule.count},(_,i)=>({
    id:rule.name+i,exams:['JEE Main'],subject:rule.subject,chapter:rule.name,
    responseType:rule.integer?'integer':'mcq',options:rule.integer?[]:['A','B','C','D'],answer:1,
  })));
  const draft={
    exam:'JEE Main',year:2024,title:'Mock',runId:'test',deadline:10000,current:1,
    questions:draftQuestions(bank),selected:{[bank[0].id]:0},
    secondsById:{[bank[0].id]:152},marked:[bank[0].id],visited:[bank[0].id,bank[1].id],
  };
  return {bank,draft};
}

test('restoring a mock keeps the original deadline, order, answers and review marks',()=>{
  const {bank,draft}=savedJeeMock();
  const restored=restoreMock(draft,bank);
  assert.equal(restored.deadline,10000);
  assert.equal(restored.current,1);
  assert.deepEqual(restored.selected,draft.selected);
  assert.deepEqual(restored.secondsById,draft.secondsById);
  assert.deepEqual([...restored.marked],draft.marked);
  assert.deepEqual(restored.test.sections.flatMap(section=>section.questions),bank);
});

test('a changed answer key or a draft beyond an optional section limit cannot be resumed',()=>{
  const {bank,draft}=savedJeeMock();
  const updated=bank.map((q,i)=>i===1?{...q,answer:2}:q);
  assert.equal(restoreMock(draft,updated),null);
  for(const q of bank.slice(20,26))draft.selected[q.id]=1;
  assert.equal(restoreMock(draft,bank),null);
});

test('mock review ranks mistakes and scored skips and ignores unused optional questions',()=>{
  const {bank}=savedJeeMock();
  const [wrong,skipped,slowCorrect,unused]=bank;
  const result=reviewMock([wrong,skipped,slowCorrect,unused],{[wrong.id]:0,[slowCorrect.id]:1},[skipped],{[slowCorrect.id]:155});
  assert.deepEqual(result.priority,[0,1,2]);
  assert.deepEqual(result.chapters,[{subject:'Physics',chapter:'Physics A',wrong:1,skipped:1,slow:1}]);
});


test('saved mock retries reuse only that mock’s available incorrect and scored skipped questions',()=>{
  const {bank}=savedJeeMock();
  const [right,wrong,blank]=bank;
  const attempts=[
    {id:right.id,mockId:'first',correct:true,subject:'Physics'},
    {id:wrong.id,mockId:'first',correct:false,subject:'Physics'},
    {id:blank.id,mockId:'first',skipped:true,correct:false,subject:'Physics'},
    {id:wrong.id,correct:true,subject:'Physics'},
    {id:right.id,mockId:'second',correct:false,subject:'Physics'},
  ];
  const scored=scoredMockAttempts('first',attempts);
  assert.deepEqual(mockSubjectResults(scored),[{subject:'Physics',correct:1,wrong:1,skipped:1}]);
  assert.deepEqual(mockRetryQuestions(scored,bank),[wrong,blank]);
  assert.deepEqual(mockRetryQuestions(scored,[wrong]),[wrong]);
});
