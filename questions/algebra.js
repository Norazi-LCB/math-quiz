function createAlgebraQuestions({ random }, { makeNumericMcqOptions, formatTopicSolution }) {
  const algebraSkills = [
    { subtype: 'solveAddition', learningObjective: 'Undo addition to solve a one-step equation.' },
    { subtype: 'solveSubtraction', learningObjective: 'Undo subtraction to solve a one-step equation.' },
    { subtype: 'solveMultiplication', learningObjective: 'Undo multiplication to solve a one-step equation.' },
    { subtype: 'substitute', learningObjective: 'Substitute a value into a linear expression and evaluate it.' }
  ];
  const integerSkills = [
    { subtype: 'add', learningObjective: 'Add signed integers.', misconception: 'subtractInsteadOfAdd' },
    { subtype: 'subtract', learningObjective: 'Subtract signed integers.', misconception: 'addInsteadOfSubtract' },
    { subtype: 'multiplyFirst', learningObjective: 'Multiply before adding.', misconception: 'additionBeforeMultiplication' },
    { subtype: 'bracketsFirst', learningObjective: 'Evaluate brackets before multiplying.', misconception: 'ignoreBrackets' }
  ];

  function formatSignedInteger(value) {
    return value < 0 ? `−${Math.abs(value)}` : String(value);
  }

  function generateAlgebraQuestion() {
    const kind = Math.floor(random() * 4);
    let correct, questionText, solutionSteps;

    if (kind === 0) {
      const unknown = Math.floor(random() * 19) + 2;
      const addend = Math.floor(random() * 15) + 2;
      const total = unknown + addend;
      correct = unknown;
      questionText = `Solve: x + ${addend} = ${total}`;
      solutionSteps = [
        `We need x on its own. Since ${addend} is being added to x, undo that by subtracting ${addend} from both sides.`,
        `x = ${total} − ${addend} = ${correct}.`,
        `Check it in the original equation: ${correct} + ${addend} = ${total}, so it works.`
      ];
    } else if (kind === 1) {
      const subtrahend = Math.floor(random() * 15) + 2;
      const correctValue = Math.floor(random() * 19) + subtrahend + 2;
      const difference = correctValue - subtrahend;
      correct = correctValue;
      questionText = `Solve: x − ${subtrahend} = ${difference}`;
      solutionSteps = [
        `We need x on its own. Since ${subtrahend} is being subtracted, undo that by adding ${subtrahend} to both sides.`,
        `x = ${difference} + ${subtrahend} = ${correct}.`,
        `Check: ${correct} − ${subtrahend} = ${difference}, just as the question says.`
      ];
    } else if (kind === 2) {
      const factor = Math.floor(random() * 8) + 2;
      const unknown = Math.floor(random() * 12) + 2;
      // Construct the right-hand side from the answer. Since factor >= 2,
      // dividing both sides recovers a unique integer in the chosen range.
      const product = factor * unknown;
      correct = unknown;
      questionText = `Solve: ${factor}x = ${product}`;
      solutionSteps = [
        `${factor}x means ${factor} multiplied by x. To get x by itself, undo that multiplication by dividing both sides by ${factor}.`,
        `x = ${product} ÷ ${factor} = ${correct}.`,
        `Check: ${factor} × ${correct} = ${product}, so the equation balances.`
      ];
    } else {
      const value = Math.floor(random() * 10) + 1;
      const coefficient = Math.floor(random() * 8) + 2;
      const constant = Math.floor(random() * 15) + 2;
      correct = coefficient * value + constant;
      questionText = `If x = ${value}, find ${coefficient}x + ${constant}.`;
      solutionSteps = [
        `Substitution means replacing each x with its value. Here, x is ${value}, so ${coefficient}x + ${constant} becomes ${coefficient} × ${value} + ${constant}.`,
        `Do the multiplication first: ${coefficient} × ${value} = ${coefficient * value}.`,
        `Now add ${constant}: ${coefficient * value} + ${constant} = ${correct}.`
      ];
    }

    return {
      correct,
      options: makeNumericMcqOptions(correct, [
        correct + 1, correct - 1, correct + 2, correct * 2
      ]),
      type: 'mcq',
      questionText,
      meta: { topic: 'ALGEBRA', ...algebraSkills[kind], difficulty: 'MEDIUM', answerFormat: 'mcq' },
      solution: formatTopicSolution(solutionSteps)
    };
  }

  function explainIntegerSum(a, b) {
    if (a === 0 || b === 0) return 'Adding zero leaves the other number unchanged.';
    if (a === -b) return 'These numbers are opposites. They cancel out, so their sum is zero.';
    if (Math.sign(a) === Math.sign(b)) {
      return 'Both numbers have the same sign. Add their sizes and keep that sign.';
    }
    const larger = Math.abs(a) > Math.abs(b) ? a : b;
    return `The signs differ. Subtract the smaller size from the larger and keep the sign of ${formatSignedInteger(larger)}.`;
  }

  function generateIntegerOrderQuestion() {
    const kind = Math.floor(random() * 4);
    let a, b, c, correct, wrongOperation, questionText, solutionSteps;

    if (kind === 0) {
      a = Math.floor(random() * 25) - 12;
      b = Math.floor(random() * 21) - 10;
      correct = a + b;
      wrongOperation = a - b;
      questionText = `Calculate: ${formatSignedInteger(a)} + (${formatSignedInteger(b)})`;
      solutionSteps = [
        explainIntegerSum(a, b),
        `${formatSignedInteger(a)} + (${formatSignedInteger(b)}) = ${formatSignedInteger(correct)}.`
      ];
    } else if (kind === 1) {
      a = Math.floor(random() * 25) - 12;
      b = Math.floor(random() * 21) - 10;
      correct = a - b;
      wrongOperation = a + b;
      questionText = `Calculate: ${formatSignedInteger(a)} − (${formatSignedInteger(b)})`;
      solutionSteps = [
        `Subtracting an integer is the same as adding its opposite. So ${formatSignedInteger(a)} − (${formatSignedInteger(b)}) becomes ${formatSignedInteger(a)} + (${formatSignedInteger(-b)}).`,
        explainIntegerSum(a, -b),
        `Now add the integers: ${formatSignedInteger(a)} + (${formatSignedInteger(-b)}) = ${formatSignedInteger(correct)}.`
      ];
    } else if (kind === 2) {
      a = Math.floor(random() * 25) - 12;
      b = Math.floor(random() * 8) + 2;
      c = Math.floor(random() * 8) + 2;
      correct = a + b * c;
      wrongOperation = (a + b) * c;
      questionText = `Calculate: ${formatSignedInteger(a)} + ${b} × ${c}`;
      solutionSteps = [
        `Order of operations says multiplication comes before addition, so do ${b} × ${c} first.`,
        `${b} × ${c} = ${b * c}. Now add that to ${formatSignedInteger(a)}: ${formatSignedInteger(a)} + ${b * c} = ${formatSignedInteger(correct)}.`,
        `Without brackets, do the multiplication first even when the addition is written first.`
      ];
    } else {
      a = Math.floor(random() * 21) - 10;
      b = Math.floor(random() * 21) - 10;
      c = Math.floor(random() * 8) + 2;
      correct = (a + b) * c;
      wrongOperation = a + b * c;
      questionText = `Calculate: (${formatSignedInteger(a)} + (${formatSignedInteger(b)})) × ${c}`;
      solutionSteps = [
        `Brackets come first, so add inside them: ${formatSignedInteger(a)} + (${formatSignedInteger(b)}) = ${formatSignedInteger(a + b)}.`,
        `Now multiply by ${c}: ${formatSignedInteger(a + b)} × ${c} = ${formatSignedInteger(correct)}.`,
        `The brackets tell us to finish that addition before multiplying.`
      ];
    }

    // Usually offer nearby answers on both sides. Sometimes group them
    // on one side so the largest and smallest choices can also be right.
    const below = correct - (1 + Math.floor(random() * 3));
    const above = correct + (1 + Math.floor(random() * 3));
    const spread = random();
    let nearby;
    if (spread < 0.6) nearby = [below, above, random() < 0.5 ? below - 1 : above + 1];
    else if (spread < 0.8) nearby = [below, below - 1, below - 2];
    else nearby = [above, above + 1, above + 2];

    const options = makeNumericMcqOptions(correct, [wrongOperation, ...nearby], 1, { allowNegative: true });
    const { subtype, learningObjective, misconception } = integerSkills[kind];
    const meta = { topic: 'INTEGER_ORDER', subtype, difficulty: 'MEDIUM', learningObjective, answerFormat: 'mcq' };
    // With a zero operand the two operations can have the same result.
    if (wrongOperation !== correct && options.includes(wrongOperation)) {
      meta.distractors = [{ answer: wrongOperation, misconception }];
    }

    return {
      correct,
      options,
      meta,
      type: 'mcq',
      questionText,
      solution: formatTopicSolution(solutionSteps)
    };
  }

  return { generateAlgebraQuestion, generateIntegerOrderQuestion, formatSignedInteger };
}
