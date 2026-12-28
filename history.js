function createQuizHistory({ readHistory, writeHistory }, { matchSize, rankTotals }, { now, random, roster = [] }) {
  function identifyMatch(existingId) {
    const date = now();
    const id = existingId || `${date.getTime().toString(36)}-${random().toString(36).slice(2, 10)}`;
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
      // Ignore duplicate completions without deleting older stored history.
      // ID-less records could be distinct matches even if scores are equal.
      const seen = new Set();
      return storedRows().filter(row => {
        if (!Array.isArray(row?.players) || !row.players.length ||
            !row.players.every(p => typeof p?.name === 'string' &&
              Number.isFinite(p.points) && p.points >= 0)) return false;
        if (!row.id) return true;
        if (seen.has(row.id)) return false;
        seen.add(row.id);
        return true;
      });
    } catch {
      return [];
    }
  }

  function append({ id, date }, rankedPlayers, settings) {
    const history = storedRows();
    if (id && history.some(row => row?.id === id)) return;
    const { config, roundConfig, qPerPlayer, currentMode, fractionLevel, moneyLevel, timeLevel, measurementLevel } = settings;
    // A save records the block size. A completed match records the full
    // question count per player and the round breakdown when applicable.
    const totalQ = matchSize(roundConfig, qPerPlayer);
    const match = {
      id,
      timestamp: date.toISOString(),
      players: rankedPlayers.map(p => ({
        id: p.id, name: p.name,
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
        ...(currentMode === 'MONEY' ? { moneyLevel } : {}),
        ...(currentMode === 'TIME' ? { timeLevel } : {}),
        ...(currentMode === 'MEASUREMENT' ? { measurementLevel } : {}),
        ...(roundConfig ? {
          rounds: roundConfig.rounds,
          questionsPerRound: roundConfig.questionsPerRound,
          totalQuestionsPerPlayer: roundConfig.totalQuestionsPerPlayer
        } : {})
      }
    };

    history.push(match);
    writeHistory(history);
  }

  function leaderboard(history) {
    return playerStats(history).map(({ name, totalPoints, matches }) => ({
      name, totalPoints, sessions: matches
    }));
  }

  // Older results have only a name. Attach them to a roster ID only when
  // the name is unambiguous. Rank is never a stable player identifier.
  function playerKey(player, match) {
    if (player.id) return 'id:' + player.id;
    const candidates = roster.filter(p => p.name === player.name);
    if (candidates.length === 1 && candidates[0].id &&
        match.players.filter(p => p.name === player.name).length === 1) {
      return 'id:' + candidates[0].id;
    }
    return 'name:' + player.name;
  }

  function newestFirst(history) {
    return [...history].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  function playerStats(history) {
    const stats = Object.create(null);

    history.forEach(match => {
      match.players.forEach((p, index) => {
        const key = playerKey(p, match);
        if (!stats[key]) {
          stats[key] = {
            name: p.name,
            matches: 0,
            wins: 0,
            totalPoints: 0,
            totalCorrect: 0,
            totalQuestions: 0
          };
        }
        const entry = stats[key];
        entry.name = p.name;
        entry.matches++;
        entry.totalPoints += p.points;
        if (Number.isSafeInteger(p.score) && Number.isSafeInteger(p.questionsDone) &&
            p.score >= 0 && p.score <= p.questionsDone) {
          entry.totalCorrect += p.score;
          entry.totalQuestions += p.questionsDone;
        }
        // Stored order determines wins, even when old rows contain tied scores.
        if (index === 0) entry.wins++;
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
