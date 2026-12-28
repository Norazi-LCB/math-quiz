const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const hard = require('../advanced_fraction_engine.js');

const generators = vm.createContext({ window: {} });
for (const file of ['quiz_common.js', ...['registry', 'arithmetic', 'missing', 'numeric',
  'topics', 'algebra', 'fractions-easy', 'fractions-medium'].map(name => 'questions/' + name + '.js')]) {
  vm.runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), generators, { filename: file });
}
const common = generators.window.QuizCommon;

// Force the generator's branch, then keep drawing for distractors and retries.
function tools(...prefix) {
  let seed = 231;
  const random = () => prefix.shift() ?? ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
  return { random, shuffle: (items, draw = random) => common.shuffle(items, draw) };
}

function routes(deps) {
  const numeric = generators.createNumericQuestionTools(deps);
  const topics = generators.createTopicQuestions(deps, numeric);
  const algebra = generators.createAlgebraQuestions(deps, numeric);
  return {
    ...generators.createArithmeticQuestions(deps, {}),
    MISSING: generators.createMissingQuestion(deps, {}),
    DECIMAL: topics.generateDecimalQuestion, PERCENT: topics.generatePercentQuestion,
    RATIO: topics.generateRatioQuestion, ALGEBRA: algebra.generateAlgebraQuestion,
    INTEGER_ORDER: algebra.generateIntegerOrderQuestion
  };
}

function check(q, topic, subtype, difficulty) {
  assert.ok(q.meta, topic + '/' + subtype);
  assert.equal(q.meta.topic, topic);
  assert.equal(q.meta.subtype, subtype);
  assert.equal(q.meta.difficulty, difficulty);
  assert.equal(q.meta.answerFormat, q.type);
  assert.match(q.meta.learningObjective, /\S+ \S+/);
  assert.doesNotMatch(q.meta.learningObjective, /[<>]/);
  if (topic === 'FRAC') {
    assert.equal(q.meta.mode, topic);
    assert.equal(q.meta.level, difficulty);
  }
}

test('arithmetic identifies the operation and input or choice format', () => {
  const arithmetic = generators.createArithmeticQuestions(tools(), {});
  for (const [topic, subtype] of Object.entries({
    ADD: 'add', SUB: 'subtract', MULT: 'multiply', DIV: 'divide'
  })) check(arithmetic[topic](), topic, subtype, 'EASY');
});

for (const [topic, subtypes] of Object.entries({
  MISSING: ['multiply', 'add', 'subtract', 'divide'],
  DECIMAL: ['add', 'subtract'],
  PERCENT: ['percentOfQuantity', 'decimalToPercent', 'findWhole'],
  RATIO: ['equivalentRatio'],
  ALGEBRA: ['solveAddition', 'solveSubtraction', 'solveMultiplication', 'substitute'],
  INTEGER_ORDER: ['add', 'subtract', 'multiplyFirst', 'bracketsFirst']
})) {
  test(topic + ' identifies each generated skill', () => {
    subtypes.forEach((subtype, i) => {
      const deps = tools((i + 0.5) / subtypes.length);
      check(routes(deps)[topic](), topic, subtype, 'MEDIUM');
    });
  });
}

test('all direct fraction generators retain mode, level and subtype including same denominators', () => {
  const easy = generators.createEasyFractionQuestions(tools(), common.fmtFrac);
  const medium = generators.createMediumFractionQuestions(tools(), common);
  for (const subtype of ['identify', 'equivalent', 'compare', 'simplify']) {
    const q = easy['generateEasy' + subtype[0].toUpperCase() + subtype.slice(1) + 'Question']();
    check(q, 'FRAC', subtype, 'EASY');
    assert.ok(q.visual);
  }
  for (const subtype of ['addSame', 'subSame', 'addDiff', 'subDiff', 'compare', 'mixedToImproper']) {
    const q = medium['generateMedium' + subtype[0].toUpperCase() + subtype.slice(1) + 'Question']();
    check(q, 'FRAC', subtype, 'MEDIUM');
    assert.ok(q.solution);
  }
});

test('standalone Hard engine includes metadata and worked steps for every operation', () => {
  for (const subtype of hard.SUBTYPES) {
    const q = hard.generateQuestion(subtype);
    check(q, 'FRAC', subtype, 'HARD');
    assert.ok(q.solutionSteps.length);
    assert.deepEqual(hard.validateQuestion(q, subtype), []);
  }
});

test('integer distractors describe an offered wrong operation and omit collisions with the answer', () => {
  const integer = a => {
    const deps = tools(0.6, (a + 12.5) / 25, 0, 0);
    return generators.createAlgebraQuestions(deps, generators.createNumericQuestionTools(deps))
      .generateIntegerOrderQuestion();
  };
  const q = integer(3); // 3 + 2 × 2, with (3 + 2) × 2 as a distractor.
  assert.equal(q.correct, 7);
  assert.ok(q.options.includes(10));
  assert.equal(q.meta.distractors[0].answer, 10);
  assert.equal(q.meta.distractors[0].misconception, 'additionBeforeMultiplication');
  assert.equal(integer(0).meta.distractors, undefined);
});


test('mixed modes report the actual delivered topic, including input questions', () => {
  const deps = tools();
  const registry = generators.createQuestionRegistry(deps, routes(deps));
  for (const [mode, expected] of Object.entries({
    TOPIC_MIXED: ['DECIMAL', 'PERCENT', 'RATIO'],
    ALGEBRA_MIXED: ['ALGEBRA', 'INTEGER_ORDER'],
    MIXED: ['ADD', 'SUB', 'DIV', 'DECIMAL', 'PERCENT', 'RATIO']
  })) {
    const topics = expected.map((_, done) => registry.generate(mode, {
      matchId: 'phase9', seat: 0, done, block: expected.length
    }).meta.topic);
    assert.deepEqual(topics.sort(), expected.sort());
  }
});

test('an unreduced LCD answer is tagged only when it is a distinct choice', () => {
  for (const operation of ['Add', 'Sub']) {
    for (const [d1, d2] of [[6, 10], [2, 3]]) {
      const deps = tools((d1 - 1.5) / 11, (d2 - 1.5) / 11, 0, 0);
      const medium = generators.createMediumFractionQuestions(deps, common);
      const q = medium['generateMedium' + operation + 'DiffQuestion']();
      if (d1 === 2) assert.equal(q.meta.distractors, undefined);
      else {
        const raw = operation === 'Add' ? '8/30' : '2/30';
        assert.ok(q.options.includes(raw));
        assert.equal(q.meta.distractors[0].answer, raw);
        assert.equal(q.meta.distractors[0].misconception, 'notSimplified');
      }
    }
  }
});
