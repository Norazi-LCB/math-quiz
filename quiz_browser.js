// Browser entry point. Keep classic script bindings live for existing callers.
// Resolve Math.random at draw time so browser overrides still apply after startup.
const questionTools = { random: () => Math.random(), shuffle };
const numericTools = createNumericQuestionTools(questionTools);
const topicQuestions = createTopicQuestions(questionTools, numericTools);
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
  INTEGER_ORDER: () => generateIntegerOrderQuestion()
});

function nextMixedTopic() { return questionRegistry.nextMixedTopic(); }
function nextAlgebraTopic() { return questionRegistry.nextAlgebraTopic(); }
function generateQuestion() { return questionRegistry.generate(currentMode); }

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

// ===========================================

const setupDiv = document.getElementById('setup');
const gameDiv = document.getElementById('game');
const resultsDiv = document.getElementById('results');
const leaderboardDiv = document.getElementById('leaderboard');

const startBtn = document.getElementById('startBtn');
const HISTORY_KEY = QuizCommon.HISTORY_KEY;
const quizStorage = createQuizStorage(() => localStorage, QuizCommon);
const quizHistory = createQuizHistory(quizStorage, QuizSession, {
  now: () => new Date(),
  random: () => Math.random()
});

startBtn.addEventListener('click', event => {
  // If Hard fractions selected, persist selection but run inline (no redirect)
  if (currentMode === 'FRAC' && fractionLevel === 'HARD') {
    quizStorage.saveMode('FRAC');
    quizStorage.saveLevel('HARD');
    // continue — the init/start flow will start the game inline
  }
}, true);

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
let questionStartTime = null;
let timerInterval = null;
let matchId = null; // simple random id per session

let currentMode = "MULT"; // "MULT", "ADD", "SUB", "DIV", "TOPIC_MIXED", "FRAC"
let fractionLevel = "EASY";

const quizView = createQuizView(
  {
    document, setupDiv, gameDiv, resultsDiv, startBtn, scoreboardEl, questionTextEl, timerDisplay,
    choicesDiv, feedbackEl, proceedBtn, winnerBannerEl, resultsTable,
    workingPadToggleEl, workingPadPanelEl, workingPadInputEl
  },
  {
    requestFrame: callback => requestAnimationFrame(callback),
    scoreboardRound: QuizSession.scoreboardRound,
    fracToHTML, renderFractionPie, renderComparePies, parseFracVal, gcd
  }
);

function clearWorkingPad() { quizView.clearWorkingPad(); }
function setWorkingPadOpen(open) { quizView.setWorkingPadOpen(open); }
function updateWorkingPadVisibility(show) { quizView.updateWorkingPadVisibility(show); }

// Wire up working pad controls
if (workingPadToggleEl) {
  workingPadToggleEl.addEventListener('click', () => {
    const isHidden = workingPadPanelEl ? workingPadPanelEl.classList.contains('hidden') : true;
    setWorkingPadOpen(isHidden);
  });
}
if (workingPadClearEl) {
  workingPadClearEl.addEventListener('click', () => clearWorkingPad());
}

// ==== Audio for competition vibes ====
let audioCtx = null;
function ensureAudioContext() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
}
function playBeepCorrect() {
  ensureAudioContext();
  if (!audioCtx) return;
  const duration = 0.18;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.frequency.value = 880;
  osc.type = 'sine';
  gain.gain.setValueAtTime(0.0, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.4, audioCtx.currentTime + 0.01);
  gain.gain.linearRampToValueAtTime(0.0, audioCtx.currentTime + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration + 0.02);
}
function playBeepWrong() {
  ensureAudioContext();
  if (!audioCtx) return;
  const duration = 0.25;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.frequency.value = 220;
  osc.type = 'square';
  gain.gain.setValueAtTime(0.0, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.5, audioCtx.currentTime + 0.01);
  gain.gain.linearRampToValueAtTime(0.0, audioCtx.currentTime + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration + 0.02);
}

