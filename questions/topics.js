function createTopicQuestions({ random }, { makeNumericMcqOptions, formatTopicSolution }) {
  const percentSkills = [
    { subtype: 'percentOfQuantity', learningObjective: 'Find a percentage of a quantity.' },
    { subtype: 'decimalToPercent', learningObjective: 'Convert a decimal to a percentage.' },
    { subtype: 'findWhole', learningObjective: 'Find the whole given a percentage and its value.' }
  ];

  function formatDecimalHundredths(value) {
    const whole = Math.floor(value / 100);
    const fractional = String(value % 100).padStart(2, '0').replace(/0+$/, '');
    return `${whole}.${fractional || '0'}`;
  }

  function formatDecimalShiftVisual(decimal, percentage) {
    const start = String(decimal);
    const oneMove = (percentage / 10).toFixed(1);
    const twoMoves = percentage.toFixed(1);
    return `<div class="decimal-shift-visual" role="img" aria-label="${start} becomes ${oneMove}, then ${twoMoves}, as the decimal point moves right twice">
          <span class="decimal-shift-value">${start}</span>
          <span class="decimal-shift-arrow" aria-hidden="true"><span>→</span><small>1 place right</small></span>
          <span class="decimal-shift-value">${oneMove}</span>
          <span class="decimal-shift-arrow" aria-hidden="true"><span>→</span><small>1 place right</small></span>
          <span class="decimal-shift-value">${twoMoves}</span>
        </div>`;
  }

  function generateDecimalQuestion() {
    const isAddition = random() < 0.5;
    let a = Math.floor(random() * 999) + 1;
    let b = Math.floor(random() * 999) + 1;
    if (!isAddition) {
      if (a === b) b = b === 1 ? 2 : b - 1;
      if (a < b) [a, b] = [b, a];
    }

    // Operands are integer hundredths. Add or subtract before converting
    // so the result and the worked columns agree exactly.
    const result = isAddition ? a + b : a - b;
    const correct = result / 100;
    const operator = isAddition ? '+' : '−';
    return {
      correct,
      options: makeNumericMcqOptions(correct, [
        correct + 0.1, correct - 0.1, correct + 0.01, correct - 0.01
      ], 0.01),
      type: 'mcq',
      questionText: `${formatDecimalHundredths(a)} ${operator} ${formatDecimalHundredths(b)} = ?`,
      meta: {
        topic: 'DECIMAL', subtype: isAddition ? 'add' : 'subtract', difficulty: 'MEDIUM', answerFormat: 'mcq',
        learningObjective: isAddition ? 'Add decimals to hundredths.' : 'Subtract decimals to hundredths.'
      },
      solution: formatTopicSolution([
        `First, line up the decimal points. That keeps the tenths with tenths and hundredths with hundredths.`,
        `Write both numbers to two decimal places, adding a trailing zero if needed. ${(a / 100).toFixed(2)} is ${a} hundredths and ${(b / 100).toFixed(2)} is ${b} hundredths.`,
        isAddition
          ? `Now add from right to left. If a column makes 10 or more, trade 10 hundredths for 1 tenth, or 10 tenths for 1 whole.`
          : `Now subtract from right to left. If a digit is too small, trade 1 tenth for 10 hundredths, or 1 whole for 10 tenths.`,
        `That gives us ${a} ${operator} ${b} = ${result} hundredths.`,
        `To turn hundredths back into a decimal, divide by 100: ${result} ÷ 100 = ${correct}.`
      ])
    };
  }

  function generatePercentQuestion() {
    const kind = Math.floor(random() * 3);
    let correct, questionText, solutionSteps;

    if (kind === 0) {
      const percent = [10, 20, 25, 50, 75][Math.floor(random() * 5)];
      const amount = (Math.floor(random() * 10) + 1) * 20;
      correct = amount * percent / 100;
      questionText = `${percent}% of ${amount} = ?`;
      solutionSteps = [
        `Percent just means “out of 100,” so ${percent}% is ${percent}/100, or ${formatDecimalHundredths(percent)} as a decimal.`,
        `To find ${percent}% of ${amount}, multiply by that decimal: ${amount} × ${formatDecimalHundredths(percent)} = ${correct}.`,
        `Quick check: ${correct} is ${percent} parts out of every 100 parts of ${amount}.`
      ];
    } else if (kind === 1) {
      const percent = [10, 20, 25, 35, 40, 50, 60, 75, 80, 90][Math.floor(random() * 10)];
      correct = percent;
      const decimal = formatDecimalHundredths(percent);
      questionText = `Write ${decimal} as a percentage.`;
      solutionSteps = [
        `A percent is a way of saying “out of 100.” So we’ll scale ${decimal} up to an equivalent number out of 100.`,
        `Multiply by 100. That moves the decimal point two places right:<br>${formatDecimalShiftVisual(Number(decimal), percent)}<br>${decimal} × 100 = ${correct}, so ${decimal} = ${correct}%.`,
        `To check, change ${correct}% back to a decimal by dividing by 100. We get ${decimal} again.`
      ];
    } else {
      const percent = [10, 20, 25, 50, 75][Math.floor(random() * 5)];
      const whole = (Math.floor(random() * 10) + 1) * 20;
      const part = whole * percent / 100;
      correct = whole;
      questionText = `${percent}% of ___ is ${part}.`;
      solutionSteps = [
        `Here, “of” means multiply. Let’s turn ${percent}% into a decimal first: ${percent}/100 = ${formatDecimalHundredths(percent)}.`,
        `Now call the whole amount x. We know ${formatDecimalHundredths(percent)} × x = ${part}.`,
        `We want x on its own, so undo “multiply by ${formatDecimalHundredths(percent)}” by dividing: ${part} ÷ ${formatDecimalHundredths(percent)} = ${whole}.`,
        `So the whole amount is ${whole}. Check: ${formatDecimalHundredths(percent)} × ${whole} = ${part}, just as the question says.`
      ];
    }

    return {
      correct,
      options: makeNumericMcqOptions(correct, [
        correct + 1, correct - 1, correct + 10, correct * 2
      ]),
      type: 'mcq',
      questionText,
      meta: { topic: 'PERCENT', ...percentSkills[kind], difficulty: 'MEDIUM', answerFormat: 'mcq' },
      solution: formatTopicSolution(solutionSteps)
    };
  }

  function generateRatioQuestion() {
    const first = Math.floor(random() * 8) + 2;
    const second = Math.floor(random() * 8) + 2;
    const scale = Math.floor(random() * 7) + 2;
    const hideFirst = random() < 0.5;
    const correct = hideFirst ? first * scale : second * scale;
    const questionText = hideFirst
      ? `${first}:${second} = ___:${second * scale}`
      : `${first}:${second} = ${first * scale}:___`;

    return {
      correct,
      options: makeNumericMcqOptions(correct, [
        correct + 1, correct - 1, correct + 2, correct * 2
      ]),
      type: 'mcq',
      questionText,
      meta: {
        topic: 'RATIO', subtype: 'equivalentRatio', difficulty: 'MEDIUM', answerFormat: 'mcq',
        learningObjective: 'Scale both parts of a ratio to find a missing term.'
      },
      solution: formatTopicSolution(hideFirst
        ? [
          `The two ratios need to keep the same relationship, so both parts must be scaled by the same amount.`,
          `Look at the second numbers: ${second} becomes ${second * scale}. That’s ${second} × ${scale}.`,
          `Use that same scale factor on the first number: ${first} × ${scale} = ${correct}.`,
          `There we go: ${first}:${second} becomes ${correct}:${second * scale}. Both parts were multiplied by ${scale}, so the ratio stays equivalent.`
        ]
        : [
          `The two ratios need to keep the same relationship, so both parts must be scaled by the same amount.`,
          `Look at the first numbers: ${first} becomes ${first * scale}. That’s ${first} × ${scale}.`,
          `Use that same scale factor on the second number: ${second} × ${scale} = ${correct}.`,
          `There we go: ${first}:${second} becomes ${first * scale}:${correct}. Both parts were multiplied by ${scale}, so the ratio stays equivalent.`
        ])
    };
  }

  return {
    generateDecimalQuestion, generatePercentQuestion, generateRatioQuestion,
    formatDecimalHundredths, formatDecimalShiftVisual
  };
}
