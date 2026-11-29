const keys = (questions) => {
  const lessons = new Map();
  for (const question of questions.filter((item) => !item.demo)) {
    const value = {exam:question.exams[0],subject:question.subject,chapter:question.chapter};
    lessons.set([value.exam,value.subject,value.chapter].join('|'),value);
  }
  return [...lessons.values()];
};

const make = (item,prompt,result,distractors,unit,en,hi) =>
  item(prompt,result,[result+1,result+2,result+3],unit,en,hi);

function mathematics(chapter,item) {
  const templates=[
    (i) => {
      const a=2+i,b=3+i%11,x=2+i%9,answer=a*x+b;
      return make(item,'In a '+chapter+' model, f(x) = '+a+'x + '+b+'. Find f('+x+').',answer,[a+b,x+b,answer+a],'',
        ['Substitute the given input into the stated relation.','f('+x+') = '+a+' × '+x+' + '+b+' = '+answer+'.'],
        ['Given input ko stated relation mein substitute karo.','f('+x+') = '+a+' × '+x+' + '+b+' = '+answer+'.']);
    },
    (i) => {
      const first=2+i,difference=2+i%8,n=4+i%9,answer=first+(n-1)*difference;
      return make(item,'A '+chapter+' sequence starts at '+first+' and increases by '+difference+'. Find term '+n+'.',answer,[first+n*difference,answer-difference,answer+difference],'',
        ['For an arithmetic pattern, aₙ = a + (n−1)d.','a'+n+' = '+first+' + ('+n+'−1) × '+difference+' = '+answer+'.'],
        ['Arithmetic pattern ke liye aₙ = a + (n−1)d hai.','a'+n+' = '+first+' + ('+n+'−1) × '+difference+' = '+answer+'.']);
    },
    (i) => {
      const x1=1+i,y1=2+i%11,x2=x1+3+i%5,y2=y1+4+i%7,answer=(x2-x1)**2+(y2-y1)**2;
      return make(item,'For a '+chapter+' exercise, find the squared distance between ('+x1+', '+y1+') and ('+x2+', '+y2+').',answer,[Math.sqrt(answer),answer+1,answer-1],'',
        ['Squared Cartesian distance is (x₂−x₁)² + (y₂−y₁)².','Substitution gives ('+x2+'−'+x1+')² + ('+y2+'−'+y1+')² = '+answer+'.'],
        ['Squared Cartesian distance (x₂−x₁)² + (y₂−y₁)² hai.','Values se ('+x2+'−'+x1+')² + ('+y2+'−'+y1+')² = '+answer+'.']);
    },
    (i) => {
      const power=2+i%6,coefficient=3+i,at=1+i%7,answer=coefficient*power*at**(power-1);
      return make(item,'For a '+chapter+' function f(x) = '+coefficient+'x^'+power+', find f′('+at+').',answer,[coefficient*at**power,power*at**power,answer+coefficient],'',
        ['Apply the power rule d(axⁿ)/dx = anxⁿ⁻¹.','f′('+at+') = '+coefficient+' × '+power+' × '+at+'^'+(power-1)+' = '+answer+'.'],
        ['Power rule d(axⁿ)/dx = anxⁿ⁻¹ lagao.','f′('+at+') = '+coefficient+' × '+power+' × '+at+'^'+(power-1)+' = '+answer+'.']);
    },
  ];
  if (/integral|derivative|differentiation|limits|differential/i.test(chapter)) return [templates[3]];
  if (/circle|line|conic|three-dimensional|vector/i.test(chapter)) return [templates[2]];
  if (/sequence|series|statistics/i.test(chapter)) return [templates[1]];
  return [templates[0]];
}

