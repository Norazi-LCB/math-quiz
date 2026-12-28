function createQuizHistory({ readHistory, writeHistory }, { matchSize, rankTotals }, { now, random }) {
  function identifyMatch(existingId) {
    const date = now();
    const id = existingId || random().toString(36).slice(2, 10);
    return { id, date };
  }

  // A failed read must not be mistaken for a new, empty history on write.
  function storedRows() {
    const raw = readHistory();
    if (raw === null) return [];
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) throw new TypeError('Invalid match history');
    return rows;
  }

  function readMatches() {
    try {
      return storedRows().filter(row => Array.isArray(row?.players) &&
        row.players.length > 0 && row.players.every(p => typeof p?.name === 'string'));
    } catch {
      return [];
    }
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

    const history = storedRows();
    history.push(match);
    writeHistory(history);
  }

  function leaderboard(history) {
    const totals = Object.create(null);
    history.forEach(session => {
      session.players.forEach(p => {
        if (!totals[p.name]) {
          totals[p.name] = {
            name: p.name,
            totalPoints: 0,
            sessions: 0
          };
        }
        totals[p.name].totalPoints += p.points;
        totals[p.name].sessions += 1;
      });
    });

    return rankTotals(Object.values(totals));
  }

  function newestFirst(history) {
    return [...history].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  function playerStats(history) {
    const stats = Object.create(null);

    history.forEach(match => {
      match.players.forEach((p, index) => {
        if (!stats[p.name]) {
          stats[p.name] = {
            name: p.name,
            matches: 0,
            wins: 0,
            totalPoints: 0,
            totalCorrect: 0,
            totalQuestions: 0
          };
        }
        stats[p.name].matches++;
        stats[p.name].totalPoints += p.points;
        stats[p.name].totalCorrect += p.score;
        stats[p.name].totalQuestions += p.questionsDone;
        // Stored order determines wins, even when old rows contain tied scores.
        if (index === 0) stats[p.name].wins++;
      });
    });

    return rankTotals(Object.values(stats));
  }

  function playerMetrics(p) {
    const winRate = ((p.wins / p.matches) * 100).toFixed(0) + "%";
    const avgPts = (p.totalPoints / p.matches).toFixed(0);
    const accuracy = p.totalQuestions ? ((p.totalCorrect / p.totalQuestions) * 100).toFixed(1) + "%" : "-";
    return { winRate, avgPts, accuracy };
  }

  return {
    identifyMatch, readMatches, readAdminMatches: readMatches, append,
    leaderboard, newestFirst, playerStats, playerMetrics
  };
}
