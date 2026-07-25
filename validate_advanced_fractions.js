'use strict';

const assert = require('node:assert/strict');
const engine = require('./advanced_fraction_engine.js');

const SAMPLES_PER_SUBTYPE = 1000;
const report = engine.runValidation(SAMPLES_PER_SUBTYPE);

for (const subtype of engine.SUBTYPES) {
  const result = report[subtype];
  assert.ok(result, `Missing validation report for ${subtype}`);
  assert.equal(result.failures.length, 0, `${subtype} failed: ${JSON.stringify(result.failures[0])}`);
  console.log(`PASS ${subtype}: ${SAMPLES_PER_SUBTYPE} generated questions`);
}

for (let index = 0; index < 1000; index += 1) {
  const question = engine.generateQuestion();
  assert.equal(question.meta.level, 'HARD');
  assert.ok(engine.SUBTYPES.includes(question.meta.subtype));
}

console.log('PASS weighted pool: 1000 generated HARD questions');
console.log(`PASS total: ${engine.SUBTYPES.length * SAMPLES_PER_SUBTYPE + 1000} generated questions`);
