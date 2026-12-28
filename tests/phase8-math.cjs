const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {} });
for (const file of ['quiz_common.js', 'questions/numeric.js', 'questions/topics.js',
  'questions/algebra.js', 'questions/fractions-medium.js']) {
  vm.runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), context, { filename: file });
}
const common = context.window.QuizCommon;
const shuffle = choices => choices;
const numeric = context.createNumericQuestionTools({ shuffle });
const draws = (...values) => ({ random: () => values.shift() ?? 0, shuffle });
const draw = (index, count) => (index + 0.5) / count;

test('each percentage diagram and its accessible label start with the actual decimal', () => {
  [10, 20, 25, 35, 40, 50, 60, 75, 80, 90].forEach((percent, i) => {
    const q = context.createTopicQuestions(draws(0.5, draw(i, 10)), numeric).generatePercentQuestion();
    assert.equal(q.correct, percent);
    assert.equal(q.questionText, 'Write ' + percent / 100 + ' as a percentage.');
    const steps = Array.from(q.solution.matchAll(/class="decimal-shift-value">([^<]+)/g), m => m[1]);
    assert.deepEqual(steps, [String(percent / 100), (percent / 10).toFixed(1), percent.toFixed(1)]);
    const label = q.solution.match(/aria-label="([^"]+)"/)[1];
    assert.ok(label.includes(steps[0] + ' becomes ' + steps[1] + ', then ' + steps[2]));
  });
});

test('tenths and hundredths are aligned without claiming both operands show two decimal places', () => {
  for (const add of [true, false]) {
    const q = context.createTopicQuestions(draws(add ? 0 : 0.9, draw(119, 999), draw(4, 999)), numeric)
      .generateDecimalQuestion();
    assert.equal(q.questionText, add ? '1.2 + 0.05 = ?' : '1.2 − 0.05 = ?');
    assert.equal(q.correct, add ? 1.25 : 1.15);
    assert.doesNotMatch(q.solution, /both numbers have two decimal places/i);
    assert.match(q.solution, /1\.20/);
    assert.match(q.solution, /120 hundredths/);
  }
});

function integer(kind, a, b, c = 2) {
  const values = draws(draw(kind, 4), kind === 3 ? draw(a + 10, 21) : draw(a + 12, 25),
    kind === 2 ? draw(b - 2, 8) : draw(b + 10, 21), draw(c - 2, 8));
  return context.createAlgebraQuestions(values, numeric).generateIntegerOrderQuestion();
}

test('all four integer operations have distinct signed choices above and below the answer', () => {
  for (const [kind, a, b, c, answer] of [
    [0, -12, -10, 2, -22], [1, -1, 0, 2, -1], [2, -12, 2, 2, -8], [3, -10, -10, 9, -180],
    [0, 5, -5, 2, 0], [1, -7, -7, 2, 0], [2, -6, 2, 3, 0], [3, 4, -4, 5, 0], [3, 8, 1, 5, 45]
  ]) {
    const q = integer(kind, a, b, c);
    assert.equal(q.correct, answer);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.every(Number.isInteger) && q.options.includes(answer));
    assert.ok(q.options.some(n => n < answer) && q.options.some(n => n > answer), q.questionText);
  }
  assert.ok(numeric.makeNumericMcqOptions(0, [-1, -2, -3]).every(n => n >= 0));
});

test('integer explanations handle cancellation and zero without assigning a sign to zero', () => {
  for (const q of [integer(0, 7, -7), integer(1, -7, -7)]) {
    assert.match(q.solution, /cancel/i);
    assert.doesNotMatch(q.solution, /larger-sized/);
  }
  for (const q of [integer(0, 0, 4), integer(0, -4, 0), integer(0, 0, 0), integer(1, 3, 0)]) {
    assert.match(q.solution, /zero/i);
  }
  assert.doesNotMatch(integer(1, 3, 2).solution, /subtracting a negative/i);
});

for (const op of ['Add', 'Sub']) {
  test('Medium ' + op + ' requires simplest form even when a matching LCD answer is offered', () => {
    for (const [d1, d2, reduced, lcdAnswer] of op === 'Add'
      ? [[6, 10, '4/15', '8/30'], [2, 3, '5/6', '5/6']]
      : [[6, 10, '1/15', '2/30'], [2, 3, '1/6', '1/6']]) {
      const medium = context.createMediumFractionQuestions(draws(draw(d1 - 2, 11), draw(d2 - 2, 11), 0, 0), common);
      const q = medium['generateMedium' + op + 'DiffQuestion']();
      assert.match(q.questionText, /simplest form/i);
      assert.equal(q.correct, reduced);
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options).size, 4);
      assert.ok(q.options.includes(lcdAnswer) && q.options.includes(reduced));
      assert.equal(q.options.filter(x => common.parseFracVal(x) === common.parseFracVal(reduced)).length,
        lcdAnswer === reduced ? 1 : 2);
    }
  });
}

test('fraction reduction divides both parts, never the value of the fraction', () => {
  for (const solution of [common.buildDiffDenomSolution(1, 6, 1, 10, 30, 8, 'add'),
    common.buildSameDenomSolution(3, 6, 12, 'sub')]) {
    const text = solution.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    assert.doesNotMatch(text, /÷ \d+ =/);
    assert.match(text, /numerator and denominator/i);
  }
});

test('repeated random draws cannot produce a tie in a bigger-fraction comparison', () => {
  const q = context.createMediumFractionQuestions(draws(), common).generateMediumCompareQuestion();
  const [a, b] = q.options.map(common.parseFracVal);
  assert.notEqual(a, b);
  assert.equal(common.parseFracVal(q.correct), Math.max(a, b));
});

for (const op of ['Add', 'Sub']) {
  test('Medium ' + op + ' still has a valid unlike pair after repeated invalid draws', () => {
    const medium = context.createMediumFractionQuestions(draws(), common);
    const q = medium['generateMedium' + op + 'DiffQuestion']();
    const { n1, d1, n2, d2, lcd, resN } = q.solutionData;
    assert.ok(lcd > d1 && lcd > d2 && resN > 0 && resN < lcd);
    assert.equal(resN, n1 * (lcd / d1) + (op === 'Add' ? 1 : -1) * n2 * (lcd / d2));
    assert.equal(common.parseFracVal(q.correct), resN / lcd);
  });
}

test('integer options vary beyond a predictable plus/minus one pair', () => {
  const optionSets = new Set();
  for (const offset of [0.1, 0.5, 0.9]) {
    const values = draws(0, draw(4, 25), draw(13, 21), offset, offset, offset);
    const q = context.createAlgebraQuestions(values, numeric).generateIntegerOrderQuestion();
    assert.equal(q.correct, -5);
    assert.ok(q.options.includes(-11)); // subtracting 3 instead of adding it
    optionSets.add([...q.options].sort().join(','));
  }
  assert.ok(optionSets.size > 1);
});

test('negative answers occur at every sorted rank, usually with choices on both sides', () => {
  let seed = 20260401;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
  const algebra = context.createAlgebraQuestions({ random }, numeric);
  const ranks = [0, 0, 0, 0];
  for (let i = 0; i < 2000; i++) {
    const { correct, options } = algebra.generateIntegerOrderQuestion();
    if (correct >= 0) continue;
    assert.equal(new Set(options).size, 4);
    assert.ok(options.every(Number.isInteger) && options.includes(correct));
    ranks[options.filter(value => value < correct).length]++;
  }
  assert.ok(ranks.every(count => count > 0), 'rank counts ' + ranks);
  assert.ok(ranks[1] + ranks[2] > ranks[0] + ranks[3], 'rank counts ' + ranks);
});
