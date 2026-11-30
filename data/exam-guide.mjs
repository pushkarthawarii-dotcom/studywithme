import { examPattern, examYears } from '../public/exam.js';

const official=[
  {
    exam:'JEE Main',slug:'jee-main',name:'JEE Main Paper 1',
    meaning:'Paper 1 is the B.E. and B.Tech. paper for JEE Main. It tests Physics, Chemistry and Mathematics.',
    questions:[
      ['Does JEE Main Paper 1 have negative marking?','Yes. In the years shown, a correct answer gives +4, an incorrect answer gives −1 and a blank answer gives 0. Negative marking applies to both multiple-choice and numerical questions.'],
      ['How are JEE Main numerical answers entered?','Section B uses numerical answers. The 2027 bulletin specifies rounding to the nearest integer.'],
      ['How did the JEE Main pattern change after 2024?','In 2024, each subject offered 10 numerical questions and candidates chose up to 5. For 2025, NTA changed Section B to 5 numerical questions per subject. The same counts appear in the 2026 and 2027 Paper 1 bulletins.'],
    ],
    sources:{
      2024:[['NTA 2024 application notice and paper pattern','https://www.nta.ac.in/Download/Notice/Notice_20231102101225.pdf']],
      2025:[['NTA 2025 information bulletin','https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2024/10/2024102824.pdf']],
      2026:[['NTA 2026 information bulletin','https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2025/11/202511021649722475.pdf']],
      2027:[['NTA 2027 information bulletin','https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf']],
    },
  },
  {
    exam:'NEET',slug:'neet',name:'NEET UG',
    meaning:'NEET UG tests Physics, Chemistry and Biology, which includes Botany and Zoology.',
    questions:[
      ['How many Biology questions are in NEET UG 2026?','NEET UG 2026 has 90 Biology questions worth 360 marks. Physics and Chemistry have 45 questions and 180 marks each.'],
      ['Does NEET UG have negative marking?','Yes. In the years shown, a correct answer gives +4, an incorrect answer gives −1 and a blank answer gives 0.'],
      ['How did the NEET UG pattern change after 2024?','In 2024, the paper displayed 200 questions and candidates could answer 180 in 200 minutes. Separate Botany, Zoology, Physics and Chemistry sections each offered a choice of 10 out of 15 questions in Section B. From 2025, the paper has 180 questions without optional sections and a standard duration of 180 minutes.'],
    ],
    sources:{
      2024:[
        ['NTA 2024 application notice and exam duration','https://www.nta.ac.in/Download/Notice/Notice_20240211105313.pdf'],
        ['NTA notice explaining the format change from 2025','https://www.nta.ac.in/Download/Notice/Notice_20250125132355.pdf'],
      ],
      2025:[['NTA 2025 information bulletin','https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2025/02/2025020754.pdf']],
      2026:[['NTA 2026 information bulletin','https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf']],
    },
  },
];

function officialPatterns(guide){
  const years=examYears.map(year=>({year,mock:true,...examPattern(guide.exam,year)}));
  if(guide.exam==='JEE Main'){
    years.unshift({
      year:2027,mock:false,minutes:180,maxMarks:300,attempts:75,
      sections:['Physics','Chemistry','Mathematics'].map(subject=>({subject,count:25,limit:25})),
    });
  }
  return years.map(pattern=>({
    ...pattern,shown:pattern.sections.reduce((sum,section)=>sum+section.count,0),
    sources:guide.sources[pattern.year],
  }));
}

export const examGuides=official.map(guide=>({...guide,patterns:officialPatterns(guide)}));
