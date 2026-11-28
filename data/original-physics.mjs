export function physicsDefinitions(item, round) {
  const current = [
    (i) => {
      const resistance=4+i, current=(3+i%11)/5, voltage=round(current*resistance);
      return item(`A resistor of ${resistance} Ω carries ${current} A. Find the potential difference across it.`,voltage,[voltage/2,voltage*2,voltage*3],' V',
        ['Ohm’s law relates voltage, current and resistance by V = IR.',`V = ${current} × ${resistance} = ${voltage} V.`],
        ['Ohm’s law mein V = IR hai.',`Values rakho: V = ${current} × ${resistance} = ${voltage} V.`]);
    },
    (i) => {
      const a=5+i, b=2+i%9, c=3+i%7, x=a+b+c;
      return item(`A ${a} Ω, a ${b} Ω and a ${c} Ω resistor are connected in series. Find the equivalent resistance.`,x,[x-b,x+b,x+b+1],' Ω',
        ['The same current passes through all three series resistors, and their voltage drops add.',`Therefore R = ${a} + ${b} + ${c} = ${x} Ω.`],
        ['Series mein teenon resistors se same current guzarta hai aur voltage drops add hote hain.',`Isliye R = ${a} + ${b} + ${c} = ${x} Ω.`]);
    },
    (i) => {
      const a=4+i, b=(3+i%8)*a, x=round(a*b/(a+b));
      return item(`A ${a} Ω resistor and a ${b} Ω resistor are in parallel. Find the equivalent resistance to six decimal places.`,x,[a,b,a+b],' Ω',
        ['Both branches have the same voltage. Their currents add, so 1/R = 1/R₁ + 1/R₂.',`Thus R = (${a} × ${b})/(${a} + ${b}) ≈ ${x} Ω.`],
        ['Dono branches ka voltage same hai. Currents add hote hain, isliye 1/R = 1/R₁ + 1/R₂.',`R = (${a} × ${b})/(${a} + ${b}) ≈ ${x} Ω.`]);
    },
    (i) => {
      const resistance=2+i, current=(2+i%9)/4, power=round(current**2*resistance), t=3+i%10, x=round(power*t);
      return item(`A ${resistance} Ω resistor carries a constant current of ${current} A for ${t} s. How much heat is produced?`,x,[x/2,x*2,x*4],' J',
        [`Use Joule’s law: P = I²R = ${current}² × ${resistance} = ${power} W.`,`Heat is Pt = ${power} × ${t} = ${x} J.`],
        [`Joule’s law lagao: P = I²R = ${current}² × ${resistance} = ${power} W.`,`Heat Pt = ${power} × ${t} = ${x} J hai.`]);
    },
  ];
  const optics = [
    (i) => {
      const f=5+i, m=2+i%5, distance=(m+1)*f, x=round(f*distance/(distance-f));
      return item(`An object is ${distance} cm from a thin converging lens of focal length ${f} cm. How far from the lens does the real image form, to six decimal places?`,x,[f,distance,x/2],' cm',
        [`Use Cartesian signs: u = −${distance} cm and f = +${f} cm. The lens law is 1/f = 1/v − 1/u.`,`Thus v = f|u|/(|u| − f) = (${f} × ${distance})/(${distance} − ${f}) ≈ ${x} cm on the far side.`],
        [`Cartesian signs lo: u = −${distance} cm aur f = +${f} cm. Lens law 1/f = 1/v − 1/u hai.`,`v = f|u|/(|u| − f) = (${f} × ${distance})/(${distance} − ${f}) ≈ ${x} cm far side par.`]);
    },
    (i) => {
      const f=6+i, u=(3+i%5)*f, x=round(f*u/(u-f));
      return item(`An object lies ${u} cm in front of a concave mirror of focal length magnitude ${f} cm. Find the distance of its image from the mirror to six decimal places.`,x,[f,u,x/2],' cm',
        [`A real object and a concave mirror have u = −${u} cm and f = −${f} cm in the Cartesian convention.`,`Use 1/v = 1/f − 1/u. The image distance magnitude is |v| ≈ ${x} cm.`],
        [`Cartesian convention mein real object aur concave mirror ke liye u = −${u} cm aur f = −${f} cm.`,`1/v = 1/f − 1/u lagao. Image distance ka magnitude |v| ≈ ${x} cm hai.`]);
    },
    (i) => {
      const p=2+i/20, other=-(5+i%8)/20, total=round(p+other), x=round(1/total);
      return item(`Two thin lenses of power +${p} D and ${other} D are in contact in air. Find their combined focal length in metres to six decimal places.`,x,[x/2,x*2,x*3],' m',
        [`Powers of thin lenses in contact add: P = ${p} + (${other}) = ${total} D.`,`Power in dioptres is 1/f with f in metres, so f = 1/${total} ≈ ${x} m.`],
        [`Contact mein thin lenses ki powers add hoti hain: P = ${p} + (${other}) = ${total} D.`,`Dioptres mein power 1/f hai, f metres mein. Toh f = 1/${total} ≈ ${x} m.`]);
    },
    (i) => {
      const depth=5+i, index=(13+i%6)/10, x=round(depth/index);
      return item(`A mark lies ${depth} cm below a flat liquid surface. Viewed nearly normally from air, what is the apparent depth if the liquid refractive index is ${index}? Round to six decimal places.`,x,[depth,depth*index,x/2],' cm',
        ['For near-normal viewing from air into a liquid, apparent depth equals real depth divided by the refractive index.',`Apparent depth = ${depth}/${index} ≈ ${x} cm.`],
        ['Air se liquid ko near-normal angle par dekho, toh apparent depth real depth divided by refractive index hai.',`Apparent depth = ${depth}/${index} ≈ ${x} cm.`]);
    },
  ];
  const thermo = [
    (i) => {
      const heat=180+i*4, work=25+i%19, x=heat-work;
      return item(`A closed gas absorbs ${heat} J of heat and does ${work} J of work on its surroundings. Find the change in its internal energy.`,x,[heat+work,heat,-x],' J',
        ['Use ΔU = Q − W, with heat into the gas and work done by the gas both positive here.',`ΔU = ${heat} − ${work} = ${x} J.`],
        ['ΔU = Q − W lagao. Yahan gas mein aayi heat aur gas ka kiya work dono positive hain.',`ΔU = ${heat} − ${work} = ${x} J.`]);
    },
    (i) => {
      const p=90+i, change=2+i%19, x=p*change;
      return item(`A gas expands by ${change} L at constant pressure ${p} kPa. Find the work done by the gas.`,x,[x/2,x*2,-x],' J',
        ['At constant pressure, boundary work is W = PΔV. Expansion makes ΔV positive.',`One kPa·L equals one joule, so W = ${p} × ${change} = ${x} J.`],
        ['Constant pressure par boundary work W = PΔV hai. Expansion mein ΔV positive hai.',`Ek kPa·L ek joule hai, toh W = ${p} × ${change} = ${x} J.`]);
    },
    (i) => {
      const hot=480+i*2, cold=260+i%39, x=round(100*(1-cold/hot));
      return item(`A reversible engine operates between ${hot} K and ${cold} K. Find its efficiency as a percentage to six decimal places.`,x,[100-x,x/2,-x],'%',
        ['The Carnot efficiency is η = 1 − Tcold/Thot. Both temperatures are absolute.',`Thus η = 100[1 − ${cold}/${hot}]% ≈ ${x}%.`],
        ['Carnot efficiency η = 1 − Tcold/Thot hai. Dono temperatures absolute hain.',`Toh η = 100[1 − ${cold}/${hot}]% ≈ ${x}%.`]);
    },
    (i) => {
      const n=(2+i%9)/2, t=12+i, x=round(1.5*n*8.314*t);
      return item(`The temperature of ${n} mol of a monatomic ideal gas rises by ${t} K. Find its internal-energy increase using R = 8.314 J/(mol·K).`,x,[2*x,x/2,3*x],' J',
        ['For a monatomic ideal gas, internal energy depends only on temperature and Cᵥ = 3R/2.',`ΔU = nCᵥΔT = ${n} × (3/2) × 8.314 × ${t} = ${x} J.`],
        ['Monatomic ideal gas ki internal energy sirf temperature par depend karti hai aur Cᵥ = 3R/2.',`ΔU = nCᵥΔT = ${n} × (3/2) × 8.314 × ${t} = ${x} J.`]);
    },
  ];
  const motion = [
    (i) => {
      const u=2+i, a=(1+i%9)/2,t=3+i%8,x=u+a*t;
      return item(`An object moving at ${u} m/s accelerates uniformly at ${a} m/s² in the same direction for ${t} s. Find its final speed.`,x,[u,x+a,x+2*a],' m/s',
        ['For constant acceleration, change in velocity is acceleration times elapsed time.',`Final speed v = u + at = ${u} + ${a} × ${t} = ${x} m/s.`],
        ['Constant acceleration mein velocity change, acceleration multiplied by elapsed time hai.',`Final speed v = u + at = ${u} + ${a} × ${t} = ${x} m/s.`]);
    },
    (i) => {
      const u=4+i, a=2+i%7, t=3+i%8,x=u*t+a*t*t/2;
      return item(`A body moves along a line with initial velocity ${u} m/s and constant acceleration ${a} m/s². Find displacement after ${t} s.`,x,[u*t,x*2,x+a*t*t/2],' m',
        ['Use the constant-acceleration equation s = ut + at²/2.',`s = ${u} × ${t} + ${a} × ${t}²/2 = ${x} m.`],
        ['Constant-acceleration equation s = ut + at²/2 lagao.',`s = ${u} × ${t} + ${a} × ${t}²/2 = ${x} m.`]);
    },
    (i) => {
      const v=12+i, a=2+i%6,x=round(v*v/(2*a));
      return item(`A car travelling at ${v} m/s brakes with constant deceleration magnitude ${a} m/s². Find its stopping distance to six decimal places.`,x,[2*x,x/2,x*4],' m',
        ['Use v² = u² + 2as with final v = 0 and signed acceleration opposite motion.',`s = u²/(2|a|) = ${v}²/(2 × ${a}) ≈ ${x} m.`],
        ['v² = u² + 2as mein final v = 0 lo. Signed acceleration motion ke opposite hai.',`s = u²/(2|a|) = ${v}²/(2 × ${a}) ≈ ${x} m.`]);
    },
    (i) => {
      const a=10+i, b=a+4+i%13,x=round(2*a*b/(a+b));
      return item(`A runner covers two equal distances at speeds ${a} m/s and ${b} m/s. Find the average speed to six decimal places.`,x,[(a+b)/2,a,b],' m/s',
        ['For equal distances d, total time is d/v₁ + d/v₂ and the total distance is 2d.',`Average speed = 2/(1/v₁ + 1/v₂) ≈ ${x} m/s.`],
        ['Equal distances d ke liye total time d/v₁ + d/v₂ aur total distance 2d hai.',`Average speed = 2/(1/v₁ + 1/v₂) ≈ ${x} m/s.`]);
    },
  ];
  const oscillations = [
    (i) => {
      const mass=2+i%13, w=2+i,k=mass*w*w;
      return item(`A ${mass} kg mass oscillates on a spring of force constant ${k} N/m. Find its angular frequency.`,w,[2*w,w/2,w+1],' rad/s',
        ['For an ideal mass–spring oscillator, angular frequency is ω = √(k/m).',`Substitute ω = √(${k}/${mass}) = ${w} rad/s.`],
        ['Ideal mass–spring oscillator mein angular frequency ω = √(k/m) hai.',`Substitute karo: ω = √(${k}/${mass}) = ${w} rad/s.`]);
    },
    (i) => {
      const amplitude=(2+i)/100,w=2+i%11,x=round(amplitude*w);
      return item(`A particle performs SHM with amplitude ${amplitude} m and angular frequency ${w} rad/s. Find its maximum speed.`,x,[x/2,x*2,x*3],' m/s',
        ['Differentiate x = A cos(ωt + φ) to get the velocity. Its magnitude peaks when |sin(ωt + φ)| = 1.',`Thus vmax = Aω = ${amplitude} × ${w} = ${x} m/s.`],
        ['Velocity ke liye x = A cos(ωt + φ) differentiate karo. Magnitude tab maximum hai jab |sin(ωt + φ)| = 1.',`Toh vmax = Aω = ${amplitude} × ${w} = ${x} m/s.`]);
    },
    (i) => {
      const w=3+i, displacement=(2+i%9)/100,x=round(w*w*displacement);
      return item(`A particle in SHM has angular frequency ${w} rad/s. What is the acceleration magnitude when it is ${displacement} m from equilibrium?`,x,[x/2,x*2,x*3],' m/s²',
        ['Use a = −ω²x. The minus sign gives the direction toward equilibrium.',`Magnitude = ω²|x| = ${w}² × ${displacement} = ${x} m/s².`],
        ['a = −ω²x lagao. Minus sign direction equilibrium ki taraf dikhata hai.',`Magnitude = ω²|x| = ${w}² × ${displacement} = ${x} m/s².`]);
    },
    (i) => {
      const amplitude=(4+i)/100,k=25+i%19,x=round(k*amplitude*amplitude/2);
      return item(`An ideal spring of constant ${k} N/m oscillates with amplitude ${amplitude} m. What is the total mechanical energy?`,x,[x/2,x*2,x*4],' J',
        ['At either turning point, the speed is zero, so all mechanical energy is stored in the spring.',`E = kA²/2 = ${k} × ${amplitude}²/2 = ${x} J.`],
        ['Turning point par speed zero hai, toh saari mechanical energy spring mein store hoti hai.',`E = kA²/2 = ${k} × ${amplitude}²/2 = ${x} J.`]);
    },
  ];
  return [
    ['Current Electricity', current],
    ['Ray Optics', optics],
    ['Thermodynamics', thermo],
    ['Motion in a Straight Line', motion],
    ['Oscillations', oscillations],
  ].map(([chapter,templates])=>({ subject:'Physics',chapter,exams:['JEE Main','NEET'],templates }));
}
