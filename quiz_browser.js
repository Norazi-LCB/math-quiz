// Browser entry point. Keep classic script bindings live for existing callers.
// Resolve Math.random at draw time so browser overrides still apply after startup.
const questionTools = { random: () => Math.random(), shuffle };
const numericTools = createNumericQuestionTools(questionTools);
const topicQuestions = createTopicQuestions(questionTools, numericTools);
const moneyQuestions = createMoneyQuestions(questionTools, numericTools);
const timeQuestions = createTimeQuestions(questionTools, numericTools);
const measurementQuestions = createMeasurementQuestions(questionTools, numericTools);
const algebraQuestions = createAlgebraQuestions(questionTools, numericTools);
const easyFractionQuestions = createEasyFractionQuestions(questionTools, fmtFrac);
const mediumFractionQuestions = createMediumFractionQuestions(questionTools, {
  fmtFrac, fmtMixedHTML, lcm, makeFracDistractors, makeMediumDiffFracOptions,
  buildSameDenomSolution, buildDiffDenomSolution, buildCompareSolution, buildMixedToImproperSolution
});
const questionRegistry = createQuestionRegistry(questionTools, {
  ...createArithmeticQuestions(questionTools, GAME_CONFIG),
  MISSING: createMissingQuestion(questionTools, GAME_CONFIG),
  FRAC: () => generateFractionQuestion(fractionLevel),
  DECIMAL: () => generateDecimalQuestion(),
  PERCENT: () => generatePercentQuestion(),
  RATIO: () => generateRatioQuestion(),
  ALGEBRA: () => generateAlgebraQuestion(),
  INTEGER_ORDER: () => generateIntegerOrderQuestion(),
  MONEY: turn => generateMoneyQuestion(moneyLevel, turn && questionRegistry.matchTopic(moneyQuestions.subtypes(moneyLevel), turn)),
  TIME: turn => generateTimeQuestion(timeLevel, turn && questionRegistry.matchTopic(timeQuestions.subtypes(timeLevel), turn)),
  MEASUREMENT: turn => generateMeasurementQuestion(measurementLevel, turn && questionRegistry.matchTopic(measurementQuestions.subtypes(measurementLevel), turn))
});

function generateMoneyQuestion(level = moneyLevel, subtype) { return moneyQuestions.generate(level, subtype); }
function generateTimeQuestion(level = timeLevel, subtype) { return timeQuestions.generate(level, subtype); }
function generateMeasurementQuestion(level = measurementLevel, subtype) { return measurementQuestions.generate(level, subtype); }

function nextMixedTopic() { return questionRegistry.nextMixedTopic(); }
function nextAlgebraTopic() { return questionRegistry.nextAlgebraTopic(); }
function generateQuestion() {
  const player = players[currentPlayerIndex];
  return questionRegistry.generate(currentMode, player && {
    matchId, seat: currentPlayerIndex, done: player.questionsDone,
    block: QuizSession.blockSize(getRoundRobinConfig(), GAME_CONFIG.defaultQuestionsPerPlayer)
  });
}

function isHardFracMode() {
  return QuizSession.isHardFraction(currentMode, fractionLevel);
}

function getRoundRobinConfig() {
  return QuizSession.roundConfig(currentMode, fractionLevel, HARD_FRAC_CONFIG, TOPIC_MIXED_CONFIG);
}

function isRoundRobinMode() {
  return getRoundRobinConfig() !== null;
}

function getHardFracQuestionsPerRound() {
  return isHardFracMode() ? HARD_FRAC_CONFIG.questionsPerRound : qPerPlayer;
}

function getHardFracTotalRounds() {
  return HARD_FRAC_CONFIG.rounds;
}

// Bind browser dependencies after the quiz controls have been parsed.

const setupDiv = document.getElementById('setup');
const gameDiv = document.getElementById('game');
const resultsDiv = document.getElementById('results');
const leaderboardDiv = document.getElementById('leaderboard');

const startBtn = document.getElementById('startBtn');
const HISTORY_KEY = QuizCommon.HISTORY_KEY;
const quizStorage = createQuizStorage(() => localStorage, QuizCommon);
const quizAssessment = createQuizAssessment(quizStorage, { now: () => new Date() });
const quizHistory = createQuizHistory(quizStorage, QuizSession, {
  now: () => new Date(),
  random: () => Math.random(),
  roster: GAME_CONFIG.players
});

