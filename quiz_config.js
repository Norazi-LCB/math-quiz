// Classic script bindings keep the existing page and test configuration semantics.
const GAME_CONFIG = {
  // Keep IDs with their players when renaming or reordering the roster.
  players: [
    { id: "player-1", name: "Nur Adiva" },
    { id: "player-2", name: "Nur Ayaana" },
    { id: "player-3", name: "Nur Azim" },
    { id: "player-4", name: "Nur Auliya" }
  ],

  // Times tables for first factor
  baseTables: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  otherMin: 1,
  otherMax: 12,
  defaultQuestionsPerPlayer: 7,
  historyLimit: 10,
  showLiveTimer: true,
  autoAdvanceDelayMs: 1600 // after feedback
};

const FRACTION_LEVEL_CONFIG = {
  EASY: { enabled: true, scoreMultiplier: 1.0, persistentHint: true },
  MEDIUM: { enabled: true, scoreMultiplier: 1.15, persistentHint: false },
  HARD: { enabled: true, scoreMultiplier: 1.3, persistentHint: false }
};

const HARD_FRAC_CONFIG = {
  rounds: 3,
  questionsPerRound: 3,
  get totalQuestionsPerPlayer() {
    return this.rounds * this.questionsPerRound;
  }
};

const TOPIC_MIXED_CONFIG = {
  rounds: 3,
  questionsPerRound: 5,
  get totalQuestionsPerPlayer() {
    return this.rounds * this.questionsPerRound;
  }
};
