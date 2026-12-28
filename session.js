// Session rules return values. The page applies changes to its live player objects.
const QuizSession = (() => {
  function scoreMultiplier(mode, level, levels) {
    return mode === 'FRAC' ? levels[level]?.scoreMultiplier || 1 : 1;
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
    const totalGain = Math.round((100 + speedBonus + streakBonus) * multiplier);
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

  return {
    scoreMultiplier, scoreAnswer, rankPlayers, rankTotals,
    targetQuestions, turnComplete, nextPlayerIndex, everyoneDone
  };
})();
