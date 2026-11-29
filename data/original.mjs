import { physicsDefinitions } from './original-physics.mjs';
import { completeDefinitions } from './original-complete.mjs';
import { syllabusLessons } from './syllabus.mjs';
const bankSize = 500;
const round = (value) => Number(value.toFixed(6));
function item(prompt, result, alternatives, unit, en, hi) {
  return { prompt, result: round(result) + unit, distractors: alternatives.map(value => round(value) + unit), steps: { en, hi } };
}

const sequences = [
  (i) => {
    const a = 3 + i % 17, d = 2 + Math.floor(i / 17), n = 8 + i % 11;
    const x = a + (n - 1) * d;
    return item(`An arithmetic progression starts at ${a} with common difference ${d}. Find its ${n}th term.`, x, [x+d, x-d, x+2*d], '',
      ['Use aₙ = a + (n − 1)d.', `Substitute ${a} + (${n} − 1) × ${d} = ${x}.`],
      ['aₙ = a + (n − 1)d ka formula lagao.', `Values rakho: ${a} + (${n} − 1) × ${d} = ${x}.`]);
  },
  (i) => {
    const a = 3 + i, d = 3 + i % 9, n = 6 + i % 8;
    const last = a + (n - 1) * d, x = n * (a + last) / 2;
    return item(`Find the sum of ${n} terms of the arithmetic progression starting ${a}, ${a+d}, ${a+2*d}, …`, x, [x+n, x-n, x+2*n], '',
      [`The ${n}th term is ${a} + (${n} − 1) × ${d} = ${last}.`, `Multiply the average of the first and last terms by ${n}: ${n} × (${a} + ${last})/2 = ${x}.`],
      [`${n}th term ${a} + (${n} − 1) × ${d} = ${last} hai.`, `First aur last term ka average ${n} se multiply karo: ${n} × (${a} + ${last})/2 = ${x}.`]);
  },
  (i) => {
    const a = 2 + i, r = 2 + i % 4, n = 3 + i % 5, x = a * r ** (n-1);
    return item(`A geometric progression has first term ${a} and common ratio ${r}. What is term ${n}?`, x, [x*r, x/r, x+a], '',
      ['Each step in the progression multiplies the term by r, so aₙ = arⁿ⁻¹.', `There are ${n-1} steps from the first term: ${a} × ${r}^${n-1} = ${x}.`],
      ['Har step term ko r se multiply karta hai, isliye aₙ = arⁿ⁻¹.', `First term ke baad ${n-1} steps hain: ${a} × ${r}^${n-1} = ${x}.`]);
  },
  (i) => {
    const a = 2 * (i+1), r = 2 + i % 3, n = 4 + i % 5, x = a * (r ** n-1)/(r-1);
    return item(`Find the sum of the first ${n} terms of the geometric sequence ${a}, ${a*r}, ${a*r*r}, …`, x, [x+a, x-a, x+a*r], '',
      [`The common ratio is ${a*r}/${a} = ${r}. Use Sₙ = a(rⁿ − 1)/(r − 1).`, `Sₙ = ${a} × (${r}^${n} − 1)/(${r} − 1) = ${x}.`],
      [`Common ratio ${a*r}/${a} = ${r} hai. Sₙ = a(rⁿ − 1)/(r − 1) lagao.`, `Sₙ = ${a} × (${r}^${n} − 1)/(${r} − 1) = ${x}.`]);
  },
  (i) => {
    const a = 5 + i, d = 2 + i % 11, m = 4 + i % 6, n = m + 3 + i % 5;
    const am = a + (m-1)*d, an = a + (n-1)*d;
    return item(`In an arithmetic progression, term ${m} is ${am} and term ${n} is ${an}. Find the first term.`, a, [a+d, a+d+1, a+2*d], '',
      [`Subtract the terms and divide by the number of steps: d = (${an} − ${am})/(${n} − ${m}) = ${d}.`, `Go back ${m-1} steps from term ${m}: a = ${am} − ${m-1} × ${d} = ${a}.`],
      [`Terms ka difference steps ki count se divide karo: d = (${an} − ${am})/(${n} − ${m}) = ${d}.`, `Term ${m} se ${m-1} steps peechhe jao: a = ${am} − ${m-1} × ${d} = ${a}.`]);
  },
];

