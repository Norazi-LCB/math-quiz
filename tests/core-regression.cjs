// Run with node --test tests/core-regression.cjs. Playwright covers real browser interactions.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const read = file => readFileSync(join(__dirname, '..', file), 'utf8');
const html = read('multiplication_quiz_core.html');
const scripts = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi), match => {
  const file = match[1].match(/src="([^"]+)"/)?.[1];
  return new vm.Script(file ? read(file) : match[2], { filename: file || 'core-inline.js' });
});

// Only the DOM operations exercised by startup, scoring and turn transitions are modeled.
function element() {
  const classes = new Set(['hidden']);
  const clicks = [];
  return {
    style: {}, value: '', parentNode: { appendChild() {} },
    classList: {
      add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle: (name, on) => on ? classes.add(name) : classes.delete(name)
    },
    addEventListener(type, fn) { if (type === 'click') clicks.push(fn); },
    click() { clicks.forEach(fn => fn()); },
    querySelectorAll: () => [], appendChild() {}, setAttribute() {}, focus() {}
  };
}

function quiz(mode, level = 'EASY', saved) {
  const elements = new Map();
  function get(id) {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  }
  const storage = new Map();
  if (saved) storage.set('currentGame', JSON.stringify(saved));
  const delays = [];
  const page = vm.createContext({
    URLSearchParams, location: { search: '?mode=' + mode + '&level=' + level },
    document: { getElementById: get, querySelector: get, querySelectorAll: () => [], createElement: element },
    localStorage: {
      setItem: (k, v) => storage.set(k, String(v)), getItem: k => storage.get(k) ?? null,
      removeItem: k => storage.delete(k)
    },
    performance: { now: () => 100 }, setInterval: () => 1, clearInterval() {},
    setTimeout: (_, delay) => delays.push(delay)
  });
  page.window = page;
  const run = source => vm.runInContext(source, page, { timeout: 5000 });
  // Install a reproducible stream before startup. Individual specs also override it after startup.
  let seed = 20260401;
  page.random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
  run('Math.random = random');
  scripts.forEach(script => script.runInContext(page, { timeout: 5000 }));
  return { page, run, get, delays, savedGame: () => JSON.parse(storage.get('currentGame')) };
}

// Captured before extraction. Each digest includes answer types, option order, visuals,
// solution markup, solution data/steps and metadata, as well as the prompts.
const streams = {
  'MULT': 'bd3971876907167658def6ead0723c6740eac59eb3fa9a86c153b20d824169e8',
  'ADD': '4e215d3e3ad790dbc778e0d81550f59cbdc195eb86c430e1ba5ef60dd9c9c5dd',
  'SUB': '9eeec2a06c62f191c4ddade4330ff9a569a583389c5e9333936f730e5c9a9a75',
  'DIV': 'c47ea17f4c9c8c40acabeb9c7bc446e4a70b09805113976fda893a2c5a22b8f8',
  'MISSING': 'e42a58453df9923ce0ab271437d0d62c55884f9fe53c54dff8c7e9cdd49af5d7',
  'MIXED': '7bfd10aa0b66ed72a5bc4d9b96d6b0d6f3ab147590d91190b057a8511093b5fd',
  'DECIMAL': '26cf6c6a14170b57062fa66911e9e481936532b7e6b1d4176a0b7ea60f37c67e',
  'PERCENT': 'e89255ecf72ef44d298f7e36b50eb584f42af694cf2bbd03ac649efec8495204',
  'RATIO': '76ca57fc9ca823ea9cb411337a056d1c21f6ad590830716c1fceb2c553d0ebc5',
  'ALGEBRA': '422b2f8493af1ffd7b93109a67b582703599f611edf4db02c4cbc8750cc49fc9',
  'INTEGER_ORDER': 'e630ba3bb061a156a959f5f85a1424659ab42f9d756376dc2ad263e38d89d416',
  'TOPIC_MIXED': 'eb6471b90900328a0c02be03dfaf5a56a50d46747369342d6fad0fa9a48f61af',
  'ALGEBRA_MIXED': '868cf516d71a479e1047dbe238051103f1a7f28370e2dac9b94438697499ceb7',
  'FRAC/EASY': 'be2834d24bda6ef0c6d90085bef8861d409ab5749b59299d857e4ba72c709011',
  'FRAC/MEDIUM': '0c299459e2cd64783f4387682b0abe8a31985688ef21fa7b6701fd8e6b645c34',
  'FRAC/HARD': '2c71915d390c0915838a08b95e5f9f0c002ce074292516fc4cb8fbd59915d8f4'
};
for (const [route, expected] of Object.entries(streams)) {
  test('seeded questions: ' + route, () => {
    const { run } = quiz(...route.split('/'));
    const questions = run('Array.from({length: 64}, () => generateQuestion())');
    for (const q of questions) {
      assert.ok(q.questionText || (q.operator && q.a != null && q.b != null));
      if (q.type === 'mcq') assert.ok(q.options.includes(q.correct));
      else assert.equal(q.type, 'input');
      if (route.startsWith('FRAC/')) assert.equal('FRAC/' + q.meta.level, route);
    }
    const actual = createHash('sha256').update(JSON.stringify(questions)).digest('hex');
    assert.equal(actual, expected);
  });
}