const scoreboardEl = document.getElementById('scoreboard');
const currentPlayerNameEl = document.getElementById('currentPlayerName');
const questionTextEl = document.getElementById('questionText');
const timerDisplay = document.getElementById('timerDisplay');
const choicesDiv = document.getElementById('choices');
const feedbackEl = document.getElementById('feedback');
const proceedBtn = document.getElementById('proceedBtn');

const winnerBannerEl = document.getElementById('winnerBanner');
const resultsTable = document.getElementById('resultsTable');
const showLeaderboardBtn = document.getElementById('showLeaderboardBtn');
const historyList = document.getElementById('historyList');
const workingPadToggleEl = document.getElementById('workingPadToggle');
const workingPadPanelEl = document.getElementById('workingPadPanel');
const workingPadInputEl = document.getElementById('workingPadInput');
const workingPadClearEl = document.getElementById('workingPadClear');

let players = [];
let qPerPlayer = GAME_CONFIG.defaultQuestionsPerPlayer;
let currentPlayerIndex = 0;
let questionToken = null;
let matchId = null; // simple random id per session

let currentMode = "MULT"; // "MULT", "ADD", "SUB", "DIV", "TOPIC_MIXED", "FRAC"
let fractionLevel = "EASY";
let moneyLevel = "EASY";
let timeLevel = "EASY";
let measurementLevel = "EASY";

// New three-level topics have independent preferences. The legacy fraction
// path stays separate because its setup/resume behavior predates these modes.
const topicLevelSettings = new Map([
  ['MONEY', {get:()=>moneyLevel,set:level=>{moneyLevel=level},read:quizStorage.readMoneyLevel,save:quizStorage.saveMoneyLevel}],
  ['TIME', {get:()=>timeLevel,set:level=>{timeLevel=level},read:quizStorage.readTimeLevel,save:quizStorage.saveTimeLevel}],
  ['MEASUREMENT', {get:()=>measurementLevel,set:level=>{measurementLevel=level},read:quizStorage.readMeasurementLevel,save:quizStorage.saveMeasurementLevel}]
]);
function selectTopicLevel(setting, override='') {
  const fallback=PRACTICE_LEVELS.includes(override)?override:setting.get();
  setting.set(tryStorage(()=>setting.read(override,setting.get()),fallback));
  quizView.markSelection('level',setting.get());
}

const quizView = createQuizView(
  {
    document, setupDiv, gameDiv, resultsDiv, startBtn, scoreboardEl, questionTextEl, timerDisplay,
    choicesDiv, feedbackEl, proceedBtn, winnerBannerEl, resultsTable,
    workingPadToggleEl, workingPadPanelEl, workingPadInputEl
  },
  {
    requestFrame: callback => requestAnimationFrame(callback),
    scoreboardRound: QuizSession.scoreboardRound,
    escapeHtml: QuizCommon.escapeHtml,
    fracToHTML, renderFractionPie, renderComparePies, renderAnalogueClock: QuizCommon.renderAnalogueClock, parseFracVal, gcd
  }
);

function clearWorkingPad() { quizView.clearWorkingPad(); }
function setWorkingPadOpen(open) { quizView.setWorkingPadOpen(open); }
function updateWorkingPadVisibility(show) { quizView.updateWorkingPadVisibility(show); }

// Existing browser callers use these names directly.
function ensureAudioContext() { QuizCommon.ensureAudioContext(); }
function playBeepCorrect() { QuizCommon.playBeepCorrect(); }
function playBeepWrong() { QuizCommon.playBeepWrong(); }
function shuffle(array, random) { return QuizCommon.shuffle(array, random); }

function initPlayersFromConfig() {
  players = QuizSession.createPlayers(GAME_CONFIG.players || [], getRoundRobinConfig(), qPerPlayer);
}

function getPlayerTargetQuestions(player) {
  return QuizSession.targetQuestions(player, qPerPlayer);
}

function getRoundRobinInfo(player) {
  return QuizSession.roundInfo(player, getRoundRobinConfig());
}

function everyoneDone() {
  return QuizSession.everyoneDone(players, qPerPlayer);
}

function fmtFrac(n, d) {
  return window.QuizCommon.fmtFrac(n, d);
}

// Render "n/d" plain strings as stacked HTML fractions
function fmtFracHTML(n, d) {
  return window.QuizCommon.fmtFracHTML(n, d);
}
// Render a mixed number e.g. 2½ as inline HTML
function fmtMixedHTML(whole, num, den) {
  return window.QuizCommon.fmtMixedHTML(whole, num, den);
}
// Convert any "n/d" patterns in a text string to stacked HTML fractions
function fracToHTML(text) {
  return window.QuizCommon.fracToHTML(text);
}