function physics(chapter,item) {
  const templates=[
    (i) => {
      const mass=2+i%11,acceleration=2+i,answer=mass*acceleration;
      return make(item,'In a '+chapter+' model, a '+mass+' kg body accelerates at '+acceleration+' m/s². Find the net force.',answer,[mass+acceleration,answer/2,answer*2],' N',
        ['Newton’s second law gives net force F = ma.','F = '+mass+' × '+acceleration+' = '+answer+' N.'],
        ['Newton second law se net force F = ma hai.','F = '+mass+' × '+acceleration+' = '+answer+' N.']);
    },
    (i) => {
      const frequency=2+i,wavelength=1+(i%13)/10,answer=frequency*wavelength;
      return make(item,'A wave in this '+chapter+' exercise has frequency '+frequency+' Hz and wavelength '+wavelength+' m. Find its speed.',answer,[frequency/wavelength,wavelength/frequency,answer*2],' m/s',
        ['Wave speed is frequency multiplied by wavelength.','v = fλ = '+frequency+' × '+wavelength+' = '+answer+' m/s.'],
        ['Wave speed frequency multiplied by wavelength hoti hai.','v = fλ = '+frequency+' × '+wavelength+' = '+answer+' m/s.']);
    },
    (i) => {
      const current=1+(i%19)/4,resistance=3+i,answer=current*resistance;
      return make(item,'A '+resistance+' Ω element in a '+chapter+' circuit carries '+current+' A. Find the potential difference.',answer,[answer/2,answer*2,resistance/current],' V',
        ['Use the circuit relation V = IR.','V = '+current+' × '+resistance+' = '+answer+' V.'],
        ['Circuit relation V = IR lagao.','V = '+current+' × '+resistance+' = '+answer+' V.']);
    },
    (i) => {
      const mass=1+i%8,specific=2+i%7,change=3+i,answer=mass*specific*change;
      return make(item,'In a '+chapter+' calculation, '+mass+' kg with specific heat '+specific+' J/(kg·K) warms by '+change+' K. Find the heat supplied.',answer,[specific*change,mass*change,answer*2],' J',
        ['For sensible heating, Q = mcΔT.','Q = '+mass+' × '+specific+' × '+change+' = '+answer+' J.'],
        ['Sensible heating ke liye Q = mcΔT hai.','Q = '+mass+' × '+specific+' × '+change+' = '+answer+' J.']);
    },
  ];
  if (/electric|current|capacit|magnet|induction|alternating|semiconductor/i.test(chapter)) return [templates[2]];
  if (/optic|wave|oscillation|electromagnetic/i.test(chapter)) return [templates[1]];
  if (/thermal|thermodynamics|kinetic/i.test(chapter)) return [templates[3]];
  return [templates[0]];
}

function chemistry(chapter,item) {
  const templates=[
    (i) => {
      const moles=(2+i)/20,volume=1+(i%9)/5,answer=moles/volume;
      return make(item,'In a '+chapter+' calculation, '+moles+' mol is present in '+volume+' L. Find molarity to six decimal places.',answer,[moles*volume,volume/moles,answer*2],' mol/L',
        ['Molarity is moles of solute divided by litres of solution.','M = '+moles+'/'+volume+' = '+answer.toFixed(6)+' mol/L.'],
        ['Molarity solute ke moles divided by solution ke litres hai.','M = '+moles+'/'+volume+' = '+answer.toFixed(6)+' mol/L.']);
    },
    (i) => {
      const atoms=2+i%8,atomicMass=10+i,answer=atoms*atomicMass;
      return make(item,'A model formula unit in '+chapter+' contains '+atoms+' atoms of an element with relative atomic mass '+atomicMass+'. Find its mass contribution.',answer,[atoms+atomicMass,answer/2,answer+atomicMass],' u',
        ['Mass contribution equals atom count multiplied by relative atomic mass.','Contribution = '+atoms+' × '+atomicMass+' = '+answer+' u.'],
        ['Mass contribution atom count multiplied by relative atomic mass hai.','Contribution = '+atoms+' × '+atomicMass+' = '+answer+' u.']);
    },
    (i) => {
      const reactant=2+i,ratio=1+i%5,answer=reactant*ratio;
      return make(item,'A balanced '+chapter+' model produces '+ratio+' mol product per mole reactant. Find product from '+reactant+' mol reactant.',answer,[reactant+ratio,answer/ratio,answer+ratio],' mol',
        ['Use the stoichiometric mole ratio from the balanced relation.','Product = '+reactant+' × '+ratio+' = '+answer+' mol.'],
        ['Balanced relation ka stoichiometric mole ratio lagao.','Product = '+reactant+' × '+ratio+' = '+answer+' mol.']);
    },
    (i) => {
      const initial=20+i,percent=10+i%31,answer=initial*(100-percent)/100;
      return make(item,'A '+chapter+' quantity starts at '+initial+' units and decreases by '+percent+'%. Find the final amount.',answer,[initial*percent/100,initial+percent,answer+percent],'',
        ['A decrease of p percent leaves the fraction (100−p)/100.','Final = '+initial+' × '+(100-percent)+'/100 = '+answer+'.'],
        ['p percent decrease ke baad fraction (100−p)/100 bachta hai.','Final = '+initial+' × '+(100-percent)+'/100 = '+answer+'.']);
    },
  ];
  if (/kinetic|equilibrium|thermodynamics|electrochemistry|solution|state|solid|surface|basic concepts|mole/i.test(chapter)) {
    return [templates[0],templates[3]];
  }
  if (/organic|alcohol|aldehyde|halo|hydrocarbon|amine|biomolecule|polymer/i.test(chapter)) {
    return [templates[1],templates[2]];
  }
  return [templates[1]];
}

