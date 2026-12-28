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

// Model the operations that these tests inspect. Playwright covers full DOM behavior.
function element() {
  const classes = new Set(['hidden']);
  const listeners = new Map();
  const children = [];
  let html = '';
  const attributes = new Map();
  return {
    style: {}, value: '', parentNode: { appendChild() {} },
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle: (name, on) => on ? classes.add(name) : classes.delete(name)
    },
    addEventListener(type, fn, capture = false) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ fn, capture });
    },
    dispatch(type, event = {}) {
      const handlers = listeners.get(type) || [];
      for (const phase of [true, false]) {
        for (const { fn, capture } of handlers) if (capture === phase) fn(event);
      }
    },
    listenerPhases(type) { return (listeners.get(type) || []).map(h => h.capture); },
    click() { this.dispatch('click'); },
    children, appendChild(child) { children.push(child); },
    get innerHTML() { return html; },
    set innerHTML(value) { children.length = 0; html = value; },
    querySelector(selector) {
      if (selector !== 'button' || !html.includes('<button')) return null;
      return children[0] ?? (children[0] = element());
    },
    querySelectorAll: selector => selector === 'button' ? children : [],
    setAttribute(name, value) { attributes.set(name, value); },
    getAttribute(name) { return attributes.get(name); },
    focus() { this.focused = true; }
  };
}

function quiz(mode, level = 'EASY', saved, initial = {}, storageOverride) {
  const elements = new Map();
  function get(id) {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  }
  const buttons = {};
  for (const [, key, value] of html.matchAll(/data-(mode|level|tab)="([^"]+)"/g)) {
    const button = get(key + ':' + value);
    button.dataset = { [key]: value };
    (buttons['.' + key + '-btn'] ??= []).push(button);
  }
  buttons['.tab-content'] = buttons['.tab-btn'].map(b => get(b.dataset.tab));
  const storage = new Map(Object.entries(initial));
  if (saved) storage.set('currentGame', JSON.stringify(saved));
  const delays = [];
  const pending = [];
  const errors = [];
  const page = vm.createContext({
    URLSearchParams, location: { search: mode === undefined ? '' : '?mode=' + mode + '&level=' + level },
    console: { error: (...args) => errors.push(args), warn() {} },
    document: { getElementById: get, querySelector: get, querySelectorAll: selector => buttons[selector] || [], createElement: element },
    localStorage: storageOverride || {
      setItem: (k, v) => storage.set(k, String(v)), getItem: k => storage.get(k) ?? null,
      removeItem: k => storage.delete(k)
    },
    requestAnimationFrame: fn => fn(),
    performance: { now: () => 100 }, setInterval: () => 1, clearInterval() {},
    setTimeout(fn, delay) { delays.push(delay); pending.push(fn); }
  });
  page.window = page;
  const run = source => vm.runInContext(source, page, { timeout: 5000 });
  // Install a reproducible stream before startup. Individual specs also override it after startup.
  let seed = 20260401;
  page.random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
  run('Math.random = random');
  scripts.forEach(script => script.runInContext(page, { timeout: 5000 }));
  return {
    page, run, get, delays, storage, errors,
    advance() { assert.equal(pending.length, 1); pending.shift()(); },
    savedGame: () => JSON.parse(storage.get('currentGame') ?? 'null'),
    history: () => JSON.parse(storage.get('multQuizCompetitiveHistoryV1') ?? '[]')
  };
}