function renderPieDividers(denominator) {
  return window.QuizCommon.renderPieDividers(denominator);
}

function renderFractionPie(numerator, denominator, showLabel = true) {
  return window.QuizCommon.renderFractionPie(numerator, denominator, showLabel);
}

function renderComparePies(aNum, aDen, bNum, bDen) {
  return window.QuizCommon.renderComparePies(aNum, aDen, bNum, bDen);
}

// ===== FRACTION HELPERS =====
function gcd(a, b) { return window.QuizCommon.gcd(a, b); }
function lcm(a, b) { return window.QuizCommon.lcm(a, b); }
// Parse a fraction string like "3/4" or a plain number to a float
function parseFracVal(s) { return window.QuizCommon.parseFracVal(s); }
function simplifyFrac(n, d) { return window.QuizCommon.simplifyFrac(n, d); }

// Build 4 MCQ options around a correct fraction result
// doSimplify=false → keep the answer in its raw LCD form (medium mode)
function makeFracDistractors(correctN, correctD, extraCandidates, doSimplify = true) {
  return window.QuizCommon.makeFracDistractors(correctN, correctD, extraCandidates, doSimplify);
}

// When resN/lcd reduces, the raw form remains an intentional distractor.
function makeMediumDiffFracOptions(resN, lcd, n1, d1, n2, d2) {
  return window.QuizCommon.makeMediumDiffFracOptions(resN, lcd, n1, d1, n2, d2);
}

// ===== SOLUTION BUILDERS =====
// Returns an HTML string showing step-by-step working for wrong-answer feedback.

function buildDiffDenomSolution(n1, d1, n2, d2, lcd, resN, op) {
  return window.QuizCommon.buildDiffDenomSolution(n1, d1, n2, d2, lcd, resN, op);
}

function buildSameDenomSolution(n1, n2, d, op) {
  return window.QuizCommon.buildSameDenomSolution(n1, n2, d, op);
}

function buildCompareSolution(n1, d1, n2, d2) {
  return window.QuizCommon.buildCompareSolution(n1, d1, n2, d2);
}

function buildMixedToImproperSolution(whole, num, den) {
  return window.QuizCommon.buildMixedToImproperSolution(whole, num, den);
}

function generateMediumAddSameQuestion() { return mediumFractionQuestions.generateMediumAddSameQuestion(); }
function generateMediumSubSameQuestion() { return mediumFractionQuestions.generateMediumSubSameQuestion(); }
function generateMediumAddDiffQuestion() { return mediumFractionQuestions.generateMediumAddDiffQuestion(); }
function generateMediumSubDiffQuestion() { return mediumFractionQuestions.generateMediumSubDiffQuestion(); }
function generateMediumCompareQuestion() { return mediumFractionQuestions.generateMediumCompareQuestion(); }
function generateMediumMixedToImproperQuestion() { return mediumFractionQuestions.generateMediumMixedToImproperQuestion(); }
function generateMediumFractionQuestion() { return mediumFractionQuestions.generateMediumFractionQuestion(); }

// Fraction Generators
function generateFractionQuestion(level, subtype) {
  // Delegate to the advanced engine for HARD level when available
  if (level === "HARD") {
    if (window.AdvancedFractionEngine && typeof window.AdvancedFractionEngine.generateQuestion === 'function') {
      try {
        return window.AdvancedFractionEngine.generateQuestion(subtype);
      } catch (e) {
        console.error('AdvancedFractionEngine failed, falling back:', e);
      }
    } else {
      console.warn('AdvancedFractionEngine not loaded; falling back to medium fraction generator.');
    }
    const fallback = generateMediumFractionQuestion();
    fallback.questionText = `Medium fallback (×${FRACTION_LEVEL_CONFIG.MEDIUM.scoreMultiplier})<br>` + fallback.questionText;
    return fallback;
  }

  if (level === "MEDIUM") return generateMediumFractionQuestion();

  return easyFractionQuestions.generate();
}

function generateEasyIdentifyQuestion() { return easyFractionQuestions.generateEasyIdentifyQuestion(); }
function generateEasyEquivalentQuestion() { return easyFractionQuestions.generateEasyEquivalentQuestion(); }
function generateEasyCompareQuestion() { return easyFractionQuestions.generateEasyCompareQuestion(); }
function generateEasySimplifyQuestion() { return easyFractionQuestions.generateEasySimplifyQuestion(); }

