function createNumericQuestionTools({ shuffle }) {
  function makeNumericMcqOptions(correct, distractors, step = 1, { allowNegative = false } = {}) {
    const choices = new Set([Number(correct.toFixed(2))]);
    distractors.forEach(value => {
      const candidate = Number(value.toFixed(2));
      if (choices.size < 4 && Number.isFinite(candidate) && (allowNegative || candidate >= 0) && candidate !== correct) {
        choices.add(candidate);
      }
    });

    let offset = 1;
    while (choices.size < 4) {
      choices.add(Number((correct + step * offset).toFixed(2)));
      if (choices.size < 4 && (allowNegative || correct - step * offset >= 0)) {
        choices.add(Number((correct - step * offset).toFixed(2)));
      }
      offset++;
    }
    return shuffle([...choices]);
  }

  function formatTopicSolution(steps) {
    return `<div class="solution-box"><strong class="solution-title">💡 Let's work it out</strong><div class="solution-steps">${steps.map((step, index) => `<div class="step"><span class="step-num">${index + 1}</span><span class="step-content">${step}</span></div>`).join('')}</div></div>`;
  }

  return { makeNumericMcqOptions, formatTopicSolution };
}