// Baselines include the Phase 8 decimal, integer and fraction corrections.
// Each digest includes answer types, option order, visuals,
// solution markup, solution data/steps and original fraction metadata, plus prompts.
// Phase 9 adds metadata tested separately; preserve the exact Phase 8 streams.
const streams = {
  'MULT': 'bd3971876907167658def6ead0723c6740eac59eb3fa9a86c153b20d824169e8',
  'ADD': '4e215d3e3ad790dbc778e0d81550f59cbdc195eb86c430e1ba5ef60dd9c9c5dd',
  'SUB': '9eeec2a06c62f191c4ddade4330ff9a569a583389c5e9333936f730e5c9a9a75',
  'DIV': 'c47ea17f4c9c8c40acabeb9c7bc446e4a70b09805113976fda893a2c5a22b8f8',
  'MISSING': 'e42a58453df9923ce0ab271437d0d62c55884f9fe53c54dff8c7e9cdd49af5d7',
  'MIXED': '0092b914c0fda2cf27cfc8e3a3076b32d546666ea550110a2580002193bfcedd',
  'DECIMAL': 'd21ac01899f1439bf83dd9c377f1ecb8d815a65461a92543b9e9ffcac536c6dc',
  'PERCENT': '6dc8fce8e17db6546142479ab9d63db8211e435eb87615251d8d57d6e00189d4',
  'RATIO': '76ca57fc9ca823ea9cb411337a056d1c21f6ad590830716c1fceb2c553d0ebc5',
  'ALGEBRA': '422b2f8493af1ffd7b93109a67b582703599f611edf4db02c4cbc8750cc49fc9',
  'INTEGER_ORDER': 'b0044e83ec6a867e34d160710104d46aabbf27bc7d08bb597de2f9940979b841',
  'TOPIC_MIXED': '72e3bf7808f8f50236cede7216bcaddb07513fd4bc2cbb9a18383a5280245469',
  'ALGEBRA_MIXED': 'ae82adc716a41639993dc9b68fef86ff4ea94da8e525cbd6f9baa9814328c8fc',
  'FRAC/EASY': 'be2834d24bda6ef0c6d90085bef8861d409ab5749b59299d857e4ba72c709011',
  'FRAC/MEDIUM': '3c6f7923311597ea1687b1766de13df0f14db710ce864cf41d262c6362e6c1a2',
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
    for (const q of questions) {
      assert.ok(q.meta.topic && q.meta.subtype && q.meta.learningObjective);
      assert.ok(['EASY', 'MEDIUM', 'HARD'].includes(q.meta.difficulty));
      assert.equal(q.meta.answerFormat, q.type);
    }
    const originalFields = questions.map(({meta, ...q}) => {
      if (meta.mode === 'FRAC') q.meta = {mode: meta.mode, level: meta.level, subtype: meta.subtype};
      return q;
    });
    const actual = createHash('sha256').update(JSON.stringify(originalFields)).digest('hex');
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

// A learner's share of each topic must not depend on another learner's draws.
function family(q) {
  if (q.operator) return q.operator;
  if (q.questionText.startsWith('Calculate:')) return 'integers';
  if (/^(Solve:|If x)/.test(q.questionText)) return 'algebra';
  if (q.questionText.includes(':')) return 'ratio';
  if (/%|percentage/.test(q.questionText)) return 'percent';
  assert.match(q.questionText, /^\d+\.\d+ [−+] /);
  return 'decimal';
}

for (const [mode, rounds, size, totals] of [
  ['TOPIC_MIXED', 3, 5, [5, 5, 5]],
  ['ALGEBRA_MIXED', 3, 5, [7, 8]],
  ['MIXED', 1, 7, [1, 1, 1, 1, 1, 2]]
]) {
  test(mode + ' gives every seat the same quotas, independently shuffled and stable on resume', () => {
    const { get, run, page, savedGame } = quiz(mode);
    page.Date = class extends Date { constructor() { super(123456789); } };
    const generated = page.generateQuestion;
    let first;
    page.generateQuestion = () => (first = generated());
    get('startBtn').click();
    const draws = [[], [], [], []];
    for (let r = 0; r < rounds; r++) {
      let expected;
      for (let i = 0; i < draws.length; i++) {
        const turn = [];
        for (let n = 0; n < size; n++) {
          run(`currentPlayerIndex = ${i}; players[${i}].questionsDone = ${r * size + n}; players[${i}].targetQuestions = ${(r + 1) * size}`);
          const next = family(generated());
          if (!i && !r && !n) assert.equal(next, family(first));
          if (i === 1 && n === 2) {
            page.saveGameState();
            const resumed = quiz('MULT', 'EASY', savedGame());
            resumed.get('startBtn').click();
            assert.equal(family(resumed.page.generateQuestion()), next);
          }
          turn.push(next);
        }
        draws[i].push(...turn);
        expected ??= [...turn].sort();
        assert.deepEqual([...turn].sort(), expected);
        assert.equal(new Set(turn).size, totals.length);
      }
    }
    for (const list of draws) {
      const counts = [...new Set(list)].map(t => list.filter(x => x === t).length);
      assert.deepEqual(counts.sort(), totals);
    }
    assert.ok(new Set(draws.map(list => list.join(','))).size > 1);
  });
}

test('Hard uses Medium when the engine is missing or throws', () => {
  const { page } = quiz('FRAC', 'HARD');
  page.AdvancedFractionEngine = undefined;
  assert.equal(page.generateQuestion().meta.level, 'MEDIUM');
  page.AdvancedFractionEngine = { generateQuestion() { throw new Error('unavailable'); } };
  assert.equal(page.generateQuestion().meta.level, 'MEDIUM');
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

test('round rollover persists player one with the raised targets', () => {
  const saved = legacyGame();
  saved.players.forEach(p => { p.questionsDone = 3; });
  const { get, run, savedGame } = quiz('FRAC', 'HARD', saved);
  get('startBtn').click();
  get('proceedBtn').click(); // Ready to finished round summary.
  get('proceedBtn').click(); // Raise targets and go to the next ready screen.
  assert.equal(run('currentPlayerIndex'), 0);
  assert.equal(savedGame().currentPlayerIndex, 0);
  assert.deepEqual(savedGame().players.map(p => p.targetQuestions), [6, 6, 6, 6]);
});

test('speed rounds before the multiplier and a miss restarts the streak', () => {
  const { page, get, delays } = quiz('FRAC', 'HARD');
  const p = player('Test');
  page.handleAnswer(p, 1, 1, 9.9, {}); // 0.5 speed rounds up to 1.
  assert.equal(p.points, 131);
  page.handleAnswer(p, 1, 1, 9.91, {});
  assert.equal(p.points, 287);
  page.handleAnswer(p, 1, 1, 1, {});
  assert.equal(p.points, 515);
  assert.match(get('feedback').textContent, /\+228 pts .*45 speed .*30 streak\) × 1\.3/);
  page.handleAnswer(p, '2/4', '1/2', 10, {});
  assert.equal(p.correctStreak, 0);
  assert.match(get('feedback').innerHTML, /need to simplify/);
  page.handleAnswer(p, 1, 1, 99, {});
  assert.equal(p.points, 645);
  assert.equal(p.correctStreak, 1);
  assert.deepEqual(delays, [1600, 1600, 1600, 1600]);
});

test('a hidden clock still scores elapsed time and non-fraction play ignores the level', () => {
  const { page, run, get, savedGame } = quiz('MULT');
  run("fractionLevel = 'HARD'; GAME_CONFIG.showLiveTimer = false");
  page.generateQuestion = () => ({ type: 'input', a: 2, b: 3, operator: '+', correct: 5 });
  get('startBtn').click();
  const input = get('answerInput');
  input.onkeydown({ key: 'Enter' });
  assert.equal(savedGame(), null);
  page.performance.now = () => 2100;
  input.value = '5';
  input.onkeydown({ key: 'Enter' });
  assert.equal(savedGame().players[0].points, 140);
  assert.equal(savedGame().players[0].totalTime, 2);
  assert.equal(input.onkeydown, null);
});

test('scoreboard, results, history and match details break ties by time then original order', () => {
  const saved = legacyGame();
  for (const [idx, [points, totalTime]] of [[100, 8], [100, 4], [101, 20], [100, 4]].entries()) {
    Object.assign(saved.players[idx], { points, totalTime, questionsDone: 1 });
  }
  const { page, run, get, history } = quiz('FRAC', 'HARD', saved);
  page.renderScoreboard();
  const rows = get('scoreboard').children;
  const names = rows.map(row => row.children[0].innerHTML.match(/<span>(.*?)<\/span>/)[1]);
  assert.deepEqual(names, ['C', 'B', 'D', 'A']);
  // D is the active player even after sorting by rank.
  assert.deepEqual(rows.map(row => row.classList.contains('sb-player-current')), [false, false, true, false]);
  page.showMatchDetails(JSON.stringify(saved.players));
  assert.match(get('matchDetailsContent').innerHTML, /<td>C<\/td>.*<td>B<\/td>.*<td>D<\/td>.*<td>A<\/td>/s);
  page.endGame();
  assert.match(get('winnerBanner').innerHTML, /<span>C<\/span>/);
  assert.deepEqual(history()[0].players.map(p => p.name), names);
  assert.equal(run("players.map(p => p.name).join('')"), 'ABCD');
  page.localStorage.setItem('multQuizCompetitiveHistoryV1', JSON.stringify([
    ...history(), { players: [{ name: 'D', points: 22 }] }
  ]));
  page.loadLeaderboard();
  assert.match(get('historyList').children[0].innerHTML, /#1 D.*122 pts .*2 matches/);
});

test('turn lookup skips completed targets and wraps in original order', () => {
  const saved = legacyGame();
  saved.players.forEach((p, i) => { p.questionsDone = i === 1 ? 2 : 3; });
  const { page, run } = quiz('FRAC', 'HARD', saved);
  assert.equal(page.getNextPlayerIndex(2), 1);
  assert.equal(page.getNextPlayerIndex(1), 1);
  run('players[1].questionsDone++');
  assert.equal(page.getNextPlayerIndex(0), null);
  assert.equal(page.everyoneDone(), false);
  assert.equal(page.getPlayerTargetQuestions({}), 3);
  assert.equal(page.getPlayerTargetQuestions({ targetQuestions: 0 }), 0);
});

test('rollover caps each legacy target and skips players already at their maximum', () => {
  const saved = legacyGame();
  saved.players.forEach((p, i) => Object.assign(p, {
    questionsDone: 3, targetQuestions: 3, maxQuestions: [3, 5, 9, 9][i]
  }));
  const { get, run, savedGame } = quiz('FRAC', 'HARD', saved);
  get('startBtn').click();
  get('proceedBtn').click();
  assert.equal(get('currentTurnDisplay').textContent, "Next: B's Turn (Round 2)");
  get('proceedBtn').click();
  assert.equal(run('currentPlayerIndex'), 1);
  assert.equal(savedGame().currentPlayerIndex, 1);
  assert.deepEqual(savedGame().players.map(p => p.targetQuestions), [3, 5, 6, 6]);
  const resumed = quiz('MULT', 'EASY', savedGame());
  resumed.get('startBtn').click();
  assert.equal(resumed.run('currentPlayerIndex'), 1);
  assert.match(resumed.get('gameTitle').textContent, /B's Turn \(Round 2\/3\)/);
});

for (const [mode, level, rounds, block] of [
  ['MULT', 'EASY', 1, 7], ['FRAC', 'MEDIUM', 1, 7], ['FRAC', 'HARD', 3, 3],
  ['TOPIC_MIXED', 'EASY', 3, 5], ['ALGEBRA_MIXED', 'EASY', 3, 5]
]) {
  test(mode + '/' + level + ' completes all four turns per round and appends one match', () => {
    const { page, run, get, savedGame, history, advance } = quiz(mode, level);
    const total = rounds * block;
    const order = Array.from(run('GAME_CONFIG.players'), p => p.name);
    let now = 100;
    page.performance.now = () => now;
    // Isolate session behavior while using the real MCQ click and feedback handlers.
    page.generateQuestion = () => ({ type: 'mcq', questionText: '1 + 1', options: [2, 3], correct: 2 });
    get('startBtn').click();
    for (let round = 1; round <= rounds; round++) {
      for (let i = 0; i < 4; i++) {
        if (round > 1 || i > 0) {
          assert.ok(get('currentTurnDisplay').textContent.startsWith(order[i] + "'s Turn"));
          get('proceedBtn').click();
        }
        assert.equal(run('currentPlayerIndex'), i);
        for (let n = 1; n <= block; n++) {
          if (rounds > 1) assert.equal(get('gameTitle').textContent, 'Round ' + round + '/3: Question ' + n + '/' + block);
          now += 1000;
          get('choices').children[0].onclick();
          const state = savedGame();
          assert.equal(state.currentPlayerIndex, i);
          assert.equal(state.qPerPlayer, block);
          const p = state.players[i];
          assert.equal(p.questionsDone, (round - 1) * block + n);
          assert.equal(p.correctStreak, p.questionsDone);
          assert.equal(p.targetQuestions, round * block);
          assert.equal(p.maxQuestions, total);
          advance();
        }
        assert.equal(get('finishSummary').classList.contains('hidden'), false);
        const done = i === 3 && round === rounds;
        assert.equal(page.everyoneDone(), done);
        assert.equal(history().length, 0);
        if (done) assert.equal(get('currentTurnDisplay').textContent, 'Match Complete!');
        if (rounds > 1 && round === rounds) {
          assert.equal(page.getRoundRobinInfo(savedGame().players[i]).questionInRound, block);
        }
        get('proceedBtn').click();
      }
    }
    assert.equal(savedGame(), null);
    assert.equal(get('results').classList.contains('hidden'), false);
    assert.equal(history().length, 1);
    const [match] = history();
    assert.equal(match.config.currentMode, mode);
    assert.equal(match.config.qPerPlayer, total);
    assert.equal(match.config.rounds, rounds === 1 ? undefined : rounds);
    assert.equal(match.config.questionsPerRound, rounds === 1 ? undefined : block);
    assert.equal(match.config.totalQuestionsPerPlayer, rounds === 1 ? undefined : total);
    assert.deepEqual(match.players.map(p => p.name), order);
    assert.ok(match.players.every(p => p.score === total && p.totalTime === total && p.questionsDone === total));
  });
}

const historyKey = 'multQuizCompetitiveHistoryV1';

test('saved choices initialize setup, while URL overrides wait until GO to persist Hard', () => {
  const stored = { selectedMode: 'FRAC', selectedFractionLevel: 'MEDIUM' };
  const saved = quiz(undefined, undefined, undefined, stored);
  assert.ok(saved.get('mode:FRAC').classList.contains('active'));
  assert.ok(saved.get('level:MEDIUM').classList.contains('active'));
  assert.equal(saved.get('fractionLevelSelection').style.display, 'flex');

  const { get, storage } = quiz('frac', 'hard', undefined, { ...stored, selectedMode: 'MIXED' });
  assert.ok(get('mode:FRAC').classList.contains('active'));
  assert.ok(get('level:HARD').classList.contains('active'));
  assert.equal(storage.get('selectedMode'), 'MIXED');
  assert.equal(storage.get('selectedFractionLevel'), 'MEDIUM');
  get('startBtn').click();
  assert.deepEqual(Object.fromEntries(storage), { selectedMode: 'FRAC', selectedFractionLevel: 'HARD' });
});

test('non-fraction setup skips the saved level and clicks persist only the chosen preference', () => {
  const { get, storage, run } = quiz('MULT', 'HARD', undefined, { selectedFractionLevel: 'MEDIUM' });
  assert.equal(run('fractionLevel'), 'EASY');
  get('mode:FRAC').click();
  assert.ok(get('level:EASY').classList.contains('active'));
  assert.equal(storage.get('selectedMode'), 'FRAC');
  assert.equal(storage.get('selectedFractionLevel'), 'MEDIUM');
  get('level:HARD').disabled = true;
  get('level:HARD').click();
  assert.equal(storage.get('selectedFractionLevel'), 'MEDIUM');
  get('level:EASY').click();
  assert.equal(storage.get('selectedFractionLevel'), 'EASY');
  get('mode:MISSING').click();
  assert.equal(get('fractionLevelSelection').style.display, 'none');
  assert.equal(storage.get('selectedMode'), 'MISSING');
});

test('Hard capture persists choices before Resume rereads the prior game', () => {
  const saved = { ...legacyGame(), currentMode: 'MULT', fractionLevel: 'EASY' };
  const { get, storage, run } = quiz('FRAC', 'HARD', saved);
  get('startBtn').click();
  assert.equal(run('currentMode'), 'MULT');
  assert.equal(run('fractionLevel'), 'EASY');
  assert.equal(storage.get('selectedMode'), 'FRAC');
  assert.equal(storage.get('selectedFractionLevel'), 'HARD');
});

test('save projects only the legacy fields and clearing a game preserves unrelated keys', () => {
  const { page, savedGame, storage, run } = quiz(undefined, undefined, undefined, {
    selectedMode: 'MULT', selectedFractionLevel: 'MEDIUM', [historyKey]: '[]'
  });
  run("players = [{name:'A', points:7, questionsDone:2, score:1, correctStreak:1, totalTime:4, targetQuestions:7, maxQuestions:7, extra:'omit'}]");
  page.saveGameState();
  assert.deepEqual(savedGame(), {
    currentMode: 'MULT', fractionLevel: 'EASY', currentPlayerIndex: 0, qPerPlayer: 7, matchId: null,
    players: [{ name: 'A', score: 1, questionsDone: 2, totalTime: 4, points: 7, correctStreak: 1, targetQuestions: 7, maxQuestions: 7 }]
  });
  page.clearGameState();
  assert.deepEqual(Object.fromEntries(storage), { selectedMode: 'MULT', selectedFractionLevel: 'MEDIUM', [historyKey]: '[]' });
});

test('legacy missing fields default to MULT and EASY, preserving explicit zero targets', () => {
  const saved = { currentPlayerIndex: 0, qPerPlayer: 4, players: [{ ...player('A'), targetQuestions: 0 }] };
  const { page, savedGame } = quiz('FRAC', 'HARD', saved);
  assert.equal(page.loadGameState(), true);
  page.saveGameState();
  assert.deepEqual(savedGame(), {
    ...saved, currentMode: 'MULT', fractionLevel: 'EASY',
    players: [{ ...saved.players[0], maxQuestions: 4 }]
  });
});

test('malformed and unreadable saves never partially replace the active session', () => {
  const { page, errors, storage, run } = quiz('MULT');
  assert.equal(page.loadGameState(), false);
  assert.equal(errors.length, 0);
  storage.set('currentGame', '{');
  assert.equal(page.loadGameState(), false);
  assert.equal(storage.get('currentGame'), '{');
  assert.equal(errors[0][0], 'Failed to load game state');
  assert.equal(errors[0][1].name, 'SyntaxError');
  storage.set('currentGame', JSON.stringify({ ...legacyGame(), players: {} }));
  assert.equal(page.loadGameState(), false);
  assert.equal(errors[1][1].name, 'TypeError');
  // Failed recovery must not change the active mode, targets or player.
  assert.equal(run("currentMode + '/' + fractionLevel + '/' + qPerPlayer + '/' + currentPlayerIndex + '/' + matchId"), 'MULT/EASY/7/0/null');
  assert.equal(run('players.length'), 0);
  page.localStorage.getItem = () => { throw new Error('blocked'); };
  assert.equal(page.loadGameState(), false);
  assert.equal(errors[2][1].message, 'blocked');
});

test('write and remove failures propagate, including after assigning a new match ID', () => {
  const { page, run } = quiz('MULT');
  page.localStorage.setItem = () => { throw new Error('quota'); };
  page.localStorage.removeItem = () => { throw new Error('blocked'); };
  assert.throws(() => page.saveGameState(), /quota/);
  assert.throws(() => page.clearGameState(), /blocked/);
  assert.throws(() => page.saveSessionToHistory([]), /quota/);
  assert.ok(run('matchId'));
});

test('match history preserves older records and appends each match ID only once', () => {
  const { page, run, history, storage } = quiz('FRAC', 'HARD');
  storage.set(historyKey, JSON.stringify(Array.from({ length: 10 }, (_, id) => ({ id }))));
  const fixedTime = '2025-01-02T03:04:05.000Z';
  page.Date = class extends Date { constructor() { super(fixedTime); } };
  run('Math.random = () => 0.123456789');
  const winner = { ...player('First'), points: 150, score: 1, questionsDone: 1, totalTime: 2 };
  page.saveSessionToHistory([winner]);
  run('Math.random = () => { throw new Error("unexpected redraw"); }');
  page.saveSessionToHistory([winner]);
  assert.equal(history().length, 11);
  assert.deepEqual(history()[0], { id: 0 });
  assert.deepEqual(history()[10], {
    id: Date.parse(fixedTime).toString(36) + '-' + (0.123456789).toString(36).slice(2, 10), timestamp: fixedTime,
    players: [{ name: 'First', points: 150, score: 1, questionsDone: 1, totalTime: 2 }],
    config: {
      baseTables: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], otherMin: 1, otherMax: 12,
      qPerPlayer: 9, currentMode: 'FRAC', fractionLevel: 'HARD', rounds: 3,
      questionsPerRound: 3, totalQuestionsPerPlayer: 9
    }
  });
});

test('bad history never crashes either view or overwrites the original records', () => {
  const { page, get, storage } = quiz('MULT');
  for (const raw of ['{', '{}', 'null']) {
    storage.set(historyKey, raw);
    page.loadLeaderboard();
    page.renderAdminDashboard();
    assert.match(get('historyList').innerHTML, /No data yet/);
    assert.match(get('#matchHistoryTable tbody').innerHTML, /No matches recorded/);
    assert.throws(() => page.saveSessionToHistory([player('A')]));
    assert.equal(storage.get(historyKey), raw);
  }
});

test('history views ignore broken rows without dropping valid matches on the next append', () => {
  const { page, get, storage, history } = quiz('MULT');
  const rows = [null, {}, { players: [] }, { players: [player('Alex')] }];
  storage.set(historyKey, JSON.stringify(rows));
  page.renderAdminDashboard();
  page.loadLeaderboard();
  assert.equal(get('#matchHistoryTable tbody').children.length, 1);
  assert.match(get('historyList').children[0].innerHTML, /Alex/);
  page.saveSessionToHistory([player('B')]);
  assert.deepEqual(history().slice(0, 4), rows);
  assert.equal(history().length, 5);
});

test('admin uses stored winner order, newest match first and weighted accuracy', () => {
  const { page, get, storage } = quiz('MULT');
  const matches = [
    { timestamp: '2024-01-01', players: [
      { name: 'A', points: 5, score: 1, questionsDone: 1 }, { name: 'B', points: 10, score: 0, questionsDone: 0 }
    ] },
    { timestamp: '2024-02-01', players: [
      { name: 'B', points: 10, score: 0, questionsDone: 0 }, { name: 'A', points: 15, score: 1, questionsDone: 3 }
    ] }
  ];
  storage.set(historyKey, JSON.stringify(matches));
  page.renderAdminDashboard();
  const rows = get('#matchHistoryTable tbody').children;
  assert.match(rows[0].innerHTML, /<strong>B<\/strong> \(10\)/);
  assert.match(rows[1].innerHTML, /<strong>A<\/strong> \(5\)/);
  const stats = get('#playerStatsTable tbody').children.map(row =>
    Array.from(row.innerHTML.matchAll(/<td>(.*?)<\/td>/g), m => m[1]));
  assert.deepEqual(stats, [
    ['#1', 'A', '2', '1', '50%', '10', '50.0%'],
    ['#2', 'B', '2', '1', '50%', '10', '-']
  ]);
  page.loadLeaderboard();
  assert.match(get('historyList').children[0].innerHTML, /#1 A.*20 pts .*2 matches/);
  assert.equal(storage.get(historyKey), JSON.stringify(matches));
});

test('clearing history requires confirmation and refreshes both views without erasing the game', () => {
  const { page, get, storage, savedGame } = quiz('MULT', 'EASY', legacyGame());
  const alerts = [];
  storage.set(historyKey, '[{}]');
  page.alert = message => alerts.push(message);
  page.confirm = () => false;
  get('clearHistoryBtn').click();
  assert.equal(storage.get(historyKey), '[{}]');
  assert.deepEqual(alerts, []);
  page.confirm = () => true;
  get('clearHistoryBtn').click();
  assert.equal(storage.has(historyKey), false);
  assert.deepEqual(savedGame(), legacyGame());
  assert.deepEqual(alerts, ['History cleared.']);
  assert.match(get('historyList').innerHTML, /No data yet/);
  assert.match(get('#matchHistoryTable tbody').innerHTML, /No matches recorded/);
  assert.match(get('#playerStatsTable tbody').innerHTML, /No data available/);
});

// Capture the exact generated markup, including whitespace, without storing
// thousands of lines of SVG and HTML. Clock and locale are fixed by the tests.
function markupHash(value) {
  return createHash('sha256').update(value).digest('hex');
}

test('quiz draws a fraction hint, disables answers, and restores controls after manual Next', () => {
  const { page, get, delays } = quiz('FRAC', 'EASY');
  const q = {
    type: 'mcq', questionText: 'Simplify 2/4:', correct: '1/2', options: ['1/2', '2/4'],
    visual: { kind: 'pie', numerator: 2, denominator: 4 }, meta: { subtype: 'simplify' }
  };
  page.generateQuestion = () => q;
  get('startBtn').click();
  assert.equal(get('questionText').innerHTML, 'Simplify ' + page.fmtFracHTML(2, 4) + ':');
  assert.equal(get('fractionHint').innerHTML, page.renderFractionPie(2, 4, false));
  assert.equal(get('choices').children[0].innerHTML, page.fmtFracHTML(1, 2));
  get('choices').children[1].onclick();
  assert.ok(get('choices').children.every(b => b.disabled));
  assert.equal(get('feedback').style.color, '#dc2626');
  assert.match(get('feedback').innerHTML, /need to simplify/);
  assert.ok(get('game').classList.contains('wrong-shake'));
  assert.deepEqual(delays, []);
  const next = get('feedback').children[0];
  assert.equal(next.className, 'next-btn');
  assert.equal(next.textContent, 'Next →');
  page.generateQuestion = () => ({ ...q, visual: undefined });
  next.onclick();
  assert.equal(get('fractionHint').innerHTML, '');
  assert.equal(get('answerInput').disabled, false);
  assert.equal(get('game').classList.contains('wrong-shake'), false);
  get('choices').children[0].onclick();
  assert.equal(get('feedback').textContent, '✅ Correct! +150 pts (100 base + 50 speed + 0 streak) × 1.0');
  assert.equal(get('feedback').style.color, '#16a34a');
  assert.ok(get('game').classList.contains('correct-flash'));
});

test('comparison and inline topic feedback keep their distinct solution formats', () => {
  const { page, get } = quiz('FRAC', 'EASY');
  page.generateQuestion = () => ({
    type: 'mcq', questionText: 'Compare', options: ['1/3', '2/3'], correct: '2/3',
    meta: { subtype: 'compare' },
    visual: { kind: 'comparePies', left: { numerator: 1, denominator: 3 }, right: { numerator: 2, denominator: 3 } }
  });
  get('startBtn').click();
  assert.equal(get('fractionHint').innerHTML, page.renderComparePies(1, 3, 2, 3));
  get('choices').children[0].onclick();
  assert.equal(get('feedback').innerHTML, '❌ Incorrect. Correct answer: <span style="font-size:1.1em">' + page.fmtFracHTML(2, 3) + '</span><br>');
  const topics = quiz('TOPIC_MIXED');
  topics.page.handleAnswer(player('Test'), 2, 3, 1, { solution: '<div>Steps</div>' });
  assert.equal(topics.get('feedback').innerHTML, '❌ Incorrect. Correct answer: <strong>3</strong><div>Steps</div>');
  assert.equal(topics.get('feedback').children[0].textContent, 'Next →');
});

test('Hard pad toggles focus, escapes typed work on the chalkboard, then clears on Next and ready', () => {
  const { page, get, delays } = quiz('FRAC', 'HARD');
  page.generateQuestion = () => ({
    type: 'mcq', questionText: 'Problem', options: ['A', 'B'], correct: 'A',
    solutionSteps: ['<strong>One</strong>', 'Two'], solutionData: { type: 'compare' }
  });
  get('startBtn').click();
  const toggle = get('workingPadToggle');
  const input = get('workingPadInput');
  assert.equal(get('.working-pad').classList.contains('hidden'), false);
  toggle.click();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(toggle.textContent, '⌨ Hide working pad');
  assert.equal(input.focused, true);
  input.value = 'erase';
  get('workingPadClear').click();
  assert.equal(input.value, '');
  input.value = '  2 < 3 & 4 > 1  ';
  get('choices').children[1].onclick();
  assert.equal(get('feedback').classList.contains('hidden'), true);
  assert.equal(get('feedback').innerHTML, '');
  assert.equal(get('solutionModal').classList.contains('hidden'), false);
  assert.match(get('solModalContent').innerHTML, /<strong>One<\/strong>.*Two.*Your working.*2 &lt; 3 &amp; 4 &gt; 1/s);
  assert.deepEqual(delays, []);
  get('solModalNextBtn').onclick();
  assert.equal(get('solutionModal').classList.contains('hidden'), true);
  assert.equal(input.value, '');
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  input.value = 'secret';
  page.showPlayerReady();
  assert.equal(input.value, '');
  assert.ok(get('.working-pad').classList.contains('hidden'));
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(toggle.textContent, '⌨ Show working pad');
});

const boards = [
  ['steps', { questionText: 'Problem', solutionSteps: ['One', 'Two'] }, '4a26955852daee1cdc048e169c6e7212fea587660433376d639abe0a1900f44e'],
  ['mixed', { solutionData: { type: 'mixedToImproper', whole: 2, num: 1, den: 3, newNum: 7 } }, '21cc0232b486fa3a60e47c694506c251039cdbebf9eba0ea6678439f0d8dbcb3'],
  ['compare', { solutionData: { type: 'compare', n1: 1, d1: 2, n2: 2, d2: 3 } }, '9aa8ad10a168f4bdc0a4170d231f7edc83ab54fc922d3f8783af2956766c2163'],
  ['add', { solutionData: { n1: 1, d1: 4, n2: 1, d2: 6, lcd: 12, resN: 5, op: 'add' } }, 'ba1efdb9d057f2b5df8326881547e187e79696c81eb70ccfddf6e06a46f0c7eb'],
  ['reduce', { solutionData: { n1: 5, d1: 6, n2: 1, d2: 10, lcd: 30, resN: 22, op: 'sub' } }, '1b78a7baa81f14387ee8f704557cc9177c9a6f0774175ed053cb7d92a743bf45']
];
for (const [name, q, digest] of boards) {
  test('chalkboard exact markup and continuation for ' + name, () => {
    const { page, get, run } = quiz('FRAC', 'MEDIUM');
    run('Date.now = () => 42');
    get('workingPadInput').value = '  <work>  ';
    let count = 0;
    page.showChalkboardModal(q, () => {
      assert.ok(get('solutionModal').classList.contains('hidden'));
      count++;
    });
    const html = get('solModalContent').innerHTML;
    assert.equal(markupHash(html), digest);
    get('solModalNextBtn').onclick();
    assert.equal(count, 1);
  });
}

test('ready, summary, scoreboard and results preserve the exact ranked markup', () => {
  const saved = legacyGame();
  Object.assign(saved.players[3], { points: 130, questionsDone: 3, score: 1, totalTime: 2.5 });
  const { page, get } = quiz('FRAC', 'HARD', saved);
  get('startBtn').click();
  assert.equal(get('gameTitle').textContent, "D's Turn (Round 2/3)");
  get('proceedBtn').click();
  assert.equal(get('currentTurnDisplay').textContent, "Next: A's Turn (Round 1)");
  page.renderScoreboard();
  const top = get('scoreboard').children[0];
  assert.equal(top.children[0].innerHTML, '<span>D</span> <span class="sb-rank-badge">#1</span>');
  assert.equal(top.children[2].textContent, 'Round 2/3, Q1/3 • Answered: 3/9, Correct: 1 • Avg time: 0.83s');
  page.endGame();
  assert.equal(get('winnerBanner').innerHTML, '👑 <span>D</span> is the champion! (130 pts)');
  assert.equal(markupHash(get('finishSummary').innerHTML + get('resultsTable').innerHTML), '5bf47173d9e646fa5190a15929a6249534bf6ddb24f4819f342e719d827217d3');
});

test('admin tables, match details and leaderboard preserve exact rendered rows', () => {
  const { page, run, storage, get } = quiz('MULT');
  run("Date.prototype.toLocaleString = () => 'fixed date'");
  const players = [
    { name: 'A', score: 2, points: 123, questionsDone: 3, totalTime: 4.7 },
    { name: 'B', score: 0, points: 0, questionsDone: 0, totalTime: 0 }
  ];
  storage.set(historyKey, JSON.stringify([{ timestamp: '2022-10-10', players }]));
  page.renderAdminDashboard();
  page.showMatchDetails(JSON.stringify(players));
  assert.equal(get('matchDetailsModal').classList.contains('hidden'), false);
  get('showLeaderboardBtn').click();
  assert.equal(get('leaderboard').classList.contains('hidden'), false);
  const rows = ['#matchHistoryTable tbody', '#playerStatsTable tbody', 'historyList']
    .flatMap(id => get(id).children.map(e => e.innerHTML));
  assert.equal(rows.length, 5);
  assert.ok(rows[0].includes('<button type="button" class="small-btn">View</button>'));
  assert.equal(markupHash(rows.join('') + get('matchDetailsContent').innerHTML), '083aec40e3610e6f148d2c5f6c90b84327dd8f2e5b84889b30b64a3694627f3e');
});

test('a restarted question replaces its ticker and scores from the new start', () => {
  const { page, get } = quiz('MULT');
  const ticks = new Map();
  let now = 100, id = 0;
  page.performance.now = () => now;
  page.setInterval = (fn, ms) => {
    assert.equal(ms, 100);
    ticks.set(++id, fn);
    return id;
  };
  page.clearInterval = key => ticks.delete(key);
  page.startTimer();
  now += 1200;
  ticks.get(1)();
  assert.equal(get('timerDisplay').textContent, '1.2');
  page.startTimer();
  assert.deepEqual([...ticks.keys()], [2]);
  assert.equal(get('timerDisplay').textContent, '0.0');
  now += 375;
  assert.equal(page.stopTimer(), 0.375);
  assert.equal(page.stopTimer(), 0);
  assert.equal(ticks.size, 0);
});

test('a hidden timer measures elapsed seconds without installing a ticker', () => {
  const { page, get, run } = quiz('MULT');
  run('GAME_CONFIG.showLiveTimer = false');
  page.setInterval = () => assert.fail('hidden timer started a ticker');
  page.startTimer();
  page.performance.now = () => 3100;
  assert.equal(get('timerDisplay').textContent, '–');
  assert.equal(page.stopTimer(), 3);
});

test('audio initializes lazily and reuses one context for both feedback tones', () => {
  const { page } = quiz('MULT');
  page.playBeepCorrect(); // Unavailable Web Audio must not break play.
  let contexts = 0;
  const tones = [], ramps = [];
  page.webkitAudioContext = class {
    constructor() { contexts++; this.currentTime = 0; }
    createGain() {
      return { connect() {}, gain: {
        setValueAtTime: (v, t) => ramps.push([v, t]),
        linearRampToValueAtTime: (v, t) => ramps.push([v, t])
      } };
    }
    createOscillator() {
      return { frequency: {}, connect: target => target, start() {},
        stop(t) { tones.push([this.frequency.value, this.type, t.toFixed(2)]); } };
    }
  };
  page.playBeepCorrect();
  page.playBeepWrong();
  assert.equal(contexts, 1);
  assert.deepEqual(tones, [[880, 'sine', '0.20'], [220, 'square', '0.27']]);
  assert.deepEqual(ramps, [[0, 0], [0.4, 0.01], [0, 0.18], [0, 0], [0.5, 0.01], [0, 0.25]]);
});

test('start captures preferences before normal dispatch and binds controls once', () => {
  const { get } = quiz('FRAC', 'HARD');
  assert.deepEqual(get('startBtn').listenerPhases('click'), [true, false]);
  for (const id of ['proceedBtn', 'workingPadToggle', 'workingPadClear', 'adminBtn',
    'showLeaderboardBtn', 'clearHistoryBtn', 'mode:FRAC', 'level:HARD']) {
    assert.deepEqual(get(id).listenerPhases('click'), [false], id);
  }
});

test('admin prompt, cancel, tab selection and Enter use live event handlers', () => {
  const { get, page } = quiz('ADD');
  get('adminBtn').click();
  assert.equal(get('passwordModal').classList.contains('hidden'), false);
  const input = get('adminPasswordInput');
  assert.ok(input.focused);
  let calls = 0;
  page.checkPassword = () => calls++;
  input.dispatch('keypress', {key: 'Escape'});
  input.dispatch('keypress', {key: 'Enter'});
  assert.equal(calls, 1);
  get('cancelPasswordBtn').click();
  assert.ok(get('passwordModal').classList.contains('hidden'));
  for (const tab of ['tab-history', 'tab-stats']) get('tab:' + tab).click();
  assert.ok(get('tab-stats').classList.contains('active'));
  assert.equal(get('tab-history').classList.contains('active'), false);
});

test('shuffle mutates its input and resolves random draws after setup', () => {
  const { page, run } = quiz('ADD');
  run('Math.random = () => 0');
  const list = [1, 2, 3, 4];
  assert.equal(page.shuffle(list), list);
  assert.deepEqual(list, [2, 3, 4, 1]);
});

test('replay reloads once and each close button hides only its own panel', () => {
  const { get, page } = quiz('MULT');
  let reloads = 0;
  page.location.reload = () => reloads++;
  get('playAgainBtn').click();
  assert.equal(reloads, 1);
  const controls = [
    ['closeLeaderboardBtn', 'leaderboard'],
    ['closeAdminBtn', 'adminPanel'],
    ['closeMatchDetailsBtn', 'matchDetailsModal']
  ];
  for (const [button, target] of controls) {
    assert.ok(html.includes('id="' + button + '"'));
    for (const [, panel] of controls) get(panel).classList.remove('hidden');
    get(button).click();
    for (const [, panel] of controls) {
      assert.equal(get(panel).classList.contains('hidden'), panel === target);
    }
  }
});

test('Hard fractions validate zero denominators and keep the sign on the whole mixed number', () => {
  const engine = require('../advanced_fraction_engine.js');
  assert.throws(() => engine.simplifyFraction(0, 0), /non-zero denominator/);
  assert.deepEqual(engine.simplifyFraction(0, -4), [0, 1]);
  assert.deepEqual(engine.simplifyFraction(2, -4), [-1, 2]);
  assert.equal(engine.formatMixed(-7, 3), '-2 1/3');
  assert.equal(engine.parseAnswerValue('-2 1/3'), -7 / 3);
});

test('the registry accepts a new family without browser globals or a dispatcher change', () => {
  const sandbox = vm.createContext({});
  vm.runInContext(read('questions/registry.js'), sandbox);
  const question = { type: 'input', correct: 6, questionText: 'Double 3' };
  const registry = sandbox.createQuestionRegistry(
    { random: () => 0, shuffle: list => list },
    { DOUBLE: () => question, MULT: () => 'default' }
  );
  assert.equal(registry.generate('DOUBLE'), question);
  assert.equal(registry.generate('unknown'), 'default');
});

test('session rules accept frozen players and return changes without browser globals', () => {
  const session = vm.runInNewContext(read('session.js') + '\nQuizSession');
  const p = Object.freeze({ ...player('A'), correctStreak: 1 });
  const roster = Object.freeze([p, Object.freeze({ ...player('B'), points: 10 })]);
  assert.equal(session.scoreAnswer(p, 1, 1, 2, 1.3).totalGain, 208);
  assert.equal(p.points, 0);
  assert.equal(session.rankPlayers(roster)[0].name, 'B');
  assert.equal(roster[0], p);
});

test('the launcher loads the core and its controls precede the classic browser entry point', () => {
  assert.match(read('index.html'), /<iframe[^>]*id="mainQuizFrame"[^>]*data-src="multiplication_quiz_core.html"/);
  const entry = html.indexOf('<script src="quiz_browser.js"></script>');
  assert.ok(entry > 0);
  assert.equal(html.match(/src="quiz_browser.js"/g).length, 1);
  for (const id of ['startBtn', 'playAgainBtn', 'adminBtn', 'workingPadToggle', 'clearHistoryBtn']) {
    assert.ok(html.slice(0, entry).includes('id="' + id + '"'), id);
  }
  assert.ok(html.slice(0, entry).includes('src="quiz_config.js"'));
  assert.doesNotMatch(html, /\sonclick\s*=/i);
});

test('zero clock origins and ticker IDs still measure and cancel exactly once', () => {
  const { page } = quiz('MULT');
  let now = 0;
  const cancelled = [];
  const timer = page.createQuestionTimer({
    now: () => now, display() {}, schedule: () => 0, cancel: id => cancelled.push(id)
  });
  timer.start(true);
  now = 1250;
  assert.equal(timer.stop(), 1.25);
  assert.equal(timer.stop(), 0);
  timer.start(true);
  timer.start(false);
  timer.stop();
  assert.deepEqual(cancelled, [0, 0]);
});

test('reload on an ordinary handoff resumes the next player without replaying a summary', () => {
  const saved = legacyGame();
  saved.currentPlayerIndex = 0;
  saved.players[0].questionsDone = 3;
  const { get, savedGame } = quiz('FRAC', 'HARD', saved);
  get('startBtn').click();
  get('proceedBtn').click();
  get('proceedBtn').click();
  assert.equal(savedGame().currentPlayerIndex, 1);
  const resumed = quiz('MULT', 'EASY', savedGame());
  resumed.get('startBtn').click();
  assert.equal(resumed.get('gameTitle').textContent, "B's Turn (Round 1/3)");
});

test('an empty roster or out-of-range player never offers a broken Resume button', () => {
  for (const saved of [{}, { ...legacyGame(), players: [] }, { ...legacyGame(), currentPlayerIndex: 4 }]) {
    const { get, storage } = quiz('MULT', 'EASY', saved);
    assert.equal(get('startBtn').textContent, 'GO');
    assert.equal(storage.get('currentGame'), JSON.stringify(saved));
  }
});

test('unreadable history leaves results visible and reports the unsaved match', () => {
  const { page, get, storage } = quiz('MULT');
  get('startBtn').click();
  storage.set(historyKey, '{');
  page.endGame();
  assert.equal(get('results').classList.contains('hidden'), false);
  assert.match(get('results').children.at(-1).textContent, /could not be saved/);
  assert.equal(storage.get(historyKey), '{');
});

test('typed answers must match the entire value, not a truncated prefix', () => {
  const { page, get, savedGame } = quiz('ADD');
  page.generateQuestion = () => ({ type: 'input', questionText: '2 + 3', correct: 5 });
  get('startBtn').click();
  get('answerInput').value = '5.7';
  get('submitAnswerBtn').onclick();
  assert.equal(savedGame().players[0].score, 0);
});

test('Medium feedback displays the actual multiplier', () => {
  const { page, get } = quiz('FRAC', 'MEDIUM');
  page.handleAnswer(player('Test'), 1, 1, 10, {});
  assert.match(get('feedback').textContent, /\+115 pts .*× 1\.15$/);
});

test('the resumed player alone is highlighted, even with duplicate names', () => {
  const saved = legacyGame();
  saved.players[3].name = saved.players[0].name;
  const { page, get } = quiz('MULT', 'EASY', saved);
  page.renderScoreboard();
  assert.deepEqual(get('scoreboard').children.map(row => row.classList.contains('sb-player-current')),
    [false, false, false, true]);
});

test('a failed audio device does not lose the score or stall the next question', () => {
  const { page, get, advance, savedGame } = quiz('MULT');
  page.AudioContext = class { constructor() { throw new Error('no audio output'); } };
  page.generateQuestion = () => ({ type: 'mcq', questionText: '2 × 2', correct: 4, options: [4, 5] });
  get('startBtn').click();
  get('choices').children[0].onclick();
  assert.equal(savedGame().players[0].score, 1);
  advance();
  get('choices').children[1].onclick();
  assert.equal(savedGame().players[0].questionsDone, 2);
});

test('a full storage quota does not lock the player out after a correct answer', () => {
  const { page, get, advance, run } = quiz('MULT');
  page.generateQuestion = () => ({ type: 'mcq', questionText: '2 × 2', correct: 4, options: [4, 5] });
  get('startBtn').click();
  page.localStorage.setItem = () => { throw new Error('quota'); };
  get('choices').children[0].onclick();
  assert.equal(run('players[0].score'), 1);
  assert.equal(get('storageWarning').classList.contains('hidden'), false);
  advance();
  assert.ok(!get('choices').children[0].disabled);
});

test('blocked storage still allows setup, selection, and play', () => {
  const { get, run } = quiz('MULT', 'EASY', undefined, {}, {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
    removeItem() { throw new Error('blocked'); }
  });
  get('mode:FRAC').click();
  get('level:HARD').click();
  get('startBtn').click();
  assert.equal(run('fractionLevel'), 'HARD');
  assert.equal(get('choices').children.length, 4);
  assert.equal(get('storageWarning').classList.contains('hidden'), false);
});

test('player names with apostrophes and angle brackets survive the history View button', () => {
  const { page, get, storage } = quiz('MULT');
  const name = "O'Neil <A> & Co";
  storage.set(historyKey, JSON.stringify([{timestamp: '2026-01-02', players: [player(name)]}]));
  page.renderAdminDashboard();
  const row = get('#matchHistoryTable tbody').children[0];
  assert.doesNotMatch(row.innerHTML, /onclick=|<A>/);
  row.querySelector('button').click();
  assert.equal(get('matchDetailsModal').classList.contains('hidden'), false);
  assert.match(get('matchDetailsContent').innerHTML, /O&#039;Neil &lt;A&gt; &amp; Co/);
});

test('legacy fraction redirect honors explicit levels and works without storage', () => {
  const script = read('advanced_fraction_quiz.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  function redirect(search, getItem) {
    let target;
    const location = { search, href: 'https://example.org/advanced_fraction_quiz.html',
      replace(url) { target = new URL(url); } };
    vm.runInNewContext(script, { location, window: { location }, localStorage: { getItem }, URL, URLSearchParams });
    assert.equal(target.searchParams.get('mode'), 'FRAC');
    return target.searchParams.get('level');
  }
  assert.equal(redirect('?level=medium', () => 'EASY'), 'MEDIUM');
  assert.equal(redirect('', () => 'EASY'), 'EASY');
  assert.equal(redirect('', () => { throw Error('blocked'); }), 'HARD');
});

test('Hard fallback labels and scores the delivered level without changing the round rules', () => {
  for (const engine of [undefined, { generateQuestion() { throw Error('unavailable'); } }]) {
    const { page, get, savedGame, run } = quiz('FRAC', 'HARD');
    page.AdvancedFractionEngine = engine;
    const generate = page.generateQuestion;
    let question;
    page.generateQuestion = () => (question = generate());
    get('startBtn').click();
    assert.equal(question.meta.level, 'MEDIUM');
    assert.match(get('questionText').innerHTML, /Medium/);
    get('choices').children[question.options.indexOf(question.correct)].onclick();
    assert.equal(savedGame().players[0].points, 173);
    assert.match(get('feedback').textContent, /1\.15/);
    assert.equal(run('fractionLevel'), 'HARD');
    assert.equal(savedGame().players[0].maxQuestions, 9);
  }
});

test('an equivalent answer explains the missing reduction on the visible chalkboard', () => {
  const { page, get } = quiz('FRAC', 'MEDIUM');
  const p = player('Test');
  page.handleAnswer(p, '33/42', '11/14', 5, {
    meta: { level: 'MEDIUM', subtype: 'addDiff' },
    solutionData: { n1: 2, d1: 7, n2: 3, d2: 6, lcd: 42, resN: 33, op: 'add' }
  });
  assert.equal(p.questionsDone, 1);
  assert.equal(p.points, 0);
  assert.equal(get('solutionModal').classList.contains('hidden'), false);
  assert.match(get('solModalContent').innerHTML, /equivalent/i);
  assert.match(get('solModalContent').innerHTML, /both .* by 3/i);
  page.handleAnswer(p, '16/21', '11/14', 5, {
    solutionData: { n1: 2, d1: 7, n2: 3, d2: 6, lcd: 42, resN: 33, op: 'add' }
  });
  assert.doesNotMatch(get('solModalContent').innerHTML, /is equivalent to/i);
});

test('invalid progress never enters scoring or displaces the original saved data', () => {
  for (const bad of [{ name: 'A' }, { ...player('A'), score: 2 }, { ...player('A'), totalTime: -1 },
    { ...player('A'), points: null }, { ...player('A'), questionsDone: 0.5 },
    { ...player('A'), correctStreak: '0' }, { ...player('A'), targetQuestions: 6, maxQuestions: 5 }]) {
    const saved = { currentPlayerIndex: 0, players: [bad], qPerPlayer: 7 };
    const { page, savedGame, run } = quiz('MULT', 'EASY', saved);
    assert.equal(page.loadGameState(), false);
    assert.equal(run('players.length'), 0);
    assert.deepEqual(savedGame(), saved);
  }
});

test('a resumed match carries its original identity and cannot count twice', () => {
  const { page, get, savedGame, history, storage } = quiz('MULT');
  get('startBtn').click();
  page.saveGameState();
  const saved = savedGame();
  assert.ok(saved.matchId);
  page.endGame();
  assert.equal(history()[0].id, saved.matchId);
  const again = quiz('MULT', 'EASY', saved, { [historyKey]: storage.get(historyKey) });
  again.get('startBtn').click();
  again.page.endGame();
  assert.deepEqual(again.history(), history());
});

test('namesakes stay separate in ranked history even when the winner changes', () => {
  const { run, page, get, history } = quiz('MULT');
  run("GAME_CONFIG.players = [{id:'a', name:'Alex'}, {id:'b', name:'Alex'}]");
  get('startBtn').click();
  page.saveGameState();
  page.loadGameState();
  run('players[0].points = 20; players[1].points = 10; endGame()');
  run("matchId = 'second'; players[0].points = 5; players[1].points = 30; endGame()");
  assert.deepEqual(history()[0].players.map(p => p.id), ['a','b']);
  assert.equal(new Set(history()[0].players.map(p => p.name)).size, 2);
  assert.deepEqual(history()[1].players.map(p => p.id), ['b','a']);
  page.loadLeaderboard();
  page.renderAdminDashboard();
  assert.deepEqual(get('historyList').children.map(row => row.innerHTML.match(/(\d+) pts/)[1]), ['40','25']);
  const stats = get('#playerStatsTable tbody').children;
  assert.equal(stats.length, 2);
  for (const row of stats) assert.match(row.innerHTML, /<td>50%<\/td>/);
});

test('Medium half-points round up after scaling the entire base, speed and streak subtotal', () => {
  const {page, get} = quiz('FRAC', 'MEDIUM');
  const p = player('Test');
  page.handleAnswer(p, 1, 1, 8, {});
  assert.equal(p.points, 127); // 110 × 1.15 = 126.5
  page.handleAnswer(p, 1, 1, 0, {});
  assert.equal(p.points, 127 + 196); // 170 × 1.15 = 195.5
  assert.match(get('feedback').textContent, /\(100 base \+ 50 speed \+ 20 streak\) × 1\.15/);
});

test('history counts repeated IDs once and preserves separate legacy matches without IDs', () => {
  const {page, get, storage} = quiz('MULT');
  const single = { id:'same', players:[{ ...player('T'), points:10 }] };
  const old = { players:[{name:'T', points:20}] };
  const raw = JSON.stringify([single, single, old, old]);
  storage.set(historyKey, raw);
  page.loadLeaderboard();
  assert.match(get('historyList').children[0].innerHTML, /50 pts .*3 matches/);
  page.renderAdminDashboard();
  assert.equal(get('#matchHistoryTable tbody').children.length, 3);
  assert.equal(storage.get(historyKey), raw);
});

test('legacy totals stay linked to an unambiguous roster name after adding player IDs', () => {
  const {run, get, page, storage} = quiz('MULT');
  get('startBtn').click();
  const name = run('players[0].name');
  storage.set(historyKey, JSON.stringify([{players:[{name,points:10}]}]));
  run('players[0].points = 25; endGame()');
  page.loadLeaderboard();
  assert.match(get('historyList').children[0].innerHTML, /35 pts .*2 matches/);
  assert.equal(get('historyList').children.length, 4);
});

test('a saved roster cannot assign the same identity to two players', () => {
  const saved = legacyGame();
  saved.players[0].id = saved.players[1].id = 'repeat';
  const { page, savedGame } = quiz('MULT', 'EASY', saved);
  assert.equal(page.loadGameState(), false);
  assert.deepEqual(savedGame(), saved);
});

test('a pre-ID match acquires its ID on resume and keeps it on the next reload', () => {
  const saved = legacyGame();
  saved.matchId = null;
  const first = quiz('MULT', 'EASY', saved);
  first.get('startBtn').click();
  const upgraded = first.savedGame();
  assert.ok(upgraded.matchId);
  const second = quiz('MULT', 'EASY', upgraded);
  second.get('startBtn').click();
  assert.equal(second.run('matchId'), upgraded.matchId);
});

// Phase 9 — question-level learning evidence is independent of match history.
const progressKey = 'mathQuizLearningV1';
function answerFixture(correct = true) {
  const q = { type: 'mcq', questionText: '2 × 3', correct: 6, options: [5,6,7,8],
    meta: { topic: 'MULT', subtype: 'multiply', difficulty: 'EASY', learningObjective:'Recall multiplication facts', answerFormat: 'mcq' } };
  return {q, index: correct ? 1 : 0};
}
function progressRows(storage) {
  return JSON.parse(storage.get(progressKey) ?? '{"version":1,"attempts":[]}').attempts;
}

test('learning attempts record actual delivered skill, correctness, time and stable learner identity before match completion', () => {
  const {page,run,get,storage,savedGame,advance} = quiz('MULT');
  const {q} = answerFixture();
  page.generateQuestion = () => q;
  get('startBtn').click();
  page.performance.now = () => 2100;
  get('choices').children[1].onclick();
  let rows = progressRows(storage);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].playerId, 'player-1');
  assert.equal(rows[0].matchId, savedGame().matchId);
  assert.equal(rows[0].questionNumber, 1);
  assert.equal(rows[0].topic, 'MULT');
  assert.equal(rows[0].subtype, 'multiply');
  assert.equal(rows[0].difficulty, 'EASY');
  assert.equal(rows[0].isCorrect, true);
  assert.equal(rows[0].seconds, 2);
  assert.equal(rows[0].hintShown, false);
  assert.equal(rows[0].chosen, 6);
  assert.equal(rows[0].correct, 6);
  assert.equal(rows[0].mode, 'MULT');
  assert.ok(Number.isFinite(Date.parse(rows[0].answeredAt)));
  assert.equal(storage.has(historyKey), false);
  advance();
  get('choices').children[0].onclick();
  rows = progressRows(storage);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].isCorrect, false);
  assert.equal(rows[1].questionNumber, 2);
  const summary = run('quizAssessment.summary()');
  assert.equal(summary[0].skills[0].attempts, 2);
  assert.equal(summary[0].skills[0].correct, 1);
  assert.equal(summary[0].skills[0].accuracy, 0.5);
  assert.equal(summary[0].skills[0].averageSeconds, 1);
});

test('learning records are idempotent across stale callbacks and replay of a saved question number', () => {
  const {page,get,storage,savedGame,advance} = quiz('MULT');
  page.generateQuestion = () => answerFixture().q;
  get('startBtn').click();
  page.saveGameState();
  const before = savedGame();
  const stale = get('choices').children[1].onclick;
  stale(); stale();
  assert.equal(savedGame().players[0].questionsDone, 1);
  assert.equal(progressRows(storage).length, 1);
  advance();
  stale(); // old button after render
  assert.equal(savedGame().players[0].questionsDone, 1);
  const resumed = quiz('MULT','EASY',before,Object.fromEntries(storage));
  resumed.page.generateQuestion = () => answerFixture().q;
  resumed.get('startBtn').click();
  resumed.get('proceedBtn').click();
  resumed.get('choices').children[1].onclick();
  assert.equal(progressRows(resumed.storage).length, 1);
});

test('per-player summaries separate namesakes and skill levels and include visible hints and known misconceptions', () => {
  const {page,run,get,storage} = quiz('FRAC','EASY');
  run("GAME_CONFIG.players = [{id:'a',name:'Alex'},{id:'b',name:'Alex'}]");
  let q = {type:'mcq', questionText:'Which fraction?',correct:'1/2',options:['1/2','1/3'],
    visual:{kind:'pie',numerator:1,denominator:2},
    meta:{topic:'FRAC',subtype:'identify',difficulty:'EASY',learningObjective:'Identify fractions',answerFormat:'mcq', level:'EASY',distractors:[{answer:'1/3',misconception:'wrongDenominator'}]}};
  page.generateQuestion = () => q;
  get('startBtn').click();
  get('choices').children[1].onclick();
  run('currentPlayerIndex = 1; showQuestion()');
  get('choices').children[0].onclick();
  const rows=progressRows(storage);
  assert.deepEqual(rows.map(r=>r.playerId),['a','b']);
  assert.equal(rows[0].hintShown,true);
  assert.equal(rows[0].misconception,'wrongDenominator');
  const result=run('quizAssessment.summary()');
  assert.equal(result.length,2);
  assert.equal(result[0].skills[0].accuracy,0);
  assert.equal(result[1].skills[0].accuracy,1);
});

test('corrupt learning history is preserved and warning does not halt gameplay', () => {
  const {page,get,storage,savedGame,advance} = quiz('MULT','EASY',undefined,{[progressKey]:'{broken'});
  page.generateQuestion = () => answerFixture().q;
  get('startBtn').click();
  get('choices').children[1].onclick();
  assert.equal(storage.get(progressKey),'{broken');
  assert.equal(savedGame().players[0].score,1);
  assert.equal(get('learningWarning').classList.contains('hidden'),false);
  advance();
  assert.equal(get('choices').children.length,4);
});

test('progress tab shows learning evidence and can clear only that evidence', () => {
  const {page,run,get,storage}=quiz('MULT');
  page.generateQuestion = () => answerFixture().q;
  get('startBtn').click();
  get('choices').children[1].onclick();
  storage.set(historyKey,'[]');
  page.renderLearningProgress();
  assert.match(get('learningProgress').innerHTML,/Nur Adiva/);
  assert.match(get('learningProgress').innerHTML,/MULT/);
  assert.match(get('learningProgress').innerHTML,/100%/);
  page.confirm=()=>false;
  get('clearLearningBtn').click();
  assert.equal(progressRows(storage).length,1);
  page.confirm=()=>true;
  get('clearLearningBtn').click();
  assert.equal(progressRows(storage).length,0);
  assert.equal(storage.get(historyKey),'[]');
  assert.ok(storage.has('currentGame'));
  assert.match(get('learningProgress').innerHTML,/No learning attempts/);
});

test('legacy history is not invented as topic mastery data', () => {
  const {page,get}=quiz('MULT','EASY',undefined,{[historyKey]:JSON.stringify([{players:[{name:'Nur Adiva',score:7,points:1000,questionsDone:7}]}])});
  page.renderLearningProgress();
  assert.match(get('learningProgress').innerHTML,/No learning attempts/);
});

test('assessment retains a bounded window per learner and deduplicates answer slots', () => {
  const { run } = quiz('MULT');
  const result = run(`(() => {
    let raw = null;
    const a = createQuizAssessment({readLearning:()=>raw,writeLearning:v=>{raw=v},clearLearning:()=>{raw=null}},
      {now:()=>new Date('2026-12-28T00:00:00Z'),maxAttemptsPerPlayer:2});
    const f = {matchId:'m',name:'A',mode:'MULT',questionNumber:1,playerId:'a',
      meta:{topic:'MULT',subtype:'multiply',difficulty:'EASY',learningObjective:'Recall facts',answerFormat:'mcq'},
      prompt:'2 × 3',chosen:6,correct:6,isCorrect:true,seconds:3,hintShown:false};
    a.record(f); a.record({...f,playerId:'b',name:'B'});
    a.record({...f,questionNumber:2,isCorrect:false,chosen:5});
    a.record({...f,questionNumber:3,seconds:5,hintShown:true});
    a.record({...f,questionNumber:3,seconds:9});
    return {rows:a.list(),skill:a.summary().find(p=>p.playerId==='a').skills[0]};
  })()`);
  assert.equal(result.rows.length,3);
  assert.equal(result.skill.attempts,2);
  assert.equal(result.skill.correct,1);
  assert.equal(result.skill.averageSeconds,4);
  assert.equal(result.skill.hintedCorrect,1);
  assert.equal(result.skill.unhintedCorrect,0);
  assert.equal(result.rows[0].prompt,'2 × 3');
});

test('Hard fallback evidence records the actual Medium skill', () => {
  const {page,get,storage}=quiz('FRAC','HARD');
  page.AdvancedFractionEngine=undefined;
  const generate=page.generateQuestion;
  let q;
  page.generateQuestion=()=> (q=generate());
  get('startBtn').click();
  get('choices').children[q.options.indexOf(q.correct)].onclick();
  const [row]=progressRows(storage);
  assert.equal(row.mode,'FRAC');
  assert.equal(row.difficulty,'MEDIUM');
  assert.match(row.prompt,/Medium fallback/);
});

test('learning quota failure leaves scoring and the next question functional', () => {
  const {page,storage,get,savedGame,advance}=quiz('MULT');
  const save=page.localStorage.setItem;
  page.localStorage.setItem=(key,value)=>{
    if(key===progressKey) throw Error('quota');
    save(key,value);
  };
  page.generateQuestion=()=>answerFixture().q;
  get('startBtn').click();
  get('choices').children[1].onclick();
  assert.equal(savedGame().players[0].score,1);
  assert.equal(storage.has(progressKey),false);
  assert.equal(get('learningWarning').classList.contains('hidden'),false);
  advance();
  assert.equal(get('choices').children.length,4);
});

test('invalid stored rows are preserved and cannot create fabricated accuracy', () => {
  const raw=JSON.stringify({version:1,attempts:[{playerId:'fake',seconds:-1}]});
  const {get,page,storage}=quiz('MULT','EASY',undefined,{[progressKey]:raw});
  page.renderLearningProgress();
  assert.match(get('learningProgress').textContent,/could not be read/);
  page.generateQuestion=()=>answerFixture().q;
  get('startBtn').click();
  get('choices').children[1].onclick();
  assert.equal(storage.get(progressKey),raw);
});

const moneyPreferenceKey = 'selectedMoneyLevel';

test('Money difficulty preferences are independent of fractions and URL selection persists on GO', () => {
  const {page,run,get,storage}=quiz('MONEY','HARD',undefined,{
    selectedMode:'FRAC', selectedFractionLevel:'MEDIUM', [moneyPreferenceKey]:'EASY'
  });
  assert.ok(get('mode:MONEY').classList.contains('active'));
  assert.ok(get('level:HARD').classList.contains('active'));
  assert.equal(storage.get(moneyPreferenceKey),'EASY');
  get('startBtn').click();
  assert.equal(storage.get(moneyPreferenceKey),'HARD');
  assert.equal(storage.get('selectedMode'),'MONEY');
  assert.equal(storage.get('selectedFractionLevel'),'MEDIUM');
  assert.equal(run('moneyLevel'),'HARD');
  const second=quiz('FRAC','MEDIUM',undefined,Object.fromEntries(storage));
  second.get('mode:MONEY').click();
  assert.ok(second.get('level:HARD').classList.contains('active'));
  second.get('level:EASY').click();
  assert.equal(second.storage.get(moneyPreferenceKey),'EASY');
  second.get('mode:FRAC').click();
  assert.ok(second.get('level:MEDIUM').classList.contains('active'));
});

test('invalid Money levels recover to a valid selection', () => {
  const {page,get,run}=quiz('MONEY','INVALID',undefined,{[moneyPreferenceKey]:'BROKEN'});
  assert.equal(run('moneyLevel'),'EASY');
  assert.ok(get('level:EASY').classList.contains('active'));
  assert.equal(page.generateQuestion().meta.difficulty,'EASY');
});

test('Money incorrect answer displays worked steps and retains strict currency comparison', () => {
  const {page,get,storage,savedGame}=quiz('MONEY','MEDIUM');
  const generate=page.generateQuestion;
  let q;
  page.generateQuestion=()=> (q=generate());
  get('startBtn').click();
  get('choices').children[q.options.findIndex(option=>option!==q.correct)].onclick();
  assert.equal(savedGame().players[0].score,0);
  assert.match(get('feedback').innerHTML,/solution-box/);
  assert.equal(progressRows(storage)[0].topic,'MONEY');
  assert.equal(progressRows(storage)[0].isCorrect,false);
  assert.equal(get('feedback').children[0].textContent,'Next →');
});

for (const [level,multiplier] of [['EASY',1],['MEDIUM',1.15],['HARD',1.3]]) {
  test('Money ' + level + ' completes fair rounds, saves difficulty and records learning evidence', () => {
    const {page,get,run,storage,savedGame,history,advance}=quiz('MONEY',level);
    const generate=page.generateQuestion;
    let q;
    page.generateQuestion=()=> (q=generate());
    get('startBtn').click();
    const skills=[[],[],[],[]];
    const block=run('qPerPlayer');
    const roundConfig=run('getRoundRobinConfig()');
    assert.equal(block,5);
    assert.equal(roundConfig.rounds,3);
    assert.equal(roundConfig.totalQuestionsPerPlayer,15);
    assert.ok(!get('.working-pad').classList.contains('hidden'));
    for(let r=0;r<3;r++) {
      for(let i=0;i<4;i++) {
        if(r||i) get('proceedBtn').click();
        assert.equal(run('currentPlayerIndex'),i);
        const turn=[];
        for(let n=0;n<block;n++) {
          assert.equal(q.meta.topic,'MONEY');
          assert.equal(q.meta.difficulty,level);
          assert.equal(q.options.length,4);
          assert.match(q.questionText,/RM|sen/);
          turn.push(q.meta.subtype);
          if(!r&&!i&&!n) {
            assert.equal(page.getScoreMultiplier(q),multiplier);
            page.saveGameState();
            const resumed=quiz('MONEY','EASY',savedGame(),Object.fromEntries(storage));
            resumed.get('startBtn').click();
            resumed.get('proceedBtn').click();
            assert.equal(resumed.run('moneyLevel'),level);
            assert.equal(resumed.page.generateQuestion().meta.subtype,q.meta.subtype);
          }
          get('choices').children[q.options.indexOf(q.correct)].onclick();
          const state=savedGame();
          assert.equal(state.moneyLevel,level);
          assert.equal(state.players[i].score,r*block+n+1);
          advance();
        }
        assert.equal(new Set(turn).size,5);
        skills[i].push(...turn);
        assert.equal(get('finishSummary').classList.contains('hidden'),false);
        get('proceedBtn').click();
      }
    }
    assert.equal(savedGame(),null);
    assert.equal(history().length,1);
    const [match]=history();
    assert.equal(match.config.currentMode,'MONEY');
    assert.equal(match.config.moneyLevel,level);
    assert.equal(match.config.qPerPlayer,15);
    assert.ok(match.players.every(p=>p.score===15));
    for(const list of skills) assert.deepEqual([...list].sort(),[...skills[0]].sort());
    assert.equal(new Set(skills[0]).size,5);
    const rows=progressRows(storage);
    assert.equal(rows.length,60);
    assert.ok(rows.every(row=>row.topic==='MONEY' && row.difficulty===level && row.isCorrect));
    assert.equal(new Set(rows.map(row=>row.playerId)).size,4);
  });
}

test('invalid Money save is rejected without changing or discarding the original record', () => {
  const saved={...legacyGame(),currentMode:'MONEY',moneyLevel:'BROKEN'};
  const {page,savedGame}=quiz('MULT','EASY',saved);
  assert.equal(page.loadGameState(),false);
  assert.deepEqual(savedGame(),saved);
});

test('targeted revision uses only the selected learner and recent skill errors', () => {
  const {run}=quiz('MULT');
  const planned=run(`(() => {
    const row=(playerId,topic,subtype,ok)=>({playerId,topic,subtype,difficulty:'EASY',isCorrect:ok});
    const rows=[row('b','ADD','add',false),row('a','SUB','subtract',false),
      ...Array.from({length:5},()=>row('a','SUB','subtract',true)),
      row('a','MULT','multiply',false),row('a','MULT','multiply',true),
      row('a','DIV','divide',false),row('a','DIV','divide',false)];
    return planPracticeRevision(rows,'a').map(x=>x.topic);
  })()`);
  assert.deepEqual(Array.from(planned),['DIV','MULT']);
});

test('practice mode records one answer per slot and leaves an unfinished competition unchanged', () => {
  const saved=legacyGame();
  const {page,run,get,storage,savedGame,history}=quiz('MULT','EASY',saved);
  const original=JSON.stringify(savedGame());
  get('practiceBtn').click();
  assert.equal(get('practice').classList.contains('hidden'),false);
  get('practiceLearner').value='player-1';
  get('practiceTopic').value='MONEY';
  get('practiceLevel').value='HARD';
  get('practiceStart').click();
  for(let n=1;n<=10;n++){
    const q=run('practiceController.currentQuestion()');
    assert.equal(q.meta.topic,'MONEY');
    assert.equal(q.meta.difficulty,'HARD');
    const button=get('practiceChoices').children[q.options.indexOf(q.correct)];
    button.onclick(); button.onclick();
    assert.equal(progressRows(storage).length,n);
    get('practiceNext').click();
  }
  const rows=progressRows(storage);
  assert.ok(rows.every(r=>r.playerId==='player-1'&&r.source==='practice'&&r.isCorrect));
  assert.match(get('practiceStatus').textContent,/10\/10/);
  assert.equal(JSON.stringify(savedGame()),original);
  assert.equal(history().length,0);
  get('practiceExit').click();
  assert.equal(get('setup').classList.contains('hidden'),false);
  assert.equal(JSON.stringify(savedGame()),original);
});

test('practice targeting cannot falsely label an unavailable subtype', () => {
  const {run}=quiz('MULT');
  const result=run(`(() => {
    let count=0;
    const q={meta:{topic:'MULT',subtype:'multiply',difficulty:'EASY'}};
    const r=drawPracticeQuestion({topic:'MULT',subtype:'retired',difficulty:'EASY'},()=>{count++;return q;});
    return {count,matched:r.matched,topic:r.question.meta.topic};
  })()`);
  assert.equal(result.count,40);
  assert.equal(result.matched,false);
  assert.equal(result.topic,'MULT');
});

test('practice targets actual recent errors and a stale answer cannot escape its session', () => {
  const {get,run,storage}=quiz('MULT');
  get('practiceBtn').click();
  get('practiceLearner').value='player-2';
  get('practiceTopic').value='MONEY';
  get('practiceLevel').value='MEDIUM';
  get('practiceStart').click();
  const q=run('practiceController.currentQuestion()');
  const stale=get('practiceChoices').children[q.options.findIndex(v=>v!==q.correct)].onclick;
  stale();
  get('practiceExit').click();
  stale();
  assert.equal(progressRows(storage).length,1);
  get('practiceBtn').click();
  get('practiceLearner').value='player-2';
  get('practiceTopic').value='REVISION';
  get('practiceStart').click();
  const revision=run('practiceController.currentQuestion()');
  assert.equal(revision.meta.topic,'MONEY');
  assert.equal(revision.meta.subtype,q.meta.subtype);
  assert.equal(revision.meta.difficulty,'MEDIUM');
  stale();
  assert.equal(progressRows(storage).length,1);
  get('practiceChoices').children[revision.options.indexOf(revision.correct)].onclick();
  assert.equal(progressRows(storage).length,2);
  assert.equal(run('quizAssessment.summary()[0].skills[0].practiceAttempts'),2);
});

test('practice numeric input ignores empty values and keeps corrupt learning data intact', () => {
  const {get,run,storage}=quiz('MULT','EASY',undefined,{[progressKey]:'broken'});
  get('practiceBtn').click();
  get('practiceLearner').value='player-1';
  get('practiceTopic').value='ADD';
  get('practiceStart').click();
  get('practiceInput').value='';
  get('practiceSubmit').onclick();
  assert.ok(get('practiceNext').classList.contains('hidden'));
  get('practiceInput').value=String(run('practiceController.currentQuestion().correct'));
  get('practiceSubmit').onclick();
  assert.ok(!get('practiceNext').classList.contains('hidden'));
  assert.equal(storage.get(progressKey),'broken');
  assert.ok(!get('learningWarning').classList.contains('hidden'));
  get('practiceNext').click();
  assert.match(get('practiceStatus').textContent,/Question 2\/10/);
});

test('adaptive Money starts at Easy, raises to Medium after sufficient varied evidence, lowers after weak block and preserves competition', () => {
  const {get,run,storage,savedGame,history}=quiz('MULT','EASY',legacyGame());
  const before=JSON.stringify(savedGame());
  get('practiceBtn').click();
  get('practiceLearner').value='player-1';
  get('practiceTopic').value='MONEY';
  get('practiceLevel').value='ADAPTIVE';
  get('practiceStart').click();
  const skills=new Set();
  for(let n=0;n<10;n++){
    const q=run('practiceController.currentQuestion()');
    assert.equal(q.meta.topic,'MONEY');
    assert.equal(q.meta.difficulty,n<5?'EASY':'MEDIUM');
    if(n<5)skills.add(q.meta.subtype);
    get('practiceChoices').children[n<5?q.options.indexOf(q.correct):q.options.findIndex(v=>v!==q.correct)].onclick();
    get('practiceNext').click();
  }
  assert.equal(skills.size,5);
  assert.match(get('practiceStatus').textContent,/5\/10/);
  assert.match(get('practiceStatus').textContent,/Easy/i);
  assert.equal(JSON.stringify(savedGame()),before);
  assert.deepEqual(history(),[]);
  assert.ok(progressRows(storage).every(r=>r.source==='practice'));
});

test('adaptive Hard fraction fallback does not masquerade as Hard evidence or crash practice', () => {
  const {page,get,run,storage}=quiz('MULT');
  // Qualifying evidence at the two lower levels, from real generators.
  run(`for (const level of ['EASY','MEDIUM']) {
    for(let i=0;i<5;i++){
      const subtype=(level==='EASY'?['identify','equivalent','compare','simplify']:['addSame','subSame','addDiff','subDiff','compare'])[i%(level==='EASY'?4:5)];
      quizAssessment.record({matchId:'seed-'+level,playerId:'player-1',name:'Learner',mode:'FRAC',questionNumber:i+1,
        meta:{topic:'FRAC',subtype,difficulty:level,learningObjective:'Test',answerFormat:'mcq'},
        prompt:'Example',chosen:'1/2',correct:'1/2',isCorrect:true,seconds:2,hintShown:false});
    }
  }`);
  page.AdvancedFractionEngine=undefined;
  get('practiceBtn').click();
  get('practiceLearner').value='player-1';
  get('practiceTopic').value='FRAC';
  get('practiceLevel').value='ADAPTIVE';
  get('practiceStart').click();
  const q=run('practiceController.currentQuestion()');
  assert.equal(q.meta.difficulty,'MEDIUM');
  assert.match(get('practiceObjective').textContent,/unavailable/i);
  get('practiceChoices').children[q.options.indexOf(q.correct)].onclick();
  assert.equal(progressRows(storage).at(-1).difficulty,'MEDIUM');
});

test('mastery display estimates recent concrete skill evidence without changing historical accuracy', () => {
  const {run,get}=quiz('MULT');
  run(`for(let i=0;i<6;i++) quizAssessment.record({
    matchId:'mastery',playerId:'player-1',name:'Learner',mode:'MULT',questionNumber:i+1,
    meta:{topic:'MULT',subtype:'multiply',difficulty:'EASY',learningObjective:'Multiply',answerFormat:'mcq'},
    prompt:'2 × 3',chosen:i===0?5:6,correct:6,isCorrect:i!==0,seconds:2,hintShown:i===1
  })`);
  const skill=run('quizAssessment.summary()[0].skills[0]');
  assert.equal(skill.attempts,6);
  assert.equal(skill.correct,5);
  assert.equal(skill.mastery.status,'demonstrated');
  assert.equal(skill.mastery.count,5);
  run('renderLearningProgress()');
  assert.match(get('learningProgress').innerHTML,/Demonstrated/i);
});

test('fixed-topic practice ignores Adaptive and records its real level without unrelated-skill warning', () => {
  const {get,run,storage}=quiz('MULT');
  get('practiceBtn').click();
  get('practiceLearner').value='player-1';
  get('practiceTopic').value='MISSING';
  get('practiceLevel').value='ADAPTIVE';
  get('practiceStart').click();
  const q=run('practiceController.currentQuestion()');
  assert.equal(q.meta.difficulty,'MEDIUM');
  assert.doesNotMatch(get('practiceObjective').textContent,/unavailable|Adaptive practice/);
  get('practiceChoices').children[q.options.indexOf(q.correct)].onclick();
  assert.equal(progressRows(storage)[0].difficulty,'MEDIUM');
});

test('adaptive practice starts safely with corrupt learning and does not overwrite it', () => {
  const {get,run,storage}=quiz('MULT','EASY',undefined,{[progressKey]:'broken'});
  get('practiceBtn').click();
  get('practiceLearner').value='player-1';
  get('practiceTopic').value='MONEY';
  get('practiceLevel').value='ADAPTIVE';
  get('practiceStart').click();
  const q=run('practiceController.currentQuestion()');
  assert.equal(q.meta.difficulty,'EASY');
  assert.match(get('practiceObjective').textContent,/Learning records unavailable/);
  get('practiceChoices').children[q.options.indexOf(q.correct)].onclick();
  assert.ok(!get('practiceNext').classList.contains('hidden'));
  assert.equal(storage.get(progressKey),'broken');
});

for (const [level,multiplier] of [['EASY',1],['MEDIUM',1.15],['HARD',1.3]]) {
  test('Time ' + level + ' completes fair rounds, saves difficulty and records learning evidence', () => {
    const {page,get,run,storage,savedGame,history,advance}=quiz('TIME',level);
    const generate=page.generateQuestion;
    let q;
    page.generateQuestion=()=> (q=generate());
    get('startBtn').click();
    const skills=[[],[],[],[]];
    const block=run('qPerPlayer');
    const roundConfig=run('getRoundRobinConfig()');
    assert.equal(block,5);
    assert.equal(roundConfig.rounds,3);
    assert.equal(roundConfig.totalQuestionsPerPlayer,15);
    assert.ok(!get('.working-pad').classList.contains('hidden'));
    for(let r=0;r<3;r++) {
      for(let i=0;i<4;i++) {
        if(r||i) get('proceedBtn').click();
        assert.equal(run('currentPlayerIndex'),i);
        const turn=[];
        for(let n=0;n<block;n++) {
          assert.equal(q.meta.topic,'TIME');
          assert.equal(q.meta.difficulty,level);
          assert.equal(q.options.length,4);
          assert.ok(q.questionText.length>0);
          turn.push(q.meta.subtype);
          if(!r&&!i&&!n) {
            assert.equal(page.getScoreMultiplier(q),multiplier);
            page.saveGameState();
            const resumed=quiz('TIME','EASY',savedGame(),Object.fromEntries(storage));
            resumed.get('startBtn').click();
            resumed.get('proceedBtn').click();
            assert.equal(resumed.run('timeLevel'),level);
            assert.equal(resumed.page.generateQuestion().meta.subtype,q.meta.subtype);
          }
          get('choices').children[q.options.indexOf(q.correct)].onclick();
          const state=savedGame();
          assert.equal(state.timeLevel,level);
          assert.equal(state.players[i].score,r*block+n+1);
          advance();
        }
        assert.equal(new Set(turn).size,5);
        skills[i].push(...turn);
        assert.equal(get('finishSummary').classList.contains('hidden'),false);
        get('proceedBtn').click();
      }
    }
    assert.equal(savedGame(),null);
    assert.equal(history().length,1);
    const [match]=history();
    assert.equal(match.config.currentMode,'TIME');
    assert.equal(match.config.timeLevel,level);
    assert.equal(match.config.qPerPlayer,15);
    assert.ok(match.players.every(p=>p.score===15));
    for(const list of skills) assert.deepEqual([...list].sort(),[...skills[0]].sort());
    assert.equal(new Set(skills[0]).size,5);
    const rows=progressRows(storage);
    assert.equal(rows.length,60);
    assert.ok(rows.every(row=>row.topic==='TIME' && row.difficulty===level && row.isCorrect));
    assert.equal(new Set(rows.map(row=>row.playerId)).size,4);
  });
}


test('Time preferences persist independently of Money and Fractions and reject invalid saved level',()=>{
  const {get,run,storage}=quiz('TIME','HARD',undefined,{
    selectedMoneyLevel:'MEDIUM',selectedFractionLevel:'MEDIUM',selectedTimeLevel:'EASY'
  });
  assert.ok(get('mode:TIME').classList.contains('active'));
  assert.ok(get('level:HARD').classList.contains('active'));
  get('startBtn').click();
  assert.equal(run('timeLevel'),'HARD');
  assert.equal(storage.get('selectedTimeLevel'),'HARD');
  assert.equal(storage.get('selectedMoneyLevel'),'MEDIUM');
  assert.equal(storage.get('selectedFractionLevel'),'MEDIUM');
  const second=quiz('MONEY','MEDIUM',undefined,Object.fromEntries(storage));
  second.get('mode:TIME').click();
  assert.ok(second.get('level:HARD').classList.contains('active'));
  second.get('level:EASY').click();
  assert.equal(second.storage.get('selectedTimeLevel'),'EASY');
  second.get('mode:MONEY').click();
  assert.ok(second.get('level:MEDIUM').classList.contains('active'));
  const invalid={...legacyGame(),currentMode:'TIME',timeLevel:'BROKEN'};
  const recovery=quiz('TIME','INVALID',invalid,{selectedTimeLevel:'BROKEN'});
  assert.equal(recovery.page.loadGameState(),false);
  assert.deepEqual(recovery.savedGame(),invalid);
  assert.equal(recovery.run('timeLevel'),'EASY');
});

test('analogue clock shows fractional hour-hand position, minute hand and accessible description; visible diagram is recorded',()=>{
  const {get,run,page,storage}=quiz('TIME','EASY');
  const clock=run("QuizCommon.renderAnalogueClock({hour:7,minute:20})");
  assert.match(clock,/rotate\(220deg\)/);
  assert.match(clock,/rotate\(120deg\)/);
  assert.match(clock,/aria-label="[^"]*Hour hand between 7 and 8[^"]*minute hand points to 4/i);
  const exact=run("QuizCommon.renderAnalogueClock({hour:12,minute:0})");
  assert.match(exact,/rotate\(0deg\)/);
  assert.match(exact,/Hour hand points to 12[^"]*minute hand points to 12/i);
  page.generateQuestion=()=>page.generateTimeQuestion('EASY','readClock');
  get('startBtn').click();
  assert.match(get('fractionHint').innerHTML,/analogue-clock/);
  assert.ok(!get('fractionHint').classList.contains('hidden'));
  get('choices').children[0].onclick();
  const [row]=progressRows(storage);
  assert.equal(row.topic,'TIME');
  assert.equal(row.subtype,'readClock');
  assert.equal(row.hintShown,true);
});

test('Time adaptive practice advances from Easy to Medium and records mastery for observed skills',()=>{
  const {get,run,storage}=quiz('MULT');
  get('practiceBtn').click();
  get('practiceLearner').value='player-1';
  get('practiceTopic').value='TIME';
  get('practiceLevel').value='ADAPTIVE';
  get('practiceStart').click();
  const seen=new Set();
  for(let i=0;i<5;i++){
    const q=run('practiceController.currentQuestion()');
    assert.equal(q.meta.topic,'TIME');
    assert.equal(q.meta.difficulty,'EASY');
    seen.add(q.meta.subtype);
    if(q.visual)assert.match(get('practiceVisual').innerHTML,/analogue-clock/);
    get('practiceChoices').children[q.options.indexOf(q.correct)].onclick();
    get('practiceNext').click();
  }
  assert.equal(seen.size,5);
  assert.equal(run('practiceController.currentQuestion().meta.difficulty'),'MEDIUM');
  assert.equal(run("adaptiveStartLevel(quizAssessment.list(),'player-1','TIME')"),'MEDIUM');
  assert.equal(run("adaptiveStartLevel(quizAssessment.list(),'player-2','TIME')"),'EASY');
  assert.equal(run('quizAssessment.summary()[0].skills.length'),5);
  assert.ok(run('quizAssessment.summary()[0].skills.every(s=>s.mastery.status==="building")'));
  assert.equal(progressRows(storage).length,5);
});

test('Time targeted revision uses the delivered skill and can establish recent mastery without match points',()=>{
  const {get,run,storage,history}=quiz('MULT');
  get('practiceBtn').click();
  get('practiceLearner').value='player-2';
  get('practiceTopic').value='TIME';
  get('practiceLevel').value='HARD';
  get('practiceStart').click();
  const original=run('practiceController.currentQuestion()');
  assert.equal(original.meta.difficulty,'HARD');
  get('practiceChoices').children[original.options.findIndex(v=>v!==original.correct)].onclick();
  get('practiceExit').click();
  get('practiceBtn').click();
  get('practiceLearner').value='player-2';
  get('practiceTopic').value='REVISION';
  get('practiceStart').click();
  for(let i=0;i<5;i++){
    const q=run('practiceController.currentQuestion()');
    assert.equal(q.meta.topic,'TIME');
    assert.equal(q.meta.subtype,original.meta.subtype);
    assert.equal(q.meta.difficulty,'HARD');
    get('practiceChoices').children[q.options.indexOf(q.correct)].onclick();
    get('practiceNext').click();
  }
  const skill=run('quizAssessment.summary()[0].skills[0]');
  assert.equal(skill.attempts,6);
  assert.equal(skill.mastery.status,'demonstrated');
  assert.equal(skill.mastery.correct,5);
  assert.equal(skill.practiceAttempts,6);
  assert.ok(progressRows(storage).every(r=>r.playerId==='player-2'&&r.source==='practice'));
  assert.deepEqual(history(),[]);
});

for (const [level,multiplier] of [['EASY',1],['MEDIUM',1.15],['HARD',1.3]]) {
  test('Measurement ' + level + ' completes fair rounds, saves difficulty and records learning evidence', () => {
    const {page,get,run,storage,savedGame,history,advance}=quiz('MEASUREMENT',level);
    const generate=page.generateQuestion;
    let q;
    page.generateQuestion=()=> (q=generate());
    get('startBtn').click();
    const skills=[[],[],[],[]];
    const block=run('qPerPlayer');
    const roundConfig=run('getRoundRobinConfig()');
    assert.equal(block,5);
    assert.equal(roundConfig.rounds,3);
    assert.equal(roundConfig.totalQuestionsPerPlayer,15);
    assert.ok(!get('.working-pad').classList.contains('hidden'));
    for(let r=0;r<3;r++) {
      for(let i=0;i<4;i++) {
        if(r||i) get('proceedBtn').click();
        assert.equal(run('currentPlayerIndex'),i);
        const turn=[];
        for(let n=0;n<block;n++) {
          assert.equal(q.meta.topic,'MEASUREMENT');
          assert.equal(q.meta.difficulty,level);
          assert.equal(q.options.length,4);
          assert.ok(q.questionText.length>0);
          turn.push(q.meta.subtype);
          if(!r&&!i&&!n) {
            assert.equal(page.getScoreMultiplier(q),multiplier);
            page.saveGameState();
            const resumed=quiz('MEASUREMENT','EASY',savedGame(),Object.fromEntries(storage));
            resumed.get('startBtn').click();
            resumed.get('proceedBtn').click();
            assert.equal(resumed.run('measurementLevel'),level);
            assert.equal(resumed.page.generateQuestion().meta.subtype,q.meta.subtype);
          }
          get('choices').children[q.options.indexOf(q.correct)].onclick();
          const state=savedGame();
          assert.equal(state.measurementLevel,level);
          assert.equal(state.players[i].score,r*block+n+1);
          advance();
        }
        assert.equal(new Set(turn).size,5);
        skills[i].push(...turn);
        assert.equal(get('finishSummary').classList.contains('hidden'),false);
        get('proceedBtn').click();
      }
    }
    assert.equal(savedGame(),null);
    assert.equal(history().length,1);
    const [match]=history();
    assert.equal(match.config.currentMode,'MEASUREMENT');
    assert.equal(match.config.measurementLevel,level);
    assert.equal(match.config.qPerPlayer,15);
    assert.ok(match.players.every(p=>p.score===15));
    for(const list of skills) assert.deepEqual([...list].sort(),[...skills[0]].sort());
    assert.equal(new Set(skills[0]).size,5);
    const rows=progressRows(storage);
    assert.equal(rows.length,60);
    assert.ok(rows.every(row=>row.topic==='MEASUREMENT' && row.difficulty===level && row.isCorrect));
    assert.equal(new Set(rows.map(row=>row.playerId)).size,4);
  });
}


test('Measurement preferences persist independently of Money and Fractions and reject invalid saved level',()=>{
  const {get,run,storage}=quiz('MEASUREMENT','HARD',undefined,{
    selectedMoneyLevel:'MEDIUM',selectedFractionLevel:'MEDIUM',selectedTimeLevel:'MEDIUM',selectedMeasurementLevel:'EASY'
  });
  assert.ok(get('mode:MEASUREMENT').classList.contains('active'));
  assert.ok(get('level:HARD').classList.contains('active'));
  get('startBtn').click();
  assert.equal(run('measurementLevel'),'HARD');
  assert.equal(storage.get('selectedMeasurementLevel'),'HARD');
  assert.equal(storage.get('selectedMoneyLevel'),'MEDIUM');
  assert.equal(storage.get('selectedFractionLevel'),'MEDIUM');
  assert.equal(storage.get('selectedTimeLevel'),'MEDIUM');
  const second=quiz('MONEY','MEDIUM',undefined,Object.fromEntries(storage));
  second.get('mode:MEASUREMENT').click();
  assert.ok(second.get('level:HARD').classList.contains('active'));
  second.get('level:EASY').click();
  assert.equal(second.storage.get('selectedMeasurementLevel'),'EASY');
  second.get('mode:MONEY').click();
  assert.ok(second.get('level:MEDIUM').classList.contains('active'));
  const invalid={...legacyGame(),currentMode:'MEASUREMENT',measurementLevel:'BROKEN'};
  const recovery=quiz('MEASUREMENT','INVALID',invalid,{selectedMeasurementLevel:'BROKEN'});
  assert.equal(recovery.page.loadGameState(),false);
  assert.deepEqual(recovery.savedGame(),invalid);
  assert.equal(recovery.run('measurementLevel'),'EASY');
});

test('Measurement adaptive practice advances from Easy to Medium and records mastery for observed skills',()=>{
  const {get,run,storage}=quiz('MULT');
  get('practiceBtn').click();
  get('practiceLearner').value='player-1';
  get('practiceTopic').value='MEASUREMENT';
  get('practiceLevel').value='ADAPTIVE';
  get('practiceStart').click();
  const seen=new Set();
  for(let i=0;i<5;i++){
    const q=run('practiceController.currentQuestion()');
    assert.equal(q.meta.topic,'MEASUREMENT');
    assert.equal(q.meta.difficulty,'EASY');
    seen.add(q.meta.subtype);
    get('practiceChoices').children[q.options.indexOf(q.correct)].onclick();
    get('practiceNext').click();
  }
  assert.equal(seen.size,5);
  assert.equal(run('practiceController.currentQuestion().meta.difficulty'),'MEDIUM');
  assert.equal(run("adaptiveStartLevel(quizAssessment.list(),'player-1','MEASUREMENT')"),'MEDIUM');
  assert.equal(run("adaptiveStartLevel(quizAssessment.list(),'player-2','MEASUREMENT')"),'EASY');
  assert.equal(run('quizAssessment.summary()[0].skills.length'),5);
  assert.ok(run('quizAssessment.summary()[0].skills.every(s=>s.mastery.status==="building")'));
  assert.equal(progressRows(storage).length,5);
});

test('Measurement targeted revision uses the delivered skill and can establish recent mastery without match points',()=>{
  const {get,run,storage,history}=quiz('MULT');
  get('practiceBtn').click();
  get('practiceLearner').value='player-2';
  get('practiceTopic').value='MEASUREMENT';
  get('practiceLevel').value='HARD';
  get('practiceStart').click();
  const original=run('practiceController.currentQuestion()');
  assert.equal(original.meta.difficulty,'HARD');
  get('practiceChoices').children[original.options.findIndex(v=>v!==original.correct)].onclick();
  get('practiceExit').click();
  get('practiceBtn').click();
  get('practiceLearner').value='player-2';
  get('practiceTopic').value='REVISION';
  get('practiceStart').click();
  for(let i=0;i<5;i++){
    const q=run('practiceController.currentQuestion()');
    assert.equal(q.meta.topic,'MEASUREMENT');
    assert.equal(q.meta.subtype,original.meta.subtype);
    assert.equal(q.meta.difficulty,'HARD');
    get('practiceChoices').children[q.options.indexOf(q.correct)].onclick();
    get('practiceNext').click();
  }
  const skill=run('quizAssessment.summary()[0].skills[0]');
  assert.equal(skill.attempts,6);
  assert.equal(skill.mastery.status,'demonstrated');
  assert.equal(skill.mastery.correct,5);
  assert.equal(skill.practiceAttempts,6);
  assert.ok(progressRows(storage).every(r=>r.playerId==='player-2'&&r.source==='practice'));
  assert.deepEqual(history(),[]);
});

test('Measurement adaptive reaches Hard across reload, demotes after weak evidence and remains isolated by learner and topic',()=>{
  const first=quiz('MULT');
  function start({get}) {
    get('practiceBtn').click();
    get('practiceLearner').value='player-1';
    get('practiceTopic').value='MEASUREMENT';
    get('practiceLevel').value='ADAPTIVE';
    get('practiceStart').click();
  }
  function block({get,run},level,correct){
    const skills=new Set();
    for(let i=0;i<5;i++){
      const q=run('practiceController.currentQuestion()');
      assert.equal(q.meta.difficulty,level);
      skills.add(q.meta.subtype);
      get('practiceChoices').children[q.options.findIndex(v=>correct?v===q.correct:v!==q.correct)].onclick();
      get('practiceNext').click();
    }
    assert.equal(skills.size,5);
  }
  start(first);
  block(first,'EASY',true);
  block(first,'MEDIUM',true);
  const next=quiz('MULT','EASY',undefined,Object.fromEntries(first.storage));
  start(next);
  block(next,'HARD',false);
  block(next,'MEDIUM',false);
  assert.equal(next.run("adaptiveStartLevel(quizAssessment.list(),'player-1','MEASUREMENT')"),'EASY');
  for(const topic of ['TIME','MONEY'])assert.equal(next.run("adaptiveStartLevel(quizAssessment.list(),'player-1','"+topic+"')"),'EASY');
  assert.equal(next.run("adaptiveStartLevel(quizAssessment.list(),'player-2','MEASUREMENT')"),'EASY');
  assert.equal(next.savedGame(),null);
  assert.deepEqual(next.history(),[]);
});
