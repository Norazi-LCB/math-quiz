function createQuizHistory({ readHistory, writeHistory }, { matchSize }, { now, random }) {
  function identifyMatch(existingId) {
    const date = now();
    const id = existingId || random().toString(36).slice(2, 10);
    return { id, date };
  }

  // The leaderboard and append path recover from read and parse failures.
  // Admin historically reports malformed history to its caller instead.
  function readMatches() {
    try {
      return JSON.parse(readHistory()) || [];
    } catch {
      return [];
    }
  }

  function readAdminMatches() {
    return JSON.parse(readHistory() || '[]');
  }

  function append({ id, date }, rankedPlayers, settings) {
    const { config, roundConfig, qPerPlayer, currentMode, fractionLevel } = settings;
    // A save records the block size. A completed match records the full
    // question count per player and the round breakdown when applicable.
    const totalQ = matchSize(roundConfig, qPerPlayer);
    const match = {
      id,
      timestamp: date.toISOString(),
      players: rankedPlayers.map(p => ({
        name: p.name,
        points: p.points,
        score: p.score,
        questionsDone: p.questionsDone,
        totalTime: p.totalTime
      })),
      config: {
        baseTables: config.baseTables,
        otherMin: config.otherMin,
        otherMax: config.otherMax,
        qPerPlayer: totalQ,
        currentMode,
        fractionLevel,
        ...(roundConfig ? {
          rounds: roundConfig.rounds,
          questionsPerRound: roundConfig.questionsPerRound,
          totalQuestionsPerPlayer: roundConfig.totalQuestionsPerPlayer
        } : {})
      }
    };

    const history = readMatches();
    history.push(match);
    writeHistory(history);
  }

  return { identifyMatch, readMatches, readAdminMatches, append };
}
