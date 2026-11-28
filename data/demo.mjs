const questions = [
  ['Physics','Kinematics','A cyclist starts from rest and accelerates uniformly at 2 m/s² for 4 s. How far does the cyclist travel?',['4 m','8 m','16 m','32 m'],2,'Use s = ut + ½at². Since u = 0, s = ½ × 2 × 4² = 16 m.','s = ut + ½at² use karo. u = 0 hai, isliye s = ½ × 2 × 4² = 16 m.'],
  ['Physics','Current Electricity','What current flows through the resistor in the circuit shown?',['0.5 A','1 A','2 A','4 A'],2,'Use Ohm’s law. I = V/R = 12 V ÷ 6 Ω = 2 A.','Ohm ka law use karo. I = V/R = 12 V ÷ 6 Ω = 2 A.','/circuit.png','A single loop with a 12 V source and a 6 Ω resistor.'],
  ['Chemistry','Mole Concept','How many moles are present in 18 g of water? Use a molar mass of 18 g/mol.',['0.5 mol','1 mol','2 mol','18 mol'],1,'Divide the sample mass by its molar mass. n = 18 g ÷ 18 g/mol = 1 mol.','Sample ke mass ko molar mass se divide karo. n = 18 g ÷ 18 g/mol = 1 mol.'],
  ['Mathematics','Quadratic Equations','What is the sum of the roots of x² − 5x + 6 = 0?',['−5','−6','5','6'],2,'For ax² + bx + c = 0, the sum of the roots is −b/a. Here −(−5)/1 = 5.','ax² + bx + c = 0 mein roots ka sum −b/a hota hai. Yahan −(−5)/1 = 5.'],
  ['Mathematics','Differentiation','If f(x) = x³ + 2x, find f′(2).',['8','10','12','14'],3,'The power rule gives f′(x) = 3x² + 2. Substitute x = 2 to get 14.','Power rule se f′(x) = 3x² + 2 milta hai. x = 2 rakho, answer 14 aata hai.'],
  ['Physics','Work, Energy and Power','A 2 kg object moves at 3 m/s. What is its kinetic energy?',['3 J','6 J','9 J','18 J'],2,'K = ½mv² = ½ × 2 × 3² = 9 J.','K = ½mv² mein values rakho. K = ½ × 2 × 3² = 9 J.'],
  ['Chemistry','Chemical Bonding','Which molecule has a linear molecular geometry?',['H₂O','NH₃','CH₄','CO₂'],3,'The central carbon in CO₂ has two bonding regions and no lone pair. The O–C–O angle is 180°.',null],
  ['Biology','Cell Biology','Which organelle is the primary site of oxidative phosphorylation in a typical animal cell?',['Golgi apparatus','Mitochondrion','Lysosome','Nucleus'],1,'Oxidative phosphorylation takes place at the inner mitochondrial membrane.','Oxidative phosphorylation mitochondrion ki inner membrane par hoti hai.'],
  ['Biology','Genetics','In a cross between Aa and Aa, what fraction of offspring is expected to be aa?',['0','¼','½','¾'],1,'Each parent passes a with probability ½. The probability of receiving a from both is ½ × ½ = ¼.','Har parent se a milne ki probability ½ hai. Dono se a milne ki probability ½ × ½ = ¼ hai.'],
  ['Biology','Plant Physiology','Where in a chloroplast does the Calvin cycle take place?',['Stroma','Thylakoid lumen','Outer membrane','Intermembrane space'],0,'Enzymes for the Calvin cycle, including Rubisco, operate in the stroma.','Calvin cycle ke enzymes, Rubisco samet, stroma mein kaam karte hain.']
];
export default questions.map(([subject,chapter,prompt,options,answer,en,hi,diagram,alt],index)=>({
  id:'demo-'+(index+1),demo:true,exams:subject==='Biology'?['NEET']:subject==='Mathematics'?['JEE Main']:['JEE Main','NEET'],
  subject,chapter,prompt,options,answer,en,hi,diagram,alt
}));
