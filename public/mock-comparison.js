const metrics=[
  {label:'Marks',key:'marks',unit:''},
  {label:'Accuracy',key:'accuracy',unit:'%'},
  {label:'Answered',key:'answered',unit:''},
  {label:'Skipped',key:'skipped',unit:''},
];

export function groupMockResults(results){
  const groups=new Map();
  const seen=new Set();
  for(const result of results){
    if(!result?.id||seen.has(result.id)||!result.exam||!Number.isInteger(result.year)
      ||!Number.isFinite(result.at)||!Number.isFinite(result.marks)||!Number.isFinite(result.maxMarks)||result.maxMarks<=0)continue;
    seen.add(result.id);
    const key=JSON.stringify([result.exam,result.year,result.maxMarks]);
    if(!groups.has(key))groups.set(key,{exam:result.exam,year:result.year,ceiling:result.maxMarks,results:[]});
    groups.get(key).results.push(result);
  }
  for(const group of groups.values())group.results.sort((a,b)=>a.at-b.at);
  return [...groups.values()].sort((a,b)=>b.results.at(-1).at-a.results.at(-1).at);
}

function mockMetrics(result){
  const answered=result.correct+result.incorrect;
  return {
    marks:result.marks,answered,skipped:result.skipped,
    accuracy:answered?100*result.correct/answered:null,
  };
}

export function compareMocks(baseline,comparison){
  if(!baseline||!comparison||baseline.id===comparison.id||baseline.exam!==comparison.exam
    ||baseline.year!==comparison.year||baseline.maxMarks!==comparison.maxMarks)return [];
  const first=mockMetrics(baseline);
  const second=mockMetrics(comparison);
  return metrics.map(metric=>{
    const before=first[metric.key],after=second[metric.key];
    return {...metric,before,after,change:before===null||after===null?null:after-before};
  });
}

export function renderMockComparison(root,results,detailUrl,escape){
  const groups=groupMockResults(results);
  if(!groups.length)return;
  const dateStamp=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const number=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});
  const signed=new Intl.NumberFormat(undefined,{maximumFractionDigits:1,signDisplay:'exceptZero'});
  const examLabel=group=>group.exam+' '+group.year+' · '+group.ceiling+' marks';
  root.innerHTML=`<h2>Mock progress</h2><label class="mock-group-label">Exam and year
    <select id="mock-progress-group">${groups.map((group,index)=>`<option value="${index}">${escape(examLabel(group))}</option>`).join('')}</select>
  </label><div id="mock-progress-trend"></div><div id="mock-progress-compare"></div>`;
  const select=root.querySelector('#mock-progress-group');
  const trend=root.querySelector('#mock-progress-trend');
  const comparisonArea=root.querySelector('#mock-progress-compare');

  function showGroup(){
    const group=groups[Number(select.value)];
    const latest=group.results.slice(-8);
    const floor=-group.ceiling/4;
    const range=group.ceiling-floor;
    const zero=(0-floor)/range*100;
    trend.innerHTML=`<h3>Recent scores</h3><ul class="mock-score-trend">
      ${latest.map(result=>{
        const end=Math.max(0,Math.min(100,(result.marks-floor)/range*100));
        const width=Math.abs(zero-end);
        const left=Math.min(zero,end);
        return `<li><a href="${detailUrl(result.id)}" title="${escape(result.title)}">${escape(dateStamp.format(result.at))}</a>
          <span class="mock-score-track" aria-hidden="true" data-zero="${zero}"><span class="mock-score-bar${result.marks<0?' negative':''}" data-start="${left}" data-length="${width}"></span></span>
          <strong>${escape(result.marks)} / ${escape(result.maxMarks)}</strong></li>`;
      }).join('')}</ul>`;
    for(const track of trend.querySelectorAll('.mock-score-track')){
      track.style.setProperty('--zero',track.dataset.zero+'%');
      const bar=track.firstElementChild;
      bar.style.setProperty('--start',bar.dataset.start+'%');
      bar.style.setProperty('--length',bar.dataset.length+'%');
    }
    if(group.results.length<2){
      comparisonArea.innerHTML='<p>Complete a second full mock in this exam and year to compare the two results.</p>';
      return;
    }
    const newest=[...group.results].reverse();
    const options=defaultIndex=>newest.map((result,index)=>`<option value="${index}" ${index===defaultIndex?'selected':''}>${escape(dateStamp.format(result.at)+' · '+result.title+' · '+result.marks+'/'+result.maxMarks)}</option>`).join('');
    comparisonArea.innerHTML=`<h3>Compare two mocks</h3><div class="filters mock-compare-controls">
      <label>Baseline mock<select id="mock-progress-baseline">${options(1)}</select></label>
      <label>Comparison mock<select id="mock-progress-compare-with">${options(0)}</select></label>
      </div><div class="table-scroll" id="mock-progress-deltas" aria-live="polite"></div>
      <p class="mock-comparison-note">Accuracy uses answered questions. A dash means the mock had no answers. Accuracy changes are shown in percentage points (pp).</p>`;
    const baseline=comparisonArea.querySelector('#mock-progress-baseline');
    const compareWith=comparisonArea.querySelector('#mock-progress-compare-with');
    const deltas=comparisonArea.querySelector('#mock-progress-deltas');
    function showComparison(){
      for(const option of baseline.options)option.disabled=option.value===compareWith.value;
      for(const option of compareWith.options)option.disabled=option.value===baseline.value;
      const rows=compareMocks(newest[Number(baseline.value)],newest[Number(compareWith.value)]);
      deltas.innerHTML=`<table aria-label="Mock comparison"><thead><tr><th>Metric</th><th>Baseline</th><th>Comparison</th><th>Change</th></tr></thead>
        <tbody>${rows.map(({label,key,before,after,change,unit})=>`<tr><th scope="row">${label}</th>
          <td>${before===null?'—':number.format(before)+unit}</td><td>${after===null?'—':number.format(after)+unit}</td>
          <td>${change===null?'—':signed.format(change)+(key==='accuracy'?' pp':'')}</td></tr>`).join('')}</tbody></table>`;
    }
    baseline.onchange=showComparison;
    compareWith.onchange=showComparison;
    showComparison();
  }
  select.onchange=showGroup;
  showGroup();
}
