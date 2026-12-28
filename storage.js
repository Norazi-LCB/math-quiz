// Look up the storage object at the point of use. Browsers may deny access
// to localStorage itself, and only some reads have a recovery path.
function createQuizStorage(getStorage, { STATE_KEY, HISTORY_KEY }) {
  const modeKey = 'selectedMode';
  const levelKey = 'selectedFractionLevel';

  function readSetup(params, currentMode) {
    const modeOverride = (params.get('mode') || '').toUpperCase();
    const levelOverride = (params.get('level') || '').toUpperCase();
    const savedMode = getStorage().getItem(modeKey);
    return { mode: modeOverride || savedMode || currentMode, levelOverride };
  }

  // Level is read only when setup initially opens in fraction mode.
  function readLevel(override, currentLevel) {
    const savedLevel = getStorage().getItem(levelKey);
    return override || savedLevel || currentLevel;
  }

  function saveMode(mode) { getStorage().setItem(modeKey, mode); }
  function saveLevel(level) { getStorage().setItem(levelKey, level); }

  function saveGame({ currentMode, fractionLevel, currentPlayerIndex, qPerPlayer, matchId, players }) {
    const game = {
      currentMode, fractionLevel, currentPlayerIndex, qPerPlayer, matchId,
      players: players.map(p => ({
        name: p.name,
        score: p.score,
        questionsDone: p.questionsDone,
        totalTime: p.totalTime,
        points: p.points,
        correctStreak: p.correctStreak,
        targetQuestions: p.targetQuestions,
        maxQuestions: p.maxQuestions
      }))
    };
    getStorage().setItem(STATE_KEY, JSON.stringify(game));
  }

  function recoverGame(applyGame, reportError) {
    try {
      const raw = getStorage().getItem(STATE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      // Validate before applying any part of the snapshot to the live game.
      if (!Array.isArray(saved?.players) || !saved.players.length ||
          !saved.players.every(p => typeof p?.name === 'string') ||
          !Number.isInteger(saved.currentPlayerIndex) || saved.currentPlayerIndex < 0 ||
          saved.currentPlayerIndex >= saved.players.length) {
        throw new TypeError('Invalid saved roster or current player');
      }
      applyGame({
        currentMode: saved.currentMode || 'MULT',
        fractionLevel: saved.fractionLevel || 'EASY',
        currentPlayerIndex: saved.currentPlayerIndex,
        qPerPlayer: saved.qPerPlayer,
        matchId: saved.matchId,
        players: saved.players
      });
      return true;
    } catch (error) {
      reportError(error);
      return false;
    }
  }

  function clearGame() { getStorage().removeItem(STATE_KEY); }

  function readHistory() { return getStorage().getItem(HISTORY_KEY); }
  function writeHistory(history) { getStorage().setItem(HISTORY_KEY, JSON.stringify(history)); }
  function clearHistory() { getStorage().removeItem(HISTORY_KEY); }

  return {
    readSetup, readLevel, saveMode, saveLevel, saveGame, recoverGame, clearGame,
    readHistory, writeHistory, clearHistory
  };
}
