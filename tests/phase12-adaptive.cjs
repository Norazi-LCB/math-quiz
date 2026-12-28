const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const rules = vm.createContext({});
for (const file of ['practice.js', 'adaptive.js']) {
  vm.runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), rules, { filename: file });
}
const { practiceMastery, adaptiveStartLevel, adaptiveNextLevel } = rules;

function answers(difficulty, pattern, extra = {}) {
  const subtypes = difficulty === 'EASY' ? ['identify', 'equivalent', 'compare']
    : ['addSame', 'subDiff', 'compare'];
  return [...pattern].map((bit, i) => Object.freeze({
    playerId: 'a', topic: 'FRAC', subtype: subtypes[i % 3], difficulty,
    isCorrect: bit === '1', hintShown: false, ...extra
  }));
}
const easy = answers('EASY', '11111');
const medium = answers('MEDIUM', '11111');
const start = rows => adaptiveStartLevel(Object.freeze(rows), 'a', 'FRAC');

test('mastery uses only the last five per learner and delivered skill in journal order', () => {
  const skill = { subtype: 'compare', mode: 'MIXED', hintShown: true };
  const rows = Object.freeze([
    ...answers('EASY', '00', { ...skill, answeredAt: '2030-01-01' }),
    ...answers('MEDIUM', '1', { ...skill, requestedLevel: 'HARD' }),
    ...answers('EASY', '11', { ...skill, answeredAt: '2025-01-01' }),
    ...answers('EASY', '00', { ...skill, playerId: 'b' }),
    ...answers('EASY', '11', { ...skill, hintShown: false, source: 'practice' }),
    ...answers('EASY', '0', { topic: 'MULT', subtype: 'multiply' }),
    ...answers('EASY', '1', { subtype: 'identify' })
  ]);
  const skills = structuredClone(practiceMastery(rows, 'a'));
  assert.deepEqual(skills[0], {
    topic: 'FRAC', subtype: 'compare', difficulty: 'EASY',
    count: 5, correct: 4, accuracy: 0.8, hintsShown: 3, unhintedCorrect: 2, status: 'demonstrated'
  });
  assert.deepEqual(skills.slice(1).map(s => [s.topic, s.subtype, s.difficulty, s.count]), [
    ['FRAC', 'compare', 'MEDIUM', 1], ['MULT', 'multiply', 'EASY', 1], ['FRAC', 'identify', 'EASY', 1]
  ]);
  assert.equal(practiceMastery(rows, 'missing').length, 0);
});

test('demonstration requires five observations, four correct and both latest correct', () => {
  for (const [pattern, status] of Object.entries({
    '1111': 'building', '11101': 'developing', '11110': 'developing', '10011': 'developing',
    '11011': 'demonstrated', '11111': 'demonstrated', '1111100': 'developing'
  })) {
    const rows = answers('EASY', pattern, { subtype: 'identify', hintShown: true });
    const [skill] = practiceMastery(rows, 'a');
    assert.equal(skill.status, status, pattern);
    assert.equal(skill.unhintedCorrect, 0);
    assert.equal(skill.hintsShown, Math.min(pattern.length, 5));
  }
});

test('missing or non-concrete observations cannot establish evidence', () => {
  const invalid = [null, { topic: 'MIXED' }, { subtype: '' }, { difficulty: 'AUTO' }, { isCorrect: 1 }]
    .map(fields => fields && { ...easy[0], ...fields });
  assert.equal(practiceMastery(invalid, 'a').length, 0);
  assert.equal(start(invalid), 'EASY');
  assert.equal(adaptiveStartLevel(null, 'a', 'MONEY'), 'EASY');
  assert.equal(practiceMastery(null, 'a').length, 0);
});

test('movement is bounded, one level at a time, and ignores elapsed time and visual availability', () => {
  for (const [level, pattern, next] of [
    ['EASY', '00000', 'EASY'], ['EASY', '1111', 'EASY'], ['EASY', '11110', 'MEDIUM'],
    ['MEDIUM', '00', 'MEDIUM'], ['MEDIUM', '10100', 'EASY'], ['MEDIUM', '10101', 'MEDIUM'],
    ['MEDIUM', '11011', 'HARD'], ['HARD', '11111', 'HARD'], ['HARD', '00000', 'MEDIUM']
  ]) {
    const rows = Object.freeze(answers(level, pattern, { seconds: 9999, hintShown: true }));
    assert.equal(adaptiveNextLevel(level, rows), next, level + '/' + pattern);
  }
});