const quadratics = [
  (i) => {
    const a = 2 + i, b = a + 3 + i % 8, sum = a + b, product = a*b;
    return item(`The roots of x² − ${sum}x + ${product} = 0 are real. Find their positive difference.`, b-a, [b-a+1, b-a-1, b-a+2], '',
      [`The sum is ${sum} and the product is ${product} by Viète's relations.`, `The squared difference is ${sum}² − 4 × ${product} = ${(b-a)**2}. The positive root is ${b-a}.`],
      [`Viète relations se sum ${sum} aur product ${product} hai.`, `Difference ka square ${sum}² − 4 × ${product} = ${(b-a)**2} hai. Positive root ${b-a} hai.`]);
  },
  (i) => {
    const h = 2 + i, b = 5 + i % 7, k = h*h-b;
    return item(`For what value of k does x² − ${2*h}x + (k + ${b}) = 0 have a repeated real root?`, k, [k+1, k-1, k+b], '',
      ['A repeated real root requires the discriminant b² − 4ac to vanish.', `Set (${2*h})² − 4(k + ${b}) = 0 and solve: k = ${h}² − ${b} = ${k}.`],
      ['Repeated real root ke liye discriminant b² − 4ac zero chahiye.', `(${2*h})² − 4(k + ${b}) = 0 rakho: k = ${h}² − ${b} = ${k}.`]);
  },
  (i) => {
    const h=3 + i, k=2 + i % 21, x=k-h*h;
    return item(`Find the minimum value of f(x) = x² − ${2*h}x + ${k} for real x.`, x, [x+1, x-1, x+h], '',
      [`Complete the square: f(x) = (x − ${h})² + (${k} − ${h}²).`, `The squared term is minimum at x = ${h}, where it is zero. The minimum is ${x}.`],
      [`Square complete karo: f(x) = (x − ${h})² + (${k} − ${h}²).`, `x = ${h} par squared term zero hai, jo minimum hai. Minimum value ${x} hai.`]);
  },
  (i) => {
    const a=2 + i, b=3 + i % 9, h=4 + i % 6, x=(a+h)*(b+h);
    return item(`The roots of x² − ${a+b}x + ${a*b} = 0 are α and β. Find (α + ${h})(β + ${h}).`, x, [x+h, x-h, x+h*h], '',
      [`Use Viète's relations: α + β = ${a+b} and αβ = ${a*b}.`, `Expand the product: αβ + ${h}(α + β) + ${h}² = ${a*b} + ${h} × ${a+b} + ${h}² = ${x}.`],
      [`Viète relations lagao: α + β = ${a+b} aur αβ = ${a*b}.`, `Product expand karo: αβ + ${h}(α + β) + ${h}² = ${a*b} + ${h} × ${a+b} + ${h}² = ${x}.`]);
  },
];

