const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const skills = {
  EASY: ['centimetresToMillimetres','metresToCentimetres','kilometresToMetres','kilogramsToGrams','litresToMillilitres'],
  MEDIUM: ['millimetresToMetres','metresToKilometres','gramsToKilograms','decimalLitres','compoundLength'],
  HARD: ['trailDistance','flourLeft','compareLengths','bottleTotal','equalShares']
};
const context = vm.createContext({window:{}});
function generator(random) {
  for (const file of ['quiz_common.js','questions/numeric.js','questions/measurement.js']) {
    vm.runInContext(readFileSync(join(__dirname,'..',file),'utf8'), context, {filename:file});
  }
  const tools = {random,shuffle:items=>context.window.QuizCommon.shuffle(items,random)};
  return context.createMeasurementQuestions(tools,context.createNumericQuestionTools(tools));
}
const scale={mm:1,cm:10,m:1000,km:1000000,g:1,kg:1000,mL:1,L:1000};
function base(label) {
  const match=/^(\d+)(?:\.(\d{1,6}))? (mm|cm|m|km|g|kg|mL|L)$/.exec(label);
  assert.ok(match,label);
  const [,whole,decimal='',unit]=match;
  const result=Number(whole)*scale[unit]+Number(decimal||0)*scale[unit]/10**decimal.length;
  assert.ok(Number.isSafeInteger(result)&&result>0,label);
  return result;
}
function expected(q) {
  const {a,b,c}=q.data;
  switch(q.meta.subtype){
    case 'centimetresToMillimetres':return a*10;
    case 'metresToCentimetres':return a*1000;
    case 'kilometresToMetres':return a*1000000;
    case 'kilogramsToGrams':case 'litresToMillilitres':return a*1000;
    case 'millimetresToMetres':case 'metresToKilometres':return a*(q.meta.subtype==='metresToKilometres'?1000:1);
    case 'gramsToKilograms':case 'decimalLitres':return a;
    case 'compoundLength':return a*1000+b*10;
    case 'trailDistance':return a*1000000+(b+c)*1000;
    case 'flourLeft':return a*1000+b-c;
    case 'compareLengths':return Math.abs(a*1000-b*10);
    case 'bottleTotal':return a*b+c;
    case 'equalShares':return a/b;
    default:assert.fail(q.meta.subtype);
  }
}
function check(q,level,skill){
  assert.equal(q.meta.topic,'MEASUREMENT');
  assert.equal(q.meta.subtype,skill);
  assert.equal(q.meta.difficulty,level);
  assert.ok(q.meta.learningObjective);
  assert.equal(q.type,'mcq');
  assert.ok(q.solution&&q.questionText);
  assert.equal(q.options.length,4);
  assert.equal(new Set(q.options.map(base)).size,4);
  assert.equal(q.options.filter(v=>v===q.correct).length,1);
  assert.equal(base(q.correct),expected(q));
}
test('Measurement skills are level specific and invalid levels and skills are rejected',()=>{
  const g=generator(()=>0);
  for(const [level,ids] of Object.entries(skills)) assert.deepEqual([...g.subtypes(level)],ids);
  assert.throws(()=>g.generate('EXPERT'));
  assert.throws(()=>g.generate('EASY','equalShares'));
});
for(const [level,ids] of Object.entries(skills)){
  test('Measurement '+level+' independently checks 2500 seeded questions',()=>{
    let seed=123456;
    const g=generator(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32));
    for(const id of ids)for(let i=0;i<500;i++)check(g.generate(level,id),level,id);
  });
  test('Measurement '+level+' handles constant boundary random draws',()=>{
    for(const r of [0,0.5,0.999999]){
      const g=generator(()=>r);
      for(const id of ids)check(g.generate(level,id),level,id);
    }
  });
}
test('Measurement decimal formatter produces exact one millimetre and one gram',()=>{
  const g=generator(()=>0);
  assert.equal(g.generate('MEDIUM','millimetresToMetres').correct,'0.001 m');
  assert.equal(g.generate('MEDIUM','gramsToKilograms').correct,'0.001 kg');
});
