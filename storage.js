// Look up the storage object at the point of use. Browsers may deny access
// to localStorage itself, and only some reads have a recovery path.
function createQuizStorage(getStorage, { STATE_KEY, HISTORY_KEY }) {
  const modeKey = 'selectedMode';
  const levelKey = 'selectedFractionLevel';
  const moneyLevelKey = 'selectedMoneyLevel';
  const validMoneyLevel = level => ['EASY','MEDIUM','HARD'].includes(level);
  const learningKey = 'mathQuizLearningV1';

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

  function readMoneyLevel(override, fallback) {
    const saved = getStorage().getItem(moneyLevelKey);
    return [override, saved, fallback].find(validMoneyLevel) || 'EASY';
  }
  function saveMoneyLevel(level) {
    if (!validMoneyLevel(level)) throw new TypeError('Invalid money difficulty');
    getStorage().setItem(moneyLevelKey, level);
  }

  function saveGame({ currentMode, fractionLevel, moneyLevel, currentPlayerIndex, qPerPlayer, matchId, players }) {
    const game = {
      currentMode, fractionLevel, ...(currentMode === 'MONEY' ? { moneyLevel } : {}),
      currentPlayerIndex, qPerPlayer, matchId,
      players: players.map(p => ({
        id: p.id, name: p.name,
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

  const isCount = n => Number.isSafeInteger(n) && n >= 0;

  function validProgress(p) {
    if (typeof p?.name !== 'string' || (p.id != null && (typeof p.id !== 'string' || !p.id))) return false;
    if (![p.score, p.questionsDone, p.points, p.correctStreak].every(isCount) ||
        !Number.isFinite(p.totalTime) || p.totalTime < 0 ||
        p.correctStreak > p.score || p.score > p.questionsDone) return false;
    // Early saves omit the cumulative target and maximum. Preserve an explicit
    // zero target, which can mean this player is sitting out a block.
    if (p.targetQuestions != null && !isCount(p.targetQuestions)) return false;
    if (p.maxQuestions != null && (!isCount(p.maxQuestions) ||
        p.questionsDone > p.maxQuestions || p.targetQuestions > p.maxQuestions)) return false;
    return true;
  }

  function recoverGame(applyGame, reportError) {
    try {
      const raw = getStorage().getItem(STATE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      // Validate before applying any part of the snapshot to the live game.
      if (!Array.isArray(saved?.players) || !saved.players.length ||
          !saved.players.every(validProgress) ||
          !isCount(saved.qPerPlayer) || saved.qPerPlayer === 0 ||
          (saved.matchId != null && typeof saved.matchId !== 'string') ||
          (saved.currentMode === 'MONEY' && !validMoneyLevel(saved.moneyLevel)) ||
          !Number.isInteger(saved.currentPlayerIndex) || saved.currentPlayerIndex < 0 ||
          saved.currentPlayerIndex >= saved.players.length) {
        throw new TypeError('Invalid saved roster or current player');
      }
      const ids = saved.players.map(p => p.id).filter(id => id != null);
      if (new Set(ids).size !== ids.length) throw new TypeError('Duplicate player ID');
      applyGame({
        currentMode: saved.currentMode || 'MULT',
        fractionLevel: saved.fractionLevel || 'EASY',
        moneyLevel: saved.currentMode === 'MONEY' ? saved.moneyLevel : undefined,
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

  function readLearning() { return getStorage().getItem(learningKey); }
  function writeLearning(value) { getStorage().setItem(learningKey, value); }
  function clearLearning() { getStorage().removeItem(learningKey); }

  return {
    readLearning, writeLearning, clearLearning,
    readSetup, readLevel, saveMode, saveLevel, readMoneyLevel, saveMoneyLevel, saveGame, recoverGame, clearGame,
    readHistory, writeHistory, clearHistory
  };
}