function getNextPlayerIndex(startAt) {
  return QuizSession.nextPlayerIndex(players, startAt, qPerPlayer);
}

function createQuestionTimer({ now, schedule, cancel, display }) {
  let started = null;
  let ticker = null;

  // Scoring uses elapsed seconds even when the live display is hidden.
  // A throttled browser can skip ticks, so never count them as elapsed time.
  const elapsed = () => (now() - started) / 1000;

  function start(visible) {
    display(visible ? 0 : null);
    started = now();
    if (ticker !== null) cancel(ticker);
    ticker = visible ? schedule(() => display(elapsed()), 100) : null;
  }

  function stop() {
    if (started === null) return 0;
    const seconds = elapsed();
    if (ticker !== null) cancel(ticker);
    ticker = null;
    started = null;
    return seconds;
  }

  return { start, stop };
}

const questionTimer = createQuestionTimer({
  now: () => performance.now(),
  schedule: (fn, ms) => setInterval(fn, ms),
  cancel: id => clearInterval(id),
  display: quizView.showTime
});

function startTimer() { questionTimer.start(GAME_CONFIG.showLiveTimer); }
function stopTimer() { return questionTimer.stop(); }

function makeNumericMcqOptions(correct, distractors, step = 1) {
  return numericTools.makeNumericMcqOptions(correct, distractors, step);
}
function formatTopicSolution(steps) { return numericTools.formatTopicSolution(steps); }
function formatDecimalHundredths(value) { return topicQuestions.formatDecimalHundredths(value); }
function formatDecimalShiftVisual(decimal, percentage) {
  return topicQuestions.formatDecimalShiftVisual(decimal, percentage);
}
function generateDecimalQuestion() { return topicQuestions.generateDecimalQuestion(); }
function generatePercentQuestion() { return topicQuestions.generatePercentQuestion(); }
function generateRatioQuestion() { return topicQuestions.generateRatioQuestion(); }

function formatSignedInteger(value) { return algebraQuestions.formatSignedInteger(value); }
function generateAlgebraQuestion() { return algebraQuestions.generateAlgebraQuestion(); }
function generateIntegerOrderQuestion() { return algebraQuestions.generateIntegerOrderQuestion(); }

function showPlayerReady() {
  const player = players[currentPlayerIndex];
  quizView.showPlayerReady(player, getRoundRobinInfo(player));
}

function renderScoreboard() {
  const sorted = QuizSession.rankPlayers(players);

  // A resumed turn may start anywhere in the roster.
  const activeIndex = getNextPlayerIndex(currentPlayerIndex);
  const currentPlayer = activeIndex === null ? null : players[activeIndex];

  quizView.renderScoreboard(sorted, currentPlayer, p => ({
    target: getPlayerTargetQuestions(p),
    roundInfo: getRoundRobinInfo(p),
    maxQuestions: p.maxQuestions ?? getRoundRobinConfig()?.totalQuestionsPerPlayer
  }));
}

function showQuestion() {
  questionToken = {};
  const player = players[currentPlayerIndex];

  if (QuizSession.turnComplete(player, qPerPlayer)) {
    const config = getRoundRobinConfig();
    const summary = QuizSession.turnSummary(players, currentPlayerIndex, config, qPerPlayer);
    const nextPlayer = summary.nextIndex === null ? null : players[summary.nextIndex];
    quizView.showSummary(player, nextPlayer, config, summary);
    return;
  }

  renderScoreboard();

  const current = players[currentPlayerIndex];
  const roundInfo = getRoundRobinInfo(current);

  quizView.showQuestionScreen(roundInfo, GAME_CONFIG.showLiveTimer);
  const q = generateQuestion();
  const token = questionToken;
  const questionNumber = current.questionsDone + 1;
  const match = matchId;
  quizView.renderQuestion(q, currentMode === 'FRAC', isHardFracMode() || topicLevelSettings.has(currentMode), chosen => {
    if (questionToken !== token || current !== players[currentPlayerIndex] ||
        match !== matchId || current.questionsDone + 1 !== questionNumber) return;
    questionToken = null;
    const timeTaken = stopTimer();
    handleAnswer(current, chosen, q.correct, timeTaken, q);
    recordLearning(current, q, chosen, timeTaken, match, questionNumber);
  });
  startTimer();
}