test('generator facades see Math.random replacements made after startup', () => {
  const { page, run } = quiz('TOPIC_MIXED');
  run('Math.random = () => 0');
  assert.match(page.generateAlgebraQuestion().questionText, /^Solve: x \+/);
  assert.match(page.generateIntegerOrderQuestion().questionText, /^Calculate: /);
  const values = [0.5, 0.8];
  page.nextValue = () => values.shift() ?? 0.5;
  run('Math.random = nextValue');
  assert.equal(page.generatePercentQuestion().questionText, 'Write 0.8 as a percentage.');
});

for (const mode of ['TOPIC_MIXED', 'ALGEBRA_MIXED']) {
  test(mode + ' carries the shuffled deck across player changes', () => {
    const uninterrupted = quiz(mode);
    const expected = uninterrupted.run('Array.from({length: 6}, () => generateQuestion())');
    const { get, run } = quiz(mode);
    get('startBtn').click(); // Starts with question one.
    run('for (let n = 1; n < 5; n++) generateQuestion()');
    run('players[currentPlayerIndex].questionsDone = getPlayerTargetQuestions(players[currentPlayerIndex]); showQuestion()');
    get('proceedBtn').click();
    assert.equal(run('currentPlayerIndex'), 1);
    assert.equal(JSON.stringify(run('generateQuestion()')), JSON.stringify(expected[5]));
  });
}

test('Hard missing engine uses Medium, while a throwing engine falls through to Easy', () => {
  const { page } = quiz('FRAC', 'HARD');
  page.AdvancedFractionEngine = undefined;
  assert.equal(page.generateQuestion().meta.level, 'MEDIUM');
  page.AdvancedFractionEngine = { generateQuestion() { throw new Error('unavailable'); } };
  assert.equal(page.generateQuestion().meta.level, 'EASY');
});

function player(name) {
  return { name, score: 0, correctStreak: 0, questionsDone: 0, totalTime: 0, points: 0 };
}

for (const [level, first, second] of [['EASY', 148, 120], ['MEDIUM', 170, 138], ['HARD', 192, 156]]) {
  test(level + ' scores speed, counts the current answer in the streak, then resets on error', () => {
    const { page, delays } = quiz('FRAC', level);
    const p = player('Test');
    page.handleAnswer(p, 1, 1, 0.5, {});
    assert.equal(p.points, first);
    page.handleAnswer(p, 1, 1, 11, {});
    assert.equal(p.points, first + second);
    page.handleAnswer(p, '1', 1, 2, {});
    assert.deepEqual(p, { ...player('Test'), score: 2, questionsDone: 3, totalTime: 13.5, points: first + second });
    assert.deepEqual(delays, [1600, 1600]);
  });
}

function legacyGame() {
  return {
    currentMode: 'FRAC', fractionLevel: 'HARD', qPerPlayer: 5, currentPlayerIndex: 3,
    matchId: 'legacy', players: ['A', 'B', 'C', 'D'].map(player)
  };
}

test('Resume restores legacy targets, index and scores over the selected mode', () => {
  const saved = legacyGame();
  Object.assign(saved.players[3], { questionsDone: 2, score: 2, correctStreak: 2, points: 342, totalTime: 8 });
  const { page, get, savedGame } = quiz('MULT', 'EASY', saved);
  assert.equal(get('startBtn').textContent, 'Resume Game');
  get('startBtn').click();
  page.saveGameState();
  assert.deepEqual(savedGame(), {
    ...saved, qPerPlayer: 3,
    players: saved.players.map(p => ({ ...p, targetQuestions: 3, maxQuestions: 9 }))
  });
});

test('round rollover saves raised targets before switching from player four to one', () => {
  const saved = legacyGame();
  saved.players.forEach(p => { p.questionsDone = 3; });
  const { get, run, savedGame } = quiz('FRAC', 'HARD', saved);
  get('startBtn').click();
  get('proceedBtn').click(); // Ready to finished round summary.
  get('proceedBtn').click(); // Raise targets and go to the next ready screen.
  assert.equal(run('currentPlayerIndex'), 0);
  assert.equal(savedGame().currentPlayerIndex, 3);
  assert.deepEqual(savedGame().players.map(p => p.targetQuestions), [6, 6, 6, 6]);
});
