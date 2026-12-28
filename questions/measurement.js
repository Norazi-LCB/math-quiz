// All calculations use integer millimetres, grams or millilitres. Decimal
// answers are formatted by place value, never rounded floating-point values.
function createMeasurementQuestions({ random, shuffle }, { formatTopicSolution }) {
  const integer = (min,max) => min + Math.floor(random() * (max-min+1));
  const scale = {mm:1,cm:10,m:1000,km:1000000,g:1,kg:1000,mL:1,L:1000};
  function label(n,unit) {
    const factor=scale[unit], whole=Math.floor(n/factor), rem=n%factor;
    const digits=String(rem).padStart(String(factor).length-1,'0').replace(/0+$/,'');
    return whole+(digits?'.'+digits:'')+' '+unit;
  }
  // Candidate answers are compared in the same base unit before formatting.
  // A deterministic positive fallback keeps four choices even when two common
  // mistakes coincide, without consuming additional random draws.
  function problem(data,objective,questionText,answer,unit,wrong,steps) {
    const choices=new Set([answer]);
    for(const n of wrong) if(Number.isSafeInteger(n)&&n>0) choices.add(n);
    for(let k=1;choices.size<4;k++) choices.add(answer+k*scale[unit]);
    const correct=label(answer,unit);
    return {data,questionText,correct,options:shuffle([...choices].slice(0,4).map(n=>label(n,unit))),
      type:'mcq',solution:formatTopicSolution([...steps,'The answer is '+correct+'.']),
      meta:{learningObjective:objective,answerFormat:'mcq'}};
  }
  function convert(from,to,min,max) {
    const a=integer(min,max), answer=a*scale[from];
    const multiply=scale[from]>scale[to], factor=Math.max(scale[from],scale[to])/Math.min(scale[from],scale[to]);
    return problem({a},'Convert '+from+' to '+to+'.',
      'Convert '+a+' '+from+' to '+to+'.',answer,to,
      [answer*10,answer*100,Math.floor(answer/10)],[
        '1 '+(multiply?from:to)+' = '+factor+' '+(multiply?to:from)+'.',
        a+' '+(multiply?'×':'÷')+' '+factor+' = '+label(answer,to)+'.'
      ]);
  }
  const EASY={
    centimetresToMillimetres:()=>convert('cm','mm',1,99),
    metresToCentimetres:()=>convert('m','cm',1,25),
    kilometresToMetres:()=>convert('km','m',1,20),
    kilogramsToGrams:()=>convert('kg','g',1,20),
    litresToMillilitres:()=>convert('L','mL',1,20)
  };
  const MEDIUM={
    millimetresToMetres:()=>convert('mm','m',1,9999),
    metresToKilometres:()=>convert('m','km',1,9999),
    gramsToKilograms:()=>convert('g','kg',1,9999),
    decimalLitres() {
      const a=integer(1,9999);
      return problem({a},'Convert decimal litres to millilitres.',
        'Convert '+label(a,'L')+' to mL.',a,'mL',[a*10,a*100,Math.floor(a/10)],
        ['1 L = 1000 mL.',label(a,'L')+' × 1000 = '+label(a,'mL')+'.']);
    },
    compoundLength() {
      const a=integer(1,9),b=integer(1,99),answer=a*1000+b*10;
      return problem({a,b},'Combine metres and centimetres in centimetres.',
        'Convert '+a+' m '+b+' cm to cm.',answer,'cm',[a*1000+b,a*100+b*10,a*1000],
        ['1 m = 100 cm, so '+a+' m = '+a*100+' cm.',a*100+' + '+b+' = '+label(answer,'cm')+'.']);
    }
  };
  const HARD={
    trailDistance() {
      const a=integer(1,5),b=100*integer(1,9),c=100*integer(1,9),answer=a*1000000+(b+c)*1000;
      return problem({a,b,c},'Add mixed-unit distances and express the sum in kilometres.',
        'A trail is '+a+' km '+b+' m long. An extension adds '+c+' m. What is the total length in km?',answer,'km',
        [a*1000000+b*1000,a*1000000+c*1000,answer*10],
        [a+' km = '+a*1000+' m.',a*1000+' + '+b+' + '+c+' = '+label(answer,'m')+'.','Divide metres by 1000 to find kilometres.']);
    },
    flourLeft() {
      const a=integer(2,5),b=100*integer(1,9),c=50*integer(5,35),answer=a*1000+b-c;
      return problem({a,b,c},'Subtract mixed-unit masses and express the remainder in kilograms.',
        'A baker has '+a+' kg '+b+' g of flour and uses '+c+' g. How much is left in kg?',answer,'kg',
        [a*1000+b+c,a*1000+b,a*1000-c],
        [a+' kg '+b+' g = '+(a*1000+b)+' g.',(a*1000+b)+' − '+c+' = '+label(answer,'g')+'.','Divide grams by 1000.']);
    },
    compareLengths() {
      const a=integer(2,8),b=integer(10,a*100-1),answer=a*1000-b*10;
      return problem({a,b},'Find the difference between lengths in different units.',
        'One ribbon is '+a+' m long and another is '+b+' cm long. How much longer is the first ribbon in cm?',answer,'cm',
        [a*1000+b*10,a*1000,b*10],
        [a+' m = '+a*100+' cm.',a*100+' − '+b+' = '+label(answer,'cm')+'.']);
    },
    bottleTotal() {
      const a=integer(2,8),b=50*integer(3,15),c=50*integer(1,8),answer=a*b+c;
      return problem({a,b,c},'Multiply and add volumes, then convert to litres.',
        'Pour '+a+' bottles of '+b+' mL and another '+c+' mL into a jug. What is the total volume in L?',answer,'L',
        [a*b,b+c,a*(b+c)],
        [a+' × '+b+' = '+a*b+' mL.',a*b+' + '+c+' = '+label(answer,'mL')+'.','Divide millilitres by 1000.']);
    },
    equalShares() {
      const b=integer(2,8),share=25*integer(4,40),a=b*share;
      return problem({a,b},'Divide a decimal volume equally and express each share in millilitres.',
        'Share '+label(a,'L')+' of juice equally among '+b+' people. How many mL does each person get?',share,'mL',
        [a,a+share,share*10],
        [label(a,'L')+' = '+a+' mL.',a+' ÷ '+b+' = '+share+' mL.']);
    }
  };
  const levels={EASY,MEDIUM,HARD};
  function subtypes(level) {
    if(!Object.hasOwn(levels,level)) throw new RangeError('Unknown measurement level');
    return Object.keys(levels[level]);
  }
  function generate(level,subtype=subtypes(level)[integer(0,subtypes(level).length-1)]) {
    if(!subtypes(level).includes(subtype)) throw new RangeError('Unknown measurement skill for level');
    const q=levels[level][subtype]();
    Object.assign(q.meta,{topic:'MEASUREMENT',subtype,difficulty:level});
    return q;
  }
  return {generate,subtypes};
}