function getScoreMultiplier(question) {
  const setting=topicLevelSettings.get(currentMode);
  const level = setting ? question?.meta?.difficulty ?? setting.get() : question?.meta?.level ?? fractionLevel;
  return QuizSession.scoreMultiplier(currentMode, level, FRACTION_LEVEL_CONFIG);
}

function advanceQuestion() {
  quizView.setInputDisabled(false);
  showQuestion();
}

// Keep the storage API fallible for callers that need to handle errors.
// At the UI boundary, a failed save should never disable the next turn.
function tryStorage(operation, fallback) {
  try {
    return operation();
  } catch (error) {
    document.getElementById('storageWarning').classList.remove('hidden');
    console.warn('Device storage unavailable', error);
    return fallback;
  }
}

function handleAnswer(player, chosen, correct, timeTaken, q) {
  quizView.disableAnswers();
  const multiplier = getScoreMultiplier(q);
  const outcome = QuizSession.scoreAnswer(player, chosen, correct, timeTaken, multiplier);
  Object.assign(player, outcome.progress);
  const advanceDelay = outcome.isCorrect ? GAME_CONFIG.autoAdvanceDelayMs : null;

  if (outcome.isCorrect) {
    quizView.showCorrect(outcome, multiplier);
    playBeepCorrect();
  } else {
    const isFraction = currentMode === 'FRAC';
    const useBoard = isFraction && (q?.solutionData || Array.isArray(q?.solutionSteps));
    quizView.showIncorrect(chosen, correct, q, isFraction, advanceQuestion, useBoard ? showChalkboardModal : null);
    playBeepWrong();
  }

  renderScoreboard();
  tryStorage(saveGameState);
  if (advanceDelay !== null) setTimeout(advanceQuestion, advanceDelay);
}

function tryLearning(operation, fallback) {
  try { return operation(); }
  catch (error) {
    document.getElementById('learningWarning').classList.remove('hidden');
    console.warn('Learning records unavailable', error);
    return fallback;
  }
}

function recordLearning(player, q, chosen, seconds, match, questionNumber) {
  if (!match || !q?.meta?.topic) return;
  const matches = GAME_CONFIG.players.filter(p => p.name === player.name);
  // Join legacy evidence only when the roster name is unambiguous.
  const playerId = player.id ?? (matches.length === 1 ? matches[0].id : null) ??
    'legacy:' + player.name;
  tryLearning(() => quizAssessment.record({
    matchId: match, playerId, name: player.name, mode: currentMode, questionNumber,
    meta: q.meta, prompt: q.questionText ?? `${q.a} ${q.operator} ${q.b}`,
    chosen, correct: q.correct, isCorrect: chosen === q.correct,
    seconds, hintShown: (currentMode === 'FRAC' || currentMode === 'TIME') && Boolean(q.visual)
  }));
}

function endGame() {
  questionToken = null;
  quizView.showResults();
  tryStorage(clearGameState);
  const ranked = QuizSession.rankPlayers(players);
  quizView.renderResults(ranked);
  try {
    saveSessionToHistory(ranked);
  } catch (error) {
    console.error('Failed to record match', error);
    quizView.showHistoryWarning();
  }
}

function saveGameState() {
  quizStorage.saveGame({ currentMode, fractionLevel, moneyLevel, timeLevel, measurementLevel, currentPlayerIndex, qPerPlayer, matchId, players });
}

function loadGameState() {
  return quizStorage.recoverGame(saved => {
    // Restore the header before deriving the round plan and replacing the roster.
    currentMode = saved.currentMode;
    fractionLevel = saved.fractionLevel;
    if (saved.currentMode === 'MONEY') moneyLevel = saved.moneyLevel;
    if (saved.currentMode === 'TIME') timeLevel = saved.timeLevel;
    if (saved.currentMode === 'MEASUREMENT') measurementLevel = saved.measurementLevel;
    currentPlayerIndex = saved.currentPlayerIndex;
    const roundRobinConfig = getRoundRobinConfig();
    qPerPlayer = QuizSession.blockSize(roundRobinConfig, saved.qPerPlayer);
    matchId = saved.matchId;
    players = QuizSession.restorePlayers(saved.players, roundRobinConfig, qPerPlayer);
  }, error => console.error('Failed to load game state', error));
}

function clearGameState() {
  quizStorage.clearGame();
}

