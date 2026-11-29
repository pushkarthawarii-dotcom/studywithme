import { slowAttempt } from './revision.js';

export function reviewMock(questions,selected,skipped,secondsById){
  const skippedIds=new Set(skipped.map(q=>q.id));
  const chapters=new Map();
  const priority=[];
  questions.forEach((q,index)=>{
    const answer=selected[q.id];
    const blank=skippedIds.has(q.id);
    if(answer===undefined&&!blank)return;
    const wrong=!blank&&answer!==q.answer;
    const slow=!blank&&!wrong&&slowAttempt(q,Math.round(secondsById[q.id]||0));
    if(!wrong&&!blank&&!slow)return;
    priority.push(index);
    const key=JSON.stringify([q.subject,q.chapter]);
    if(!chapters.has(key))chapters.set(key,{subject:q.subject,chapter:q.chapter,wrong:0,skipped:0,slow:0});
    const chapter=chapters.get(key);
    if(wrong)chapter.wrong++;
    else if(blank)chapter.skipped++;
    else chapter.slow++;
  });
  const rows=[...chapters.values()].sort((a,b)=>(b.wrong+b.skipped)-(a.wrong+a.skipped)
    ||b.wrong-a.wrong||b.slow-a.slow||a.chapter.localeCompare(b.chapter));
  return {priority,chapters:rows};
}

export function scoredMockAttempts(mockId,attempts){
  const seen=new Set();
  return attempts.filter(attempt=>{
    if(attempt.mockId!==mockId||attempt.demo||seen.has(attempt.id))return false;
    seen.add(attempt.id);
    return true;
  });
}

export function mockRetryQuestions(attempts,questions){
  const available=new Map(questions.filter(q=>!q.demo&&!q.original).map(q=>[q.id,q]));
  return attempts.filter(attempt=>attempt.skipped||attempt.correct===false)
    .map(attempt=>available.get(attempt.id)).filter(Boolean);
}

export function mockSubjectResults(attempts){
  const subjects=new Map();
  for(const attempt of attempts){
    const subject=attempt.subject||'Unknown subject';
    if(!subjects.has(subject))subjects.set(subject,{subject,correct:0,wrong:0,skipped:0});
    const row=subjects.get(subject);
    if(attempt.skipped)row.skipped++;
    else if(attempt.correct)row.correct++;
    else row.wrong++;
  }
  return [...subjects.values()];
}