const measurements = [
  (i) => {
    const pitch=(500+i)/1000, divisions=50+10*(i%6), x=pitch/divisions;
    return item(`A screw gauge advances ${pitch} mm in one revolution. Its circular scale has ${divisions} divisions. Find the least count to six decimal places.`,
      x, [x*2,x/2,x*5], ' mm',
      [`One revolution spans ${divisions} equal divisions.`, `Divide pitch by the number of divisions: ${pitch}/${divisions} ≈ ${round(x)} mm.`],
      [`Ek revolution mein ${divisions} equal divisions cover hoti hain.`, `Pitch ko divisions se divide karo: ${pitch}/${divisions} ≈ ${round(x)} mm.`]);
  },
  (i) => {
    const base=(200+i)/10, tail=(11+i%7)/100, x=Number((base+tail).toFixed(1));
    return item(`Add ${base.toFixed(1)} g and ${tail.toFixed(2)} g using the rule for decimal places in measured sums.`, x, [x+.1,x-.1,x+.2], ' g',
      [`Before rounding the sum is ${round(base+tail)} g.`, `The least precise reading has one decimal place, so round the sum to ${x.toFixed(1)} g.`],
      [`Rounding se pehle sum ${round(base+tail)} g hai.`, `Sabse kam precision wali reading mein ek decimal place hai. Sum ko ${x.toFixed(1)} g tak round karo.`]);
  },
  (i) => {
    const main=15+i, line=2+i%7, error=1+i%4, x=main+.1*(line-error);
    return item(`A Vernier caliper reads ${main} mm on the main scale with coincidence at division ${line}. The least count is 0.10 mm and its positive zero error is ${(error/10).toFixed(2)} mm. Find the corrected reading.`, x, [x+.1,x+.2,x-.1], ' mm',
      [`The uncorrected reading is ${main} + ${line} × 0.10 = ${round(main+line*.1)} mm.`, `Subtract the positive zero error: corrected reading = ${round(x)} mm.`],
      [`Uncorrected reading ${main} + ${line} × 0.10 = ${round(main+line*.1)} mm hai.`, `Positive zero error subtract karo: corrected reading ${round(x)} mm hai.`]);
  },
  (i) => {
    const l=20+i, w=11+i%19, el=1+i%5, ew=2+i%7, x=el+ew;
    return item(`A rectangle measures ${l} cm by ${w} cm. The length and width have maximum percentage errors ${el}% and ${ew}%. By first-order error propagation, what is the maximum percentage error in area?`, x, [x+2,x+1,x-1], '%',
      ['Area is the product of the length and width, A = LW.', `For a product, maximum fractional errors add to first order: ${el}% + ${ew}% = ${x}%.`],
      ['Area length aur width ka product hai, A = LW.', `Product mein first-order maximum fractional errors add hote hain: ${el}% + ${ew}% = ${x}%.`]);
  },
];

const gravitation = [
  (i) => {
    const g=8+(i%7), k=2+i, x=g/k**2;
    return item(`Surface gravity is ${g} m/s² on a planet of radius R. Find gravity at distance ${k}R from its centre, to six decimal places.`, x, [x/2,x/4,x*2], ' m/s²',
      ['Outside the planet use g(r) = GM/r². At the surface g(R) = GM/R².', `Divide the two to obtain g(${k}R) = ${g}/${k}² ≈ ${round(x)} m/s².`],
      ['Planet ke bahar g(r) = GM/r². Surface par g(R) = GM/R².', `Dono ko divide karo: g(${k}R) = ${g}/${k}² ≈ ${round(x)} m/s².`]);
  },
  (i) => {
    const g=7+(i%9), fraction=(i+1)/300, x=g*(1-fraction);
    return item(`In a uniform-density planet, surface gravity is ${g} m/s². What is gravity at depth ${i+1}R/300, to six decimal places?`, x, [x/2,x*2,x+1], ' m/s²',
      ['Inside a uniform sphere, enclosed mass is proportional to r³, so GM(r)/r² is proportional to r.', `At depth d, g = g₀(1 − d/R) = ${g} × (1 − ${i+1}/300) ≈ ${round(x)} m/s².`],
      ['Uniform sphere ke andar enclosed mass r³ ke proportional hai, toh GM(r)/r², r ke proportional hai.', `Depth d par g = g₀(1 − d/R) = ${g} × (1 − ${i+1}/300) ≈ ${round(x)} m/s².`]);
  },
  (i) => {
    const t=1+i, k=2+i%4, x=t*k**3;
    return item(`A satellite takes ${t} hours in a circular orbit about a planet. Its orbital radius is changed by a factor of ${k*k}. Find the new period.`, x, [t*k,t*k*k,x+t], ' h',
      ['Kepler’s third law for the same central mass gives T² ∝ r³, so T ∝ r³ᐟ².', `A radius factor of ${k*k} gives a period factor of ${k}³ = ${k**3}. Multiply by ${t} h to get ${x} h.`],
      ['Same central mass ke liye Kepler third law T² ∝ r³ deta hai, toh T ∝ r³ᐟ².', `Radius factor ${k*k} se period factor ${k}³ = ${k**3}. Isko ${t} h se multiply karo: ${x} h.`]);
  },
  (i) => {
    const v=4+i, mass=2+i%9, x=.5*mass*v*v;
    return item(`A satellite of mass ${mass} kg has circular-orbit speed ${v} m/s. What is the magnitude of its total mechanical energy?`, x, [2*x,x/2,x+v], ' J',
      ['For a circular gravity-bound orbit, kinetic energy K = mv²/2 and potential energy U = −mv².', `Total energy E = −mv²/2, so |E| = ${mass} × ${v}²/2 = ${x} J.`],
      ['Circular gravity-bound orbit mein kinetic energy K = mv²/2 aur potential energy U = −mv².', `Total E = −mv²/2, toh |E| = ${mass} × ${v}²/2 = ${x} J.`]);
  },
];