function saveSessionToHistory(rankedPlayers) {
  const identity = quizHistory.identifyMatch(matchId);
  // Keep the assigned ID even if the subsequent storage write fails.
  matchId = identity.id;
  quizHistory.append(identity, rankedPlayers, {
    config: GAME_CONFIG, roundConfig: getRoundRobinConfig(), qPerPlayer, currentMode, fractionLevel, moneyLevel, timeLevel, measurementLevel
  });
}

function loadLeaderboard() {
  const list = quizHistory.leaderboard(quizHistory.readMatches());

  adminView.renderLeaderboard(list);
}

// ===== ADMIN FUNCTIONALITY =====
const adminPanel = document.getElementById('adminPanel');
const passwordModal = document.getElementById('passwordModal');
const adminPasswordInput = document.getElementById('adminPasswordInput');
const submitPasswordBtn = document.getElementById('submitPasswordBtn');
const cancelPasswordBtn = document.getElementById('cancelPasswordBtn');

const adminView = createAdminView(
  { document, historyList, leaderboardDiv, passwordModal, adminPasswordInput, adminPanel },
  {
    rankPlayers: QuizSession.rankPlayers,
    escapeHtml: QuizCommon.escapeHtml,
    newestFirst: quizHistory.newestFirst,
    playerStats: quizHistory.playerStats,
    playerMetrics: quizHistory.playerMetrics,
    formatDate: timestamp => new Date(timestamp).toLocaleString()
  }
);

function checkPassword() {
  const password = adminPasswordInput.value;
  if (password === "6221") {
    adminView.openDashboard();
    renderAdminDashboard();
  } else {
    alert("Incorrect password!");
    adminView.resetPassword();
  }
}

function renderAdminDashboard() {
  const history = quizHistory.readAdminMatches();
  renderMatchHistoryTable(history);
  renderPlayerStatsTable(history);
  renderLearningProgress();
}

function renderLearningProgress() {
  const summary = tryLearning(() => quizAssessment.summary(), null);
  adminView.renderLearningProgress(summary);
}

function showMatchDetails(players) {
  return adminView.showMatchDetails(players);
}

function renderMatchHistoryTable(history) {
  adminView.renderMatchHistoryTable(history);
}

function renderPlayerStatsTable(history) {
  adminView.renderPlayerStatsTable(history);
}

const solutionView = createSolutionView({
  document, workingPadInputEl, simplifyFrac, gcd,
  escapeHtml: value => QuizCommon.escapeHtml(value),
  now: () => Date.now()
});

function smFrac(n, d, color) {
  return solutionView.smFrac(n, d, color);
}
function smPieSVGStr(num, den, r, fillColor, emptyColor, strokeColor) {
  return solutionView.smPieSVGStr(num, den, r, fillColor, emptyColor, strokeColor);
}
function buildConvertArrowSVG(n, d, factor, newN, lcd, color, uid) {
  return solutionView.buildConvertArrowSVG(n, d, factor, newN, lcd, color, uid);
}
function buildSimplifyArrowSVG(resN, lcd, sN, sD, g) {
  return solutionView.buildSimplifyArrowSVG(resN, lcd, sN, sD, g);
}
function buildSmLcdLadder(d1, d2, lcd, color1, color2) {
  return solutionView.buildSmLcdLadder(d1, d2, lcd, color1, color2);
}
function showChalkboardModal(q, onNext, reduction) {
  return solutionView.showChalkboardModal(q, onNext, reduction);
}

function startOrResume() {
  if (loadGameState()) {
    if (!matchId) {
      matchId = quizHistory.identifyMatch().id;
      tryStorage(saveGameState);
    }
    quizView.showGame();
    showPlayerReady();
    return;
  }

  qPerPlayer = QuizSession.blockSize(getRoundRobinConfig(), GAME_CONFIG.defaultQuestionsPerPlayer);
  initPlayersFromConfig();
  if (players.length === 0) {
    alert("No players defined in config.");
    return;
  }

  quizView.showGame();
  currentPlayerIndex = 0;
  matchId = quizHistory.identifyMatch().id;
  showQuestion();
}

