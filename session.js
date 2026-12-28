// Session rules return values. The page applies changes to its live player objects.
const QuizSession = (() => {
  function scoreMultiplier(mode, level, levels) {
    return ['FRAC','MONEY','TIME','MEASUREMENT'].includes(mode) ? levels[level]?.scoreMultiplier || 1 : 1;
  }

  function scoreAnswer(player, chosen, correct, seconds, multiplier) {
    const progress = {
      questionsDone: player.questionsDone + 1,
      totalTime: player.totalTime + seconds,
      correctStreak: 0
    };
    // An equivalent but unsimplified fraction can be a deliberate wrong choice.
    if (chosen !== correct) return { isCorrect: false, progress };

    progress.score = player.score + 1;
    progress.correctStreak = player.correctStreak + 1;
    // Count this answer first, so the second consecutive success earns 20.
    // Round speed before multiplying, then round the combined gain just once.
    const speedBonus = Math.max(0, Math.round(50 - seconds * 5));
    const streakBonus = progress.correctStreak >= 2 ? progress.correctStreak * 10 : 0;
    // Use integer percentages so 110 × 115% rounds from exactly 126.5.
    const percent = Math.round(multiplier * 100);
    const totalGain = Math.round((100 + speedBonus + streakBonus) * percent / 100);
    progress.points = player.points + totalGain;
    return { isCorrect: true, progress, speedBonus, streakBonus, totalGain };
  }

  function rankPlayers(players) {
    // The original array is turn order. Stable sorting a copy preserves that
    // order when both points and elapsed time tie, including in saved history.
    return [...players].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      return a.totalTime - b.totalTime;
    });
  }

  function rankTotals(entries) {
    return [...entries].sort((a, b) => b.totalPoints - a.totalPoints);
  }

  function targetQuestions(player, fallback) {
    return player.targetQuestions ?? fallback;
  }

  function turnComplete(player, fallback) {
    return player.questionsDone >= targetQuestions(player, fallback);
  }

  function nextPlayerIndex(players, startAt, fallback) {
    // Exhausting the current targets ends a block, possibly before the match ends.
    for (let offset = 0; offset < players.length; offset++) {
      const index = (startAt + offset) % players.length;
      const player = players[index];
      if (player.questionsDone < targetQuestions(player, fallback)) return index;
    }
    return null;
  }

  function everyoneDone(players, fallback) {
    return players.every(p => p.questionsDone >= (p.maxQuestions ?? targetQuestions(p, fallback)));
  }

  function isHardFraction(mode, level) {
    return mode === 'FRAC' && level === 'HARD';
  }

  function roundConfig(mode, level, hard, mixed) {
    if (isHardFraction(mode, level)) return hard;
    if (['TOPIC_MIXED','ALGEBRA_MIXED','MONEY','TIME','MEASUREMENT'].includes(mode)) return mixed;
    return null;
  }

  function blockSize(config, fallback) {
    return config ? config.questionsPerRound : fallback;
  }

  function matchSize(config, fallback) {
    return config ? config.totalQuestionsPerPlayer : fallback;
  }

  // Disambiguate names before ranking, while each player's seat is known.
  function labelRoster(roster) {
    return roster.map((p, seat) => roster.some(other => other !== p && other.name === p.name)
      ? { ...p, name: `${p.name} (Player ${seat + 1})` }
      : p);
  }

  function createPlayers(roster, config, fallback) {
    return labelRoster(roster).map((p, seat) => ({
      id: p.id ?? `seat-${seat + 1}`, name: p.name,
      score: 0, questionsDone: 0, totalTime: 0, points: 0, correctStreak: 0,
      targetQuestions: blockSize(config, fallback),
      maxQuestions: matchSize(config, fallback)
    }));
  }

  function restorePlayers(saved, config, fallback) {
    return labelRoster(saved).map(p => ({
      ...p,
      targetQuestions: p.targetQuestions ?? blockSize(config, fallback),
      maxQuestions: p.maxQuestions ?? matchSize(config, fallback)
    }));
  }

  function roundInfo(player, config) {
    if (!config) return null;
    const { questionsPerRound, rounds: totalRounds } = config;
    const max = player.maxQuestions ?? config.totalQuestionsPerPlayer;
    // A completed block points to question one of the next round. At the
    // match limit there is no next question, so keep the last one visible.
    if (player.questionsDone >= max) {
      return { round: totalRounds, totalRounds, questionInRound: questionsPerRound, questionsPerRound };
    }
    const completed = Math.floor(player.questionsDone / questionsPerRound);
    return {
      round: Math.min(completed + 1, totalRounds),
      totalRounds,
      questionInRound: (player.questionsDone % questionsPerRound) + 1,
      questionsPerRound
    };
  }

  function scoreboardRound(done, info) {
    if (done > 0 && done % info.questionsPerRound === 0) {
      return Math.min(done / info.questionsPerRound + 1, info.totalRounds);
    }
    return info.round;
  }

  function turnSummary(players, index, config, fallback) {
    const current = players[index];
    const isFinal = current.questionsDone >= current.maxQuestions;
    const blockRound = config ? Math.floor(current.questionsDone / config.questionsPerRound) : null;
    // Preview the same transition that Proceed will commit. Legacy saves
    // can have players who reach their individual limit before the others.
    const { nextIndex } = advanceTurn(players, index, config, fallback);
    const nextRound = nextIndex === null ? undefined : roundInfo(players[nextIndex], config)?.round;
    return { isFinal, blockRound, nextIndex, nextRound };
  }

  function advanceTurn(players, index, config, fallback) {
    const nextIndex = nextPlayerIndex(players, index + 1, fallback);
    if (nextIndex !== null || !config) return { nextIndex };
    const unfinished = players.some(p => p.questionsDone < (p.maxQuestions ?? config.totalQuestionsPerPlayer));
    if (!unfinished) return { nextIndex: null };

    // Targets are cumulative. Only raise them once the whole table finishes
    // the current block, and respect any individual limit restored from a save.
    const targets = players.map(p => Math.min(
      (p.targetQuestions ?? config.questionsPerRound) + config.questionsPerRound,
      p.maxQuestions ?? config.totalQuestionsPerPlayer
    ));
    const first = players.findIndex((p, i) => p.questionsDone < targets[i]);
    return { nextIndex: first === -1 ? null : first, targets };
  }

  return {
    scoreMultiplier, scoreAnswer, rankPlayers, rankTotals,
    targetQuestions, turnComplete, nextPlayerIndex, everyoneDone,
    isHardFraction, roundConfig, blockSize, matchSize, labelRoster, createPlayers, restorePlayers,
    roundInfo, scoreboardRound, turnSummary, advanceTurn
  };
})();