const waveOptics = [
  (i) => {
    const wavelength=420+i, d=.2+.1*(i%7), screen=1+i%5, x=wavelength*screen/(1000*d);
    return item(`In Young’s experiment, wavelength is ${wavelength} nm, slit separation ${round(d)} mm, and screen distance ${screen} m. Find fringe width in mm to six decimal places.`, x, [x*2,x/2,x*4], ' mm',
      ['Use the small-angle relation β = λD/d. Convert wavelength and slit spacing to metres first.', `Converting the result to millimetres gives β = ${wavelength} × ${screen}/(1000 × ${round(d)}) ≈ ${round(x)} mm.`],
      ['Small-angle formula β = λD/d lagao. Wavelength aur slit spacing ko metres mein convert karo.', `Result ko millimetres mein likho: β = ${wavelength} × ${screen}/(1000 × ${round(d)}) ≈ ${round(x)} mm.`]);
  },
  (i) => {
    const fringe=(500+i)/1000, n=1.2+.1*(i%6), x=fringe/n;
    return item(`Fringe spacing in air is ${fringe} mm. The entire Young’s apparatus is immersed in a transparent medium of index ${round(n)}. Find the new spacing to six decimal places.`, x, [x*2,x*.5,fringe*n], ' mm',
      ['At fixed frequency, wavelength and hence fringe spacing are divided by the refractive index.', `The new spacing is ${fringe}/${round(n)} ≈ ${round(x)} mm.`],
      ['Frequency fixed hai, toh wavelength aur fringe spacing refractive index se divide hoti hain.', `Nayi spacing ${fringe}/${round(n)} ≈ ${round(x)} mm hai.`]);
  },
  (i) => {
    const x=.15+i/100, m=1+i%4, pos=round(x*m);
    return item(`The ${m}th bright fringe is ${pos} mm from the central maximum. Find the distance from the centre to the third dark fringe on the same side.`, 2.5*x, [2*x,3*x,3.5*x], ' mm',
      [`Bright fringe m is at mβ, so β = ${pos}/${m} = ${round(x)} mm.`, `Dark fringes lie at 0.5β, 1.5β, 2.5β, … . The third is at ${round(2.5*x)} mm.`],
      [`Bright fringe m ki position mβ hoti hai, toh β = ${pos}/${m} = ${round(x)} mm.`, `Dark fringes 0.5β, 1.5β, 2.5β, … par hain. Third ki distance ${round(2.5*x)} mm hai.`]);
  },
  (i) => {
    const w=450+i, screen=2+i%4, slit=.2+.1*(i%5), x=w*screen/(1000*slit);
    return item(`A slit of width ${round(slit)} mm is illuminated by ${w} nm light. A screen is ${screen} m away. Find the central diffraction maximum width in mm to six decimal places.`, 2*x, [x,3*x,4*x], ' mm',
      ['The first minima on the two sides are at y = ±λD/a in the small-angle limit.', `The central width is their separation, 2λD/a = 2 × ${w} × ${screen}/(1000 × ${round(slit)}) ≈ ${round(2*x)} mm.`],
      ['Small-angle limit mein first minima y = ±λD/a par hote hain.', `Unke beech width 2λD/a = 2 × ${w} × ${screen}/(1000 × ${round(slit)}) ≈ ${round(2*x)} mm hai.`]);
  },
];