function biology(chapter,item) {
  return [
    (i) => {
      const total=50+i,observed=5+i%21,answer=100*observed/total;
      return make(item,'In a '+chapter+' study, '+observed+' of '+total+' specimens show a feature. Find the percentage to six decimal places.',answer,[observed/total,total/observed,100-answer],'%',
        ['Percentage is observed count divided by total count, multiplied by 100.','Percentage = 100 × '+observed+'/'+total+' = '+answer.toFixed(6)+'%.'],
        ['Percentage observed count divided by total count, multiplied by 100 hai.','Percentage = 100 × '+observed+'/'+total+' = '+answer.toFixed(6)+'%.']);
    },
    (i) => {
      const rate=2+i%13,time=3+i,answer=rate*time;
      return make(item,'A '+chapter+' process occurs at '+rate+' units per minute for '+time+' minutes. Find the total change.',answer,[rate+time,answer/2,answer+rate],' units',
        ['For a constant rate, total change equals rate multiplied by time.','Change = '+rate+' × '+time+' = '+answer+' units.'],
        ['Constant rate par total change rate multiplied by time hai.','Change = '+rate+' × '+time+' = '+answer+' units.']);
    },
    (i) => {
      const start=10+i,cycles=1+i%6,answer=start*2**cycles;
      return make(item,'A population of '+start+' cells in '+chapter+' doubles for '+cycles+' cycles. Find the final count.',answer,[start*cycles,start*2*cycles,answer/2],'',
        ['Each complete doubling cycle multiplies the population by two.','Final count = '+start+' × 2^'+cycles+' = '+answer+'.'],
        ['Har complete doubling cycle population ko two se multiply karta hai.','Final count = '+start+' × 2^'+cycles+' = '+answer+'.']);
    },
    (i) => {
      const input=100+5*i,efficiency=10+i%21,answer=input*efficiency/100;
      return make(item,'In a '+chapter+' model, '+efficiency+'% of '+input+' input units are transferred. Find the transferred amount.',answer,[input-efficiency,input*(100-efficiency)/100,answer+efficiency],'',
        ['Transferred amount equals input multiplied by transfer percentage.','Amount = '+input+' × '+efficiency+'/100 = '+answer+'.'],
        ['Transferred amount input multiplied by transfer percentage hai.','Amount = '+input+' × '+efficiency+'/100 = '+answer+'.']);
    },
  ];
}

export function completeDefinitions(questions,existing,item,syllabus=[]) {
  const present=new Set(existing.map((value)=>[value.exam,value.subject,value.chapter].join('|')));
  const lessons=new Map([...syllabus,...keys(questions)].map(value=>[[value.exam,value.subject,value.chapter].join('|'),value]));
  return [...lessons.values()].filter((value)=>!present.has([value.exam,value.subject,value.chapter].join('|'))).map((value)=>({
    universal:true,
    subject:value.subject,
    chapter:value.chapter,
    exams:[value.exam],
    templates:value.subject==='Mathematics'?mathematics(value.chapter,item):
      value.subject==='Physics'?physics(value.chapter,item):
      value.subject==='Chemistry'?chemistry(value.chapter,item):biology(value.chapter,item),
  }));
}