function proceedFromSummary() {
  if (!document.getElementById('finishSummary').classList.contains('hidden')) {
    quizView.hideSummary();

    const { nextIndex, targets } = QuizSession.advanceTurn(
      players, currentPlayerIndex, getRoundRobinConfig(), qPerPlayer
    );
    if (targets) {
      players.forEach((p, i) => { p.targetQuestions = targets[i]; });
    }

    if (nextIndex === null) {
      endGame();
      return;
    }
    currentPlayerIndex = nextIndex;
    // A ready screen can be reloaded before the next answer. Save its player
    // and the updated targets together, including handoffs within a round.
    tryStorage(saveGameState);
    showPlayerReady();
  } else {
    showQuestion();
  }
}

function bindWorkingPad() {
  if (workingPadToggleEl) {
    workingPadToggleEl.addEventListener('click', () => {
      const isHidden = workingPadPanelEl ? workingPadPanelEl.classList.contains('hidden') : true;
      setWorkingPadOpen(isHidden);
    });
  }
  if (workingPadClearEl) {
    workingPadClearEl.addEventListener('click', () => clearWorkingPad());
  }
}

function bindSetupChoices() {
  // Restore saved mode, optionally overridden by URL query params
  const params = new URLSearchParams(location.search);
  const setupChoice = tryStorage(() => quizStorage.readSetup(params, currentMode), {
    mode: (params.get('mode') || currentMode).toUpperCase(),
    levelOverride: (params.get('level') || '').toUpperCase()
  });
  currentMode = setupChoice.mode;
  quizView.markSelection('mode', currentMode);

  // Mode listeners
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      quizView.selectButton('mode', btn);
      currentMode = btn.dataset.mode;
      tryStorage(() => quizStorage.saveMode(currentMode));

      // Handle level sub-selector
      quizView.showLevels(currentMode === "FRAC" || topicLevelSettings.has(currentMode));
      if (currentMode === "FRAC") {
        // Auto-select Easy if none selected
        if (!fractionLevel) fractionLevel = "EASY";
        quizView.markSelection('level', fractionLevel);
      } else if (topicLevelSettings.has(currentMode)) {
        selectTopicLevel(topicLevelSettings.get(currentMode));
      }
    });
  });

  // Level listeners
  document.querySelectorAll('.level-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      quizView.selectButton('level', btn);
      if (topicLevelSettings.has(currentMode)) {
        const setting=topicLevelSettings.get(currentMode);
        setting.set(btn.dataset.level);
        tryStorage(() => setting.save(setting.get()));
      } else {
        fractionLevel = btn.dataset.level;
        tryStorage(() => quizStorage.saveLevel(fractionLevel));
      }
    });
  });

  // Initialize display for saved settings
  if (currentMode === "FRAC") {
    quizView.showLevels(true);
    fractionLevel = tryStorage(() => quizStorage.readLevel(setupChoice.levelOverride, fractionLevel),
      setupChoice.levelOverride || fractionLevel);
    quizView.markSelection('level', fractionLevel);
  } else if (topicLevelSettings.has(currentMode)) {
    quizView.showLevels(true);
    selectTopicLevel(topicLevelSettings.get(currentMode),setupChoice.levelOverride);
  }
}

function bindAdminControls() {
  document.getElementById('adminBtn').addEventListener('click', () => {
    adminView.promptPassword();
  });
  submitPasswordBtn.addEventListener('click', checkPassword);

  adminPasswordInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') checkPassword();
  });

  cancelPasswordBtn.addEventListener('click', () => {
    adminView.hidePassword();
  });

  // Tab Switching
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      adminView.selectTab(btn);
      if (btn.dataset.tab === 'tab-learning') renderLearningProgress();
    });
  });

  document.getElementById('clearLearningBtn').addEventListener('click', () => {
    if (!confirm('Clear all learning records on this device? Match history will remain unchanged.')) return;
    if (!tryLearning(() => { quizAssessment.clear(); return true; }, false)) return;
    document.getElementById('learningWarning').classList.add('hidden');
    renderLearningProgress();
  });

  document.getElementById('clearHistoryBtn').addEventListener('click', () => {
    if (confirm("Are you sure you want to delete all history? This cannot be undone.")) {
      if (!tryStorage(() => { quizStorage.clearHistory(); return true; }, false)) return;
      alert("History cleared.");
      renderAdminDashboard();
      loadLeaderboard();
    }
  });
}

function bindResultControls() {
  showLeaderboardBtn.addEventListener('click', () => {
    loadLeaderboard();
    adminView.showLeaderboard();
  });
  document.getElementById('playAgainBtn').addEventListener('click', () => location.reload());
  for (const [button, panel] of [
    ['closeLeaderboardBtn', 'leaderboard'],
    ['closeAdminBtn', 'adminPanel'],
    ['closeMatchDetailsBtn', 'matchDetailsModal']
  ]) {
    document.getElementById(button).addEventListener('click', () => {
      document.getElementById(panel).classList.add('hidden');
    });
  }
}