const solutions = [
  (i) => {
    const n=(i+2)/20, volume=(2+i%9)/10, x=n/volume;
    return item(`A solution contains ${n} mol of a solute in a final volume of ${volume} L. Find its molarity to six decimal places.`, x, [2*x,x/2,3*x], ' mol/L',
      ['Molarity counts moles of solute per litre of final solution.', `M = n/V = ${n}/${volume} ≈ ${round(x)} mol/L.`],
      ['Molarity final solution ke har litre mein solute ke moles batati hai.', `M = n/V = ${n}/${volume} ≈ ${round(x)} mol/L.`]);
  },
  (i) => {
    const mass=1+i, solvent=(20+i%15)/20, x=mass/(60*solvent);
    return item(`Dissolve ${mass} g of urea (molar mass 60 g/mol) in ${solvent} kg of water. Find molality to six decimal places.`, x, [2*x,x/2,3*x], ' mol/kg',
      [`Convert solute mass to moles: n = ${mass}/60 mol.`, `Molality is moles per kg of solvent, so m = (${mass}/60)/${solvent} ≈ ${round(x)} mol/kg.`],
      [`Solute mass ko moles mein badlo: n = ${mass}/60 mol.`, `Molality solvent ke per kg moles hai, toh m = (${mass}/60)/${solvent} ≈ ${round(x)} mol/kg.`]);
  },
  (i) => {
    const a=2+i, b=3+i%11, x=a/(a+b);
    return item(`An ideal liquid mixture contains ${a} mol A and ${b} mol B. Find the mole fraction of A to six decimal places.`, x, [(x+.1)%1, (x+.25)%1, (x+.5)%1], '',
      [`The total amount is nₐ + nᵦ = ${a+b} mol.`, `Divide moles of A by total moles: Xₐ = ${a}/${a+b} ≈ ${round(x)}.`],
      [`Total amount nₐ + nᵦ = ${a+b} mol hai.`, `A ke moles ko total moles se divide karo: Xₐ = ${a}/${a+b} ≈ ${round(x)}.`]);
  },
  (i) => {
    const m=(2+i)/100, k=(5+i%8)/10, x=m*k;
    return item(`A non-electrolyte forms a dilute solution of molality ${m} mol/kg. The solvent’s ebullioscopic constant is ${k} K kg/mol. Find the boiling-point elevation.`, x, [x*2,x/2,x*3], ' K',
      ['For a dilute solution, ΔTᵦ = iKᵦm. A non-electrolyte has van ’t Hoff factor i = 1.', `Thus ΔTᵦ = 1 × ${k} × ${m} = ${round(x)} K.`],
      ['Dilute solution mein ΔTᵦ = iKᵦm hai. Non-electrolyte ke liye van ’t Hoff factor i = 1.', `Toh ΔTᵦ = 1 × ${k} × ${m} = ${round(x)} K.`]);
  },
];

