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

  return { scoreMultiplier, scoreAnswer };
})();
