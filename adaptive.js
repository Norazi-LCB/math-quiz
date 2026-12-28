// Use delivered metadata in journal order, including practice and competition.
function isPracticeObservation(row) {
  return PRACTICE_TOPICS.includes(row?.topic) && PRACTICE_LEVELS.includes(row.difficulty) &&
    typeof row.subtype === 'string' && row.subtype.trim() !== '' && typeof row.isCorrect === 'boolean';
}

function practiceMastery(rows, playerId) {
  const skills = new Map();
  for (const row of rows ?? []) {
    if (!isPracticeObservation(row) || row.playerId !== playerId) continue;
    const key = JSON.stringify([row.topic, row.subtype, row.difficulty]);
    if (!skills.has(key)) skills.set(key, []);
    const recent = skills.get(key);
    recent.push(row);
    if (recent.length > 5) recent.shift();
  }
  return Array.from(skills.values(), recent => {
    const { topic, subtype, difficulty } = recent[0];
    const count = recent.length;
    const correct = recent.filter(r => r.isCorrect).length;
    // A diagram can be visible by default. Its use cannot be inferred.
    const hintsShown = recent.filter(r => r.hintShown === true).length;
    const unhintedCorrect = recent.filter(r => r.hintShown === false && r.isCorrect).length;
    const status = count < 5 ? 'building'
      : correct >= 4 && recent.slice(-2).every(r => r.isCorrect) ? 'demonstrated' : 'developing';
    return { topic, subtype, difficulty, count, correct, accuracy: correct / count,
      hintsShown, unhintedCorrect, status };
  });
}

// Live callers start a fresh block after each decision.
function adaptiveNextLevel(level, recent) {
  const index = PRACTICE_LEVELS.indexOf(level);
  if (index < 0) return 'EASY';
  const block = recent.slice(-5);
  const first = block[0];
  if (block.length < 5 || !['FRAC', 'MONEY'].includes(first?.topic) ||
      !block.every(r => isPracticeObservation(r) && r.topic === first.topic &&
        r.playerId === first.playerId && r.difficulty === level)) return level;
  const correct = block.filter(r => r.isCorrect).length;
  if (correct <= 2) return PRACTICE_LEVELS[index - 1] ?? level;
  if (correct >= 4 && new Set(block.map(r => r.subtype)).size >= 3) {
    return PRACTICE_LEVELS[index + 1] ?? level;
  }
  return level;
}

function adaptiveStartLevel(rows, playerId, topic) {
  if (!['FRAC', 'MONEY'].includes(topic)) {
    return ['MISSING', 'DECIMAL', 'PERCENT', 'RATIO', 'ALGEBRA', 'INTEGER_ORDER'].includes(topic)
      ? 'MEDIUM' : 'EASY';
  }
  const history = (rows ?? []).filter(r => isPracticeObservation(r) && r.playerId === playerId && r.topic === topic);
  let earned = 'EASY';
  // Use only the latest five per consecutive level run. Manually selecting a
  // harder level cannot bypass the evidence required at the preceding level.
  for (let start = 0; start < history.length;) {
    const level = history[start].difficulty;
    let end = start + 1;
    while (end < history.length && history[end].difficulty === level) end++;
    if (end - start >= 5 && PRACTICE_LEVELS.indexOf(level) <= PRACTICE_LEVELS.indexOf(earned)) {
      const block = history.slice(end - 5, end);
      // Easier review only lowers the recommendation after clear difficulty.
      if (level === earned || block.filter(r => r.isCorrect).length <= 2) {
        earned = adaptiveNextLevel(level, block);
      }
    }
    start = end;
  }
  return earned;
}