const kinetics = [
  (i) => {
    const half=3+i, count=2+i%5, x=half*count;
    return item(`A first-order reactant has half-life ${half} min. How long until its concentration has dropped to 1/${2**count} of its initial value?`, x, [x+half,x-half,x+2*half], ' min',
      [`After n half-lives the remaining fraction is (1/2)ⁿ. The given fraction requires ${count} half-lives.`, `Total time = ${count} × ${half} = ${x} min.`],
      [`n half-lives ke baad fraction (1/2)ⁿ bachta hai. Given fraction ke liye ${count} half-lives chahiye.`, `Total time = ${count} × ${half} = ${x} min.`]);
  },
  (i) => {
    const k=(i+1)/1000, c=(5+i%13)/10, x=k*c;
    return item(`For a first-order reaction, k = ${k} s⁻¹. Find the instantaneous disappearance rate when [A] = ${c} mol/L.`, x, [x*2,x/2,x*3], ' mol/(L·s)',
      ['First-order disappearance rate is k[A].', `At the stated concentration, rate = ${k} × ${c} = ${round(x)} mol/(L·s).`],
      ['First-order disappearance rate k[A] hoti hai.', `Di hui concentration par rate = ${k} × ${c} = ${round(x)} mol/(L·s).`]);
  },
  (i) => {
    const start=(i+5)/100, t=4+i%19, k=(2+i%6)/10000, x=start-k*t;
    return item(`A zero-order reaction starts at ${start} mol/L with rate constant ${k} mol/(L·s). What is the concentration after ${t} s?`, x, [start+k*t,start,start-2*k*t], ' mol/L',
      ['Use the zero-order integrated law [A] = [A]₀ − kt.', `The decrease is ${k} × ${t} mol/L, leaving ${round(x)} mol/L.`],
      ['Zero-order integrated law [A] = [A]₀ − kt lagao.', `Concentration ${k} × ${t} mol/L ghatti hai. Baaki ${round(x)} mol/L hai.`]);
  },
  (i) => {
    const n=1+i%3, factor=2+i%4, f=round((i+2)/10), x=f*factor**n;
    return item(`For Rate = k[A]^${n}, the rate is ${f} mol/(L·s) at one concentration. What is the new rate if [A] becomes ${factor} times larger at the same temperature?`, x, [x+f,x-f,x+2*f], ' mol/(L·s)',
      [`With k fixed, multiplying [A] by ${factor} multiplies rate by ${factor}^${n} = ${factor**n}.`, `The new rate is ${f} × ${factor**n} = ${round(x)} mol/(L·s).`],
      [`k fixed hai, toh [A] ko ${factor} times karne se rate ${factor}^${n} = ${factor**n} times ho jaati hai.`, `Nayi rate ${f} × ${factor**n} = ${round(x)} mol/(L·s) hai.`]);
  },
];

const definitions = [
  ...physicsDefinitions(item, round),
  { subject:'Mathematics', chapter:'Sequences and Series', exams:['JEE Main'], templates:sequences },
  { subject:'Mathematics', chapter:'Quadratic Equations', exams:['JEE Main'], templates:quadratics },
  { subject:'Physics', chapter:'Units and Measurements', exams:['JEE Main','NEET'], templates:measurements },
  { subject:'Physics', chapter:'Gravitation', exams:['JEE Main','NEET'], templates:gravitation },
  { subject:'Physics', chapter:'Wave Optics', exams:['JEE Main','NEET'], templates:waveOptics },
  { subject:'Chemistry', chapter:'Solutions', exams:['JEE Main','NEET'], templates:solutions },
  { subject:'Chemistry', chapter:'Chemical Kinetics', exams:['JEE Main','NEET'], templates:kinetics },
];

export function originalLessons(slug, officialQuestions=[]) {
  const explicit=definitions.flatMap(({subject,chapter,exams})=>exams.map(exam=>({exam,subject,chapter})));
  const allDefinitions=[...definitions,...completeDefinitions(officialQuestions,explicit,item,syllabusLessons)];
  const globalPrompts=new Set();
  return allDefinitions.flatMap(({subject,chapter,exams,templates,universal}) => exams.map((exam, examIndex) => {
    const id=[exam,subject,chapter].map(slug).join('--');
    const seen=new Set();
    const questions=Array.from({length:bankSize}, (_,index)=>{
      const examPhase=universal&&exam==='NEET'?10000:0;
      const problem=templates[index%templates.length](Math.floor(index/templates.length)+examIndex*137+examPhase);
      const answer=(index*7+Math.floor(index/4))%4;
      const options=[...problem.distractors];
      options.splice(answer,0,problem.result);
      if(seen.has(problem.prompt)||globalPrompts.has(problem.prompt)||new Set(options).size!==4||
         problem.steps.en.length!==problem.steps.hi.length||problem.steps.en.length<2){
        throw new Error(`Invalid original question ${id} #${index+1}`);
      }
      seen.add(problem.prompt);
      globalPrompts.add(problem.prompt);
      return {id:`original:${id}:${index+1}`,number:index+1,original:true,exams:[exam],subject,chapter,
              prompt:problem.prompt,options,answer,steps:problem.steps};
    });
    return {id,exam,subject,chapter,count:questions.length,questions};
  }));
}
