const DAY_MS=86400000;
export const revisionLabels={wrong:'Wrong',skipped:'Skipped',slow:'Slow',new:'New practice'};

export function slowAttempt(question,seconds){
  const target=question.exams.includes('JEE Main')?144:60;
  return Number.isFinite(seconds)&&seconds>target;
}

export function revisionHistory(attempts,wrong){
  const byId=new Map();
  const missedChapters=new Map();
  for(const attempt of attempts){
    if(attempt.demo)continue;
    const key=(attempt.subject||'')+'/'+(attempt.chapter||'');
    const previous=byId.get(attempt.id);
    const misses=(previous?.misses||0)+Number(attempt.correct===false||attempt.skipped===true);
    byId.set(attempt.id,{...attempt,misses});
    if(attempt.correct===false||attempt.skipped)missedChapters.set(key,(missedChapters.get(key)||0)+1);
  }
  for(const id of wrong){
    if(!byId.has(id))byId.set(id,{id,correct:false,misses:1});
  }
  return {byId,missedChapters};
}

export function revisionReason(q,last){
  if(!last)return null;
  if(last.skipped)return 'skipped';
  if(last.correct===false)return 'wrong';
  return slowAttempt(q,last.seconds)?'slow':null;
}

export function localDay(now=new Date()){
  return [now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
}

export function dailyRevision(questions,history,now=Date.now(),limit=10){
  const prioritized=[];
  const fresh=[];
  const seen=new Set();
  for(const q of questions){
    if(q.demo||seen.has(q.id))continue;
    seen.add(q.id);
    const last=history.byId.get(q.id);
    const reason=revisionReason(q,last);
    const conceptMisses=history.missedChapters.get(q.subject+'/'+q.chapter)||0;
    if(!last)fresh.push({id:q.id,reason:'new',conceptMisses,year:q.year||0});
    if(!reason)continue;
    const days=last.misses>1?0:reason==='slow'?2:1;
    const due=(last.at||0)+days*DAY_MS;
    prioritized.push({id:q.id,reason,due,ready:due<=now,misses:last.misses,conceptMisses});
  }
  const order=(a,b)=>b.misses-a.misses||b.conceptMisses-a.conceptMisses||a.due-b.due;
  const ready=prioritized.filter(item=>item.ready).sort(order);
  const fallback=prioritized.filter(item=>!item.ready).sort(order);
  fresh.sort((a,b)=>b.conceptMisses-a.conceptMisses||b.year-a.year);
  return [...ready,...fallback,...fresh].slice(0,limit).map(({id,reason})=>({id,reason}));
}
