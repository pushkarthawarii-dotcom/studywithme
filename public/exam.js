const standardMinutes = 180;
const jeeSubjects = ['Physics','Chemistry','Mathematics'];
const neetSubjects = ['Physics','Chemistry','Biology'];

export const examYears = [2026,2025,2024];

export function examPattern(exam,year){
  if(!examYears.includes(year)||!['JEE Main','NEET'].includes(exam))return null;
  const optional=year===2024;
  if(exam==='JEE Main'){
    return {
      minutes:standardMinutes,maxMarks:300,attempts:75,
      sections:jeeSubjects.flatMap(subject=>[
        {name:subject+' A',subject,count:20,limit:20},
        {name:subject+' B',subject,integer:true,count:optional?10:5,limit:5},
      ]),
    };
  }
  if(optional){
    const sections=[];
    for(const [subject,name,block] of [['Physics','Physics',0],['Chemistry','Chemistry',0],['Biology','Biology I',0],['Biology','Biology II',1]]){
      sections.push(
        {name:name+' A',subject,start:block*50,count:35,limit:35},
        {name:name+' B',subject,start:block*50+35,count:15,limit:10},
      );
    }
    return {minutes:200,maxMarks:720,attempts:180,sections};
  }
  return {
    minutes:standardMinutes,maxMarks:720,attempts:180,
    sections:neetSubjects.map(subject=>({name:subject,subject,count:subject==='Biology'?90:45,limit:subject==='Biology'?90:45})),
  };
}

function ordered(questions){
  return [...questions].sort((a,b)=>(a.paperNumber||Infinity)-(b.paperNumber||Infinity));
}

function sectionItems(questions,rule){
  return questions.filter(q=>q.subject===rule.subject&&(q.responseType==='integer')===Boolean(rule.integer));
}

function exactPaper(questions,pattern){
  if(questions.length!==pattern.sections.reduce((sum,section)=>sum+section.count,0))return null;
  if(pattern.sections.some(rule=>rule.start!==undefined)){
    for(const [subject,count] of [['Physics',50],['Chemistry',50],['Biology',100]]){
      const rows=sectionItems(questions,{subject});
      if(rows.length!==count||!rows.every(q=>Number.isInteger(q.paperNumber)))return null;
      const numbers=ordered(rows).map(q=>q.paperNumber);
      if(!numbers.every((number,i)=>number===numbers[0]+i))return null;
    }
  }else if(!pattern.sections.every(rule=>sectionItems(questions,rule).length===rule.count))return null;
  return pattern.sections.map(rule=>({
    ...rule, questions:ordered(sectionItems(questions,rule)).slice(rule.start||0,(rule.start||0)+rule.count),
  }));
}

export function examPapers(questions,exam,year){
  const pattern=examPattern(exam,year);
  if(!pattern)return [];
  const available=questions.filter(q=>!q.demo&&!q.original&&q.exams.includes(exam)&&q.year===year);
  const groups=new Map();
  for(const q of available){
    const key=q.sourceUrl||q.shift;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(q);
  }
  return [...groups.values()].flatMap(group=>{
    const sections=exactPaper(group,pattern);
    return sections?[{title:group[0].shift,sections}]:[];
  }).sort((a,b)=>a.title.localeCompare(b.title));
}

export function mixedExam(questions,exam,year){
  const pattern=examPattern(exam,year);
  if(!pattern||pattern.sections.some(rule=>rule.start!==undefined))return null;
  const candidates=questions.filter(q=>!q.demo&&!q.original&&q.exams.includes(exam)&&
    (q.year===year||q.year===2026||q.year===2025));
  const used=new Set();
  const sections=pattern.sections.map(rule=>{
    const rows=sectionItems(candidates,rule).filter(q=>!used.has(q.id));
    // Draw from the selected year before supplementing a section from another recent year.
    const preferred=rows.filter(q=>q.year===year);
    const extra=rows.filter(q=>q.year!==year);
    for(const list of [preferred,extra]){
      for(let i=list.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [list[i],list[j]]=[list[j],list[i]];
      }
    }
    const picked=[...preferred,...extra].slice(0,rule.count);
    picked.forEach(q=>used.add(q.id));
    return {...rule,questions:picked};
  });
  return sections.every(section=>section.questions.length===section.count)?{title:'Mixed PYQ mock',sections}:null;
}

export const examMarks = (correct,incorrect)=>4*correct-incorrect;