// ==== Utils ====
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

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
function generateFractionQuestion(level) {
  // Delegate to the advanced engine for HARD level when available
  if (level === "HARD") {
    if (window.AdvancedFractionEngine && typeof window.AdvancedFractionEngine.generateQuestion === 'function') {
      try {
        return window.AdvancedFractionEngine.generateQuestion();
      } catch (e) {
        // A thrown error historically reaches Easy. A missing engine uses Medium.
        console.error('AdvancedFractionEngine failed, falling back:', e);
      }
    } else {
      console.warn('AdvancedFractionEngine not loaded; falling back to medium fraction generator.');
      return generateMediumFractionQuestion();
    }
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

function startTimer() {
  quizView.showTime(GAME_CONFIG.showLiveTimer ? 0 : null);
  questionStartTime = performance.now();
  if (timerInterval) clearInterval(timerInterval);
  if (GAME_CONFIG.showLiveTimer) {
    timerInterval = setInterval(() => {
      const elapsed = (performance.now() - questionStartTime) / 1000;
      quizView.showTime(elapsed);
    }, 100);
  }
}

function stopTimer() {
  if (!questionStartTime) return 0;
  const elapsed = (performance.now() - questionStartTime) / 1000;
  clearInterval(timerInterval);
  timerInterval = null;
  questionStartTime = null;
  return elapsed;
}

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

  // Highlight the first unfinished player in turn order, independent of rank.
  const activeIndex = getNextPlayerIndex(0);
  const currentPlayer = activeIndex === null ? null : players[activeIndex];

  quizView.renderScoreboard(sorted, currentPlayer, p => ({
    target: getPlayerTargetQuestions(p),
    roundInfo: getRoundRobinInfo(p),
    maxQuestions: p.maxQuestions ?? getRoundRobinConfig()?.totalQuestionsPerPlayer
  }));
}

function showQuestion() {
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
  quizView.renderQuestion(q, currentMode === 'FRAC', isHardFracMode(), chosen => {
    const timeTaken = stopTimer();
    handleAnswer(current, chosen, q.correct, timeTaken, q);
  });
  startTimer();
}

function getScoreMultiplier() {
  return QuizSession.scoreMultiplier(currentMode, fractionLevel, FRACTION_LEVEL_CONFIG);
}

function advanceQuestion() {
  quizView.setInputDisabled(false);
  showQuestion();
}

function handleAnswer(player, chosen, correct, timeTaken, q) {
  quizView.disableAnswers();
  const multiplier = getScoreMultiplier();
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
  saveGameState();
  if (advanceDelay !== null) setTimeout(advanceQuestion, advanceDelay);
}

function endGame() {
  quizView.showResults();
  clearGameState();
  const ranked = QuizSession.rankPlayers(players);
  quizView.renderResults(ranked);
  saveSessionToHistory(ranked);
}

function saveGameState() {
  quizStorage.saveGame({ currentMode, fractionLevel, currentPlayerIndex, qPerPlayer, matchId, players });
}

function loadGameState() {
  return quizStorage.recoverGame(saved => {
    // Restore the header before deriving the round plan and replacing the roster.
    currentMode = saved.currentMode;
    fractionLevel = saved.fractionLevel;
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
    config: GAME_CONFIG, roundConfig: getRoundRobinConfig(), qPerPlayer, currentMode, fractionLevel
  });
}

function loadLeaderboard() {
  const list = quizHistory.leaderboard(quizHistory.readMatches());

  adminView.renderLeaderboard(list);
}

// ====== Init ======
(function init() {
  quizView.renderOrder(GAME_CONFIG.players);
  if (loadGameState()) {
    const newGameBtn = quizView.showResume();
    newGameBtn.addEventListener('click', () => {
      clearGameState();
      quizView.showStart();
      newGameBtn.remove();
      // Reload or reset
      location.reload();
    });
    startBtn.parentNode.appendChild(newGameBtn);
  } else {
    quizView.showStart();
  }

  startBtn.addEventListener('click', () => {
    if (loadGameState()) {
      // Resume game
      quizView.showGame();
      showPlayerReady();
    } else {
      // New game
      qPerPlayer = QuizSession.blockSize(getRoundRobinConfig(), GAME_CONFIG.defaultQuestionsPerPlayer);
      initPlayersFromConfig();

      if (players.length === 0) {
        alert("No players defined in config.");
        return;
      }

      quizView.showGame();
      currentPlayerIndex = 0;
      matchId = null;
      showQuestion();
    }
  });

  showLeaderboardBtn.addEventListener('click', () => {
    loadLeaderboard();
    adminView.showLeaderboard();
  });

  // Restore saved mode, optionally overridden by URL query params
  const params = new URLSearchParams(location.search);
  const setupChoice = quizStorage.readSetup(params, currentMode);
  currentMode = setupChoice.mode;
  quizView.markSelection('mode', currentMode);

  // Mode listeners
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      quizView.selectButton('mode', btn);
      currentMode = btn.dataset.mode;
      quizStorage.saveMode(currentMode);

      // Handle level sub-selector
      quizView.showLevels(currentMode === "FRAC");
      if (currentMode === "FRAC") {
        // Auto-select Easy if none selected
        if (!fractionLevel) fractionLevel = "EASY";
        quizView.markSelection('level', fractionLevel);
      }
    });
  });

  // Level listeners
  document.querySelectorAll('.level-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      quizView.selectButton('level', btn);
      fractionLevel = btn.dataset.level;
      quizStorage.saveLevel(fractionLevel);
    });
  });

  // Initialize display for saved settings
  if (currentMode === "FRAC") {
    quizView.showLevels(true);
    fractionLevel = quizStorage.readLevel(setupChoice.levelOverride, fractionLevel);
    quizView.markSelection('level', fractionLevel);
  }
})();

// start button handler is set up inside `init()` to ensure proper new/resume behavior

proceedBtn.addEventListener('click', () => {
  if (!document.getElementById('finishSummary').classList.contains('hidden')) {
    quizView.hideSummary();

    const { nextIndex, targets } = QuizSession.advanceTurn(
      players, currentPlayerIndex, getRoundRobinConfig(), qPerPlayer
    );
    if (targets) {
      players.forEach((p, i) => { p.targetQuestions = targets[i]; });
      // Existing saves contain the new targets with the previous player's index.
      saveGameState();
    }

    if (nextIndex === null) {
      endGame();
      return;
    }
    currentPlayerIndex = nextIndex;
    showPlayerReady();
  } else {
    showQuestion();
  }
});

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
    newestFirst: quizHistory.newestFirst,
    playerStats: quizHistory.playerStats,
    playerMetrics: quizHistory.playerMetrics,
    formatDate: timestamp => new Date(timestamp).toLocaleString()
  }
);

document.getElementById('adminBtn').addEventListener('click', () => {
  adminView.promptPassword();
});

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
  });
});

function renderAdminDashboard() {
  const history = quizHistory.readAdminMatches();
  renderMatchHistoryTable(history);
  renderPlayerStatsTable(history);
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

document.getElementById('clearHistoryBtn').addEventListener('click', () => {
  if (confirm("Are you sure you want to delete all history? This cannot be undone.")) {
    quizStorage.clearHistory();
    alert("History cleared.");
    renderAdminDashboard();
    loadLeaderboard();
  }
});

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
function showChalkboardModal(q, onNext) {
  return solutionView.showChalkboardModal(q, onNext);
}