(function initializeQuiz() {
  // Capture the setup choice before Resume can replace it with the saved mode.
  startBtn.addEventListener('click', () => {
    if (isHardFracMode()) {
      tryStorage(() => quizStorage.saveMode('FRAC'));
      tryStorage(() => quizStorage.saveLevel('HARD'));
    } else if (topicLevelSettings.has(currentMode)) {
      const setting=topicLevelSettings.get(currentMode);
      tryStorage(() => quizStorage.saveMode(currentMode));
      tryStorage(() => setting.save(setting.get()));
    }
  }, true);
  bindWorkingPad();
  quizView.renderOrder(QuizSession.labelRoster(GAME_CONFIG.players));
  if (loadGameState()) {
    const newGameBtn = quizView.showResume();
    newGameBtn.addEventListener('click', () => {
      if (!tryStorage(() => { clearGameState(); return true; }, false)) return;
      quizView.showStart();
      newGameBtn.remove();
      location.reload();
    });
    startBtn.parentNode.appendChild(newGameBtn);
  } else {
    quizView.showStart();
  }

  startBtn.addEventListener('click', startOrResume);
  bindResultControls();
  bindSetupChoices();
  proceedBtn.addEventListener('click', proceedFromSummary);
  bindAdminControls();
})();

// Individual practice uses the same generators but no competitive session state.
const fractionPracticeRoutes={
  EASY:{identify:generateEasyIdentifyQuestion,equivalent:generateEasyEquivalentQuestion,
    compare:generateEasyCompareQuestion,simplify:generateEasySimplifyQuestion},
  MEDIUM:{addSame:generateMediumAddSameQuestion,subSame:generateMediumSubSameQuestion,
    addDiff:generateMediumAddDiffQuestion,subDiff:generateMediumSubDiffQuestion,
    compare:generateMediumCompareQuestion,mixedToImproper:generateMediumMixedToImproperQuestion}
};
const levelledTopicModules = new Map([['MONEY',moneyQuestions],['TIME',timeQuestions],['MEASUREMENT',measurementQuestions]]);
const practiceController = createPracticeController({
  document, roster: QuizSession.createPlayers(GAME_CONFIG.players,null,GAME_CONFIG.defaultQuestionsPerPlayer),
  readAttempts: () => tryLearning(() => quizAssessment.list(),null),
  record: row => tryLearning(() => quizAssessment.record(row),false),
  skillPool: (topic,level) => {
    const module=levelledTopicModules.get(topic);
    if (module) return module.subtypes(level);
    if (level==='HARD') return window.AdvancedFractionEngine?.SUBTYPES || [];
    return Object.keys(fractionPracticeRoutes[level]);
  },
  generate: target => {
    if (target.topic==='FRAC') {
      if (target.difficulty==='HARD') {
        const subtype=window.AdvancedFractionEngine?.SUBTYPES?.includes(target.subtype)?target.subtype:undefined;
        return generateFractionQuestion('HARD',subtype);
      }
      const routes=fractionPracticeRoutes[target.difficulty];
      return routes&&Object.hasOwn(routes,target.subtype)?routes[target.subtype]():generateFractionQuestion(target.difficulty);
    }
    const module=levelledTopicModules.get(target.topic);
    if (module) {
      const subtype=module.subtypes(target.difficulty).includes(target.subtype)?target.subtype:undefined;
      return module.generate(target.difficulty,subtype);
    }
    return questionRegistry.generate(target.topic);
  },
  format: fracToHTML, escapeHtml: QuizCommon.escapeHtml,
  renderVisual: q => {
    const v=q.visual;
    if (!v) return '';
    if (v.kind==='clock') return QuizCommon.renderAnalogueClock(v);
    if (v.kind==='pie'||v.kind==='bar')
      return renderFractionPie(v.numerator,v.denominator,!['identify','simplify','equivalent'].includes(q.meta.subtype));
    if (v.kind==='compareBars'||v.kind==='comparePies')
      return renderComparePies(v.left.numerator,v.left.denominator,v.right.numerator,v.right.denominator);
    return '';
  },
  now: () => performance.now(),
  newId: () => 'practice:'+Date.now()+':'+Math.random().toString(36).slice(2)
});