test('promotion needs coverage, demotion does not, and old observations expire', () => {
  const narrow = answers('MEDIUM', '11111', { subtype: 'compare' });
  assert.equal(adaptiveNextLevel('MEDIUM', [medium[0], ...narrow.slice(1)]), 'MEDIUM');
  assert.equal(adaptiveNextLevel('MEDIUM', [...medium, ...narrow]), 'MEDIUM');
  assert.equal(adaptiveNextLevel('MEDIUM', answers('MEDIUM', '00000', { subtype: 'compare' })), 'EASY');
  assert.equal(adaptiveNextLevel('MEDIUM', answers('MEDIUM', '0000011111')), 'HARD');
});

test('other levels, learners, topics and unanswered slots cannot complete a block', () => {
  for (const other of [medium[0], { ...easy[0], topic: 'MONEY' }, { ...easy[0], playerId: 'b' },
    { ...easy[0], isCorrect: undefined }, null]) {
    assert.equal(adaptiveNextLevel('EASY', [...easy.slice(0, 4), other]), 'EASY');
  }
  const fallback = answers('MEDIUM', '00000', { requestedLevel: 'HARD' });
  assert.equal(adaptiveNextLevel('HARD', fallback), 'HARD');
});

test('starting levels require successive earned promotions in observation order', () => {
  assert.equal(start([]), 'EASY');
  assert.equal(start(medium), 'EASY');
  assert.equal(start([...medium, ...easy]), 'MEDIUM');
  assert.equal(start([...easy, ...medium.slice(0, 4)]), 'MEDIUM');
  assert.equal(start([...easy, ...medium]), 'HARD');
  assert.equal(start([...easy, ...medium, ...answers('HARD', '00000')]), 'MEDIUM');
  assert.equal(start([...easy, ...answers('EASY', '00000'), ...medium]), 'EASY');
  assert.equal(start([...easy.slice(0, 4), ...medium, easy[4]]), 'EASY');
});

test('choosing easier practice preserves an earned level unless the learner struggles', () => {
  const earnedHard = [...easy, ...medium];
  assert.equal(start([...earnedHard, ...answers('EASY', '11111')]), 'HARD');
  assert.equal(start([...earnedHard, ...answers('EASY', '11100')]), 'HARD');
  assert.equal(start([...earnedHard, ...answers('EASY', '11000')]), 'EASY');
  assert.equal(start([...earnedHard, ...answers('EASY', '00000')]), 'EASY');
});

test('history isolates learner and topic while allowing practice and competition observations', () => {
  const money = ['change', 'ringgitToSen', 'totalCost', 'change', 'totalCost']
    .map((subtype, i) => ({ ...easy[i], topic: 'MONEY', subtype, ...(i < 2 ? { source: 'practice' } : {}) }));
  const rows = [...easy.slice(0, 4), ...money, { ...easy[4], playerId: 'b' }];
  assert.equal(start(rows), 'EASY');
  assert.equal(adaptiveStartLevel(rows, 'a', 'MONEY'), 'MEDIUM');
  assert.equal(start([...rows, easy[4]]), 'MEDIUM');
});

test('single-level topics keep their actual generator levels', () => {
  for (const topic of ['ADD', 'SUB', 'DIV', 'MULT', 'MISSING', 'DECIMAL', 'PERCENT', 'RATIO', 'ALGEBRA', 'INTEGER_ORDER']) {
    const level = ['ADD', 'SUB', 'DIV', 'MULT'].includes(topic) ? 'EASY' : 'MEDIUM';
    const rows = answers(level, '11111', { topic });
    assert.equal(adaptiveStartLevel(rows, 'a', topic), level);
    assert.equal(adaptiveNextLevel(level, rows), level);
  }
});
