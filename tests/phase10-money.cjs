const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {} });
for (const file of ['quiz_common.js', 'questions/numeric.js', 'questions/money.js']) {
  vm.runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), context, { filename: file });
}

function money(random) {
  const deps = { random, shuffle: items => context.window.QuizCommon.shuffle(items, random) };
  return context.createMoneyQuestions(deps, context.createNumericQuestionTools(deps));
}

const skills = {
  EASY: ['countCoins', 'ringgitToSen', 'senToRinggit', 'totalCost', 'change'],
  MEDIUM: ['receiptTotal', 'budgetBalance', 'equalShare', 'unitPrice', 'affordableQuantity'],
  HARD: ['discount', 'reverseDiscount', 'ratioShare', 'receiptChange', 'compareOffers']
};

test('each level offers exactly its own skills and honours explicit selection', () => {
  const generator = money(() => 0);
  for (const [level, names] of Object.entries(skills)) {
    assert.deepEqual([...generator.subtypes(level)], names);
    for (const name of names) assert.equal(generator.generate(level, name).meta.subtype, name);
  }
  assert.throws(() => generator.generate('EASY', 'discount'));
  assert.throws(() => generator.generate('EXPERT'));
});

// Read the numbers a pupil actually sees. Converting RM text directly to
// digits keeps these checks independent of the generator's money formatter.
function operands(text) {
  return Array.from(text.matchAll(/RM(\d+)\.(\d{2})|(\d+)/g), ([, rm, sen, n]) =>
    n === undefined ? Number(rm + sen) : Number(n));
}

function expected(subtype, [a, b, c, d, e]) {
  switch (subtype) {
    case 'countCoins':
      assert.ok([5, 10, 20, 50].includes(b) && [5, 10, 20, 50].includes(d));
      assert.notEqual(b, d);
      return a * b + c * d;
    case 'ringgitToSen':
    case 'senToRinggit': return a;
    case 'totalCost': return a + b;
    case 'change':
      assert.ok([500, 1000].includes(a));
      return a - b;
    case 'receiptTotal': return a * b + c * d;
    case 'budgetBalance': return a - b * c - d;
    case 'equalShare':
    case 'unitPrice': return a / b;
    case 'affordableQuantity': return Math.floor(a / b);
    case 'discount': return a * (100 - b) / 100;
    case 'reverseDiscount': return a * 100 / (100 - b);
    case 'ratioShare': return a * b / (b + c);
    case 'receiptChange':
      assert.ok([5000, 10000].includes(e));
      return e - (a * b + c) * (100 - d) / 100;
    case 'compareOffers': {
      const priceA = a * (100 - b) / 100;
      const priceB = a - c;
      assert.ok(priceA > 0 && priceB > 0 && priceA !== priceB);
      return Math.abs(priceA - priceB);
    }
    default: assert.fail(subtype);
  }
}

function checkQuestion(q, level, subtype) {
  assert.equal(q.type, 'mcq');
  assert.equal(q.meta.topic, 'MONEY');
  assert.equal(q.meta.subtype, subtype);
  assert.equal(q.meta.difficulty, level);
  assert.equal(q.meta.answerFormat, q.type);
  assert.match(q.meta.learningObjective, /\S+ \S+/);
  assert.doesNotMatch(q.questionText + q.meta.learningObjective, /[<>]|NaN|undefined/);
  assert.match(q.questionText, /\?$/);
  const values = operands(q.questionText);
  assert.deepEqual(values, Object.values(q.data));
  assert.ok(values.every(n => Number.isSafeInteger(n) && n > 0));
  const answer = expected(subtype, values);
  assert.ok(Number.isSafeInteger(answer) && answer > 0);
  const unit = {
    countCoins: /^\d+ sen$/, ringgitToSen: /^\d+ sen$/,
    affordableQuantity: /^\d+ buns$/, compareOffers: /^[AB] by RM\d+\.\d{2}$/
  }[subtype] || /^RM\d+\.\d{2}$/;
  assert.equal(q.options.length, 4);
  assert.equal(new Set(q.options).size, 4);
  assert.equal(q.options.filter(option => option === q.correct).length, 1);
  for (const option of q.options) {
    assert.match(option, unit);
    assert.ok(operands(option)[0] > 0);
  }
  assert.deepEqual(operands(q.correct), [answer]);
  if (subtype === 'compareOffers') {
    const [price, percent, fixed] = values;
    assert.equal(q.correct[0], price * percent > fixed * 100 ? 'A' : 'B');
  }
  if (subtype !== 'affordableQuantity') assert.equal(answer % 5, 0);
  assert.ok(q.solution.includes(q.correct));
  assert.ok(q.solution.match(/class="step-content"/g).length >= 2);
  assert.doesNotMatch(q.solution + q.questionText, /RM(?!\d+\.\d{2}(?!\d))|NaN|undefined|Infinity/);
  for (const d of q.meta.distractors || []) {
    assert.ok(q.options.includes(d.answer) && d.answer !== q.correct);
    assert.match(d.misconception, /\S/);
  }
}

for (const [level, names] of Object.entries(skills)) {
  test(level + ' money has exact answers, units and working for every skill', () => {
    let seed = 90371;
    const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
    const generator = money(random);
    for (const name of names) {
      for (const edge of [0, 0.5, 1 - Number.EPSILON]) {
        checkQuestion(money(() => edge).generate(level, name), level, name);
      }
      const positions = new Set();
      for (let i = 0; i < 500; i++) {
        const q = generator.generate(level, name);
        checkQuestion(q, level, name);
        positions.add(q.options.indexOf(q.correct));
      }
      assert.equal(positions.size, 4);
    }
    const drawn = Array.from({ length: 100 }, () => generator.generate(level).meta.subtype);
    assert.deepEqual(new Set(drawn), new Set(names));
  });
}
