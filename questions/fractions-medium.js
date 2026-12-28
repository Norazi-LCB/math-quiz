function createMediumFractionQuestions({ random, shuffle }, helpers) {
  const {
    fmtFrac, fmtMixedHTML, lcm, makeFracDistractors, makeMediumDiffFracOptions,
    buildSameDenomSolution, buildDiffDenomSolution, buildCompareSolution, buildMixedToImproperSolution
  } = helpers;

  function metadata(subtype, learningObjective) {
    return {
      mode: 'FRAC', level: 'MEDIUM', subtype,
      topic: 'FRAC', difficulty: 'MEDIUM', learningObjective, answerFormat: 'mcq'
    };
  }

  function simplestFormMetadata(subtype, objective, raw, correct, options) {
    const meta = metadata(subtype, objective);
    if (raw !== correct && options.includes(raw)) {
      meta.distractors = [{ answer: raw, misconception: 'notSimplified' }];
    }
    return meta;
  }

  function generateMediumAddSameQuestion() {
    let d, n1, n2;
    let attempts = 0;
    do {
      d  = Math.floor(random() * 11) + 2;          // 2..12
      n1 = Math.floor(random() * (d - 1)) + 1;     // 1..d-1
      n2 = Math.floor(random() * (d - n1)) + 1;    // 1..(d-n1)
      attempts++;
    } while ((n1 + n2 > d || n1 + n2 <= 0) && attempts < 40);

    const resN = n1 + n2;
    const { correct, options } = makeFracDistractors(resN, d, [
      [resN + 1, d], [resN - 1, d],
      [n1 * n2, d],
      [n1 + n2, 2 * d],    // "add denoms too" classic mistake
      [resN, d + 1]
    ]);
    return {
      correct, options, type: 'mcq',
      questionText: `${fmtFrac(n1, d)} + ${fmtFrac(n2, d)} = ?`,
      solution: buildSameDenomSolution(n1, n2, d, 'add'),
      meta: metadata('addSame', 'Add fractions with a common denominator.')
    };
  }

  function generateMediumSubSameQuestion() {
    let d, n1, n2;
    let attempts = 0;
    do {
      d  = Math.floor(random() * 11) + 2;           // 2..12
      n1 = Math.floor(random() * (d - 1)) + 2;      // 2..d
      n2 = Math.floor(random() * (n1 - 1)) + 1;     // 1..n1-1
      attempts++;
    } while (n1 <= n2 && attempts < 40);

    const resN = n1 - n2;
    const { correct, options } = makeFracDistractors(resN, d, [
      [resN + 1, d], [resN - 1 > 0 ? resN - 1 : resN + 2, d],
      [n1, d], [n2, d]
    ]);
    return {
      correct, options, type: 'mcq',
      questionText: `${fmtFrac(n1, d)} − ${fmtFrac(n2, d)} = ?`,
      solution: buildSameDenomSolution(n1, n2, d, 'sub'),
      meta: metadata('subSame', 'Subtract fractions with a common denominator.')
    };
  }

  // Both unlike-denominator operations require scaling both numerators.
  // Reject a pair if its LCD equals either input denominator or the result
  // falls outside (0, 1). Keep resN/lcd unreduced for the worked solution.
  function generateMediumAddDiffQuestion() {
    let d1, d2, n1, n2, lcd, resN, attempts = 0;
    do {
      d1 = Math.floor(random() * 11) + 2;  // 2..12
      d2 = Math.floor(random() * 11) + 2;  // 2..12
      lcd = lcm(d1, d2);
      n1 = Math.floor(random() * (d1 - 1)) + 1;  // 1..d1-1
      n2 = Math.floor(random() * (d2 - 1)) + 1;  // 1..d2-1
      // Each whole contains lcd equal pieces. One piece of size 1/d
      // therefore contributes lcd/d pieces to the common numerator.
      resN = n1 * (lcd / d1) + n2 * (lcd / d2);
      attempts++;
    } while ((d1 === d2 || lcd === d1 || lcd === d2 || resN >= lcd || resN <= 0) && attempts < 80);

    if (d1 === d2 || lcd === d1 || lcd === d2 || resN >= lcd || resN <= 0) {
      // Repeated invalid draws still yield a valid 1/2 and 1/3 problem.
      [n1, d1, n2, d2, lcd, resN] = [1, 2, 1, 3, 6, 5];
    }

    const { correct, options } = makeMediumDiffFracOptions(resN, lcd, n1, d1, n2, d2);
    return {
      correct, options, type: 'mcq',
      questionText: `Choose the answer in simplest form.<br>${fmtFrac(n1, d1)} + ${fmtFrac(n2, d2)} = ?`,
      solution: buildDiffDenomSolution(n1, d1, n2, d2, lcd, resN, 'add'),
      solutionData: { n1, d1, n2, d2, lcd, resN, op: 'add' },
      meta: simplestFormMetadata('addDiff', 'Add fractions with unlike denominators and simplify.',
        fmtFrac(resN, lcd), correct, options)
    };
  }

  function generateMediumSubDiffQuestion() {
    let d1, d2, n1, n2, lcd, resN, attempts = 0;
    do {
      d1 = Math.floor(random() * 11) + 2;  // 2..12
      d2 = Math.floor(random() * 11) + 2;  // 2..12
      lcd = lcm(d1, d2);
      n1 = Math.floor(random() * (d1 - 1)) + 1;  // 1..d1-1
      n2 = Math.floor(random() * (d2 - 1)) + 1;  // 1..d2-1
      resN = n1 * (lcd / d1) - n2 * (lcd / d2);
      attempts++;
    } while ((d1 === d2 || lcd === d1 || lcd === d2 || resN <= 0 || resN >= lcd) && attempts < 80);

    if (d1 === d2 || lcd === d1 || lcd === d2 || resN <= 0 || resN >= lcd) {
      // Repeated invalid draws still yield a valid 1/2 and 1/3 problem.
      [n1, d1, n2, d2, lcd, resN] = [1, 2, 1, 3, 6, 1];
    }

    const { correct, options } = makeMediumDiffFracOptions(resN, lcd, n1, d1, n2, d2);
    return {
      correct, options, type: 'mcq',
      questionText: `Choose the answer in simplest form.<br>${fmtFrac(n1, d1)} − ${fmtFrac(n2, d2)} = ?`,
      solution: buildDiffDenomSolution(n1, d1, n2, d2, lcd, resN, 'sub'),
      solutionData: { n1, d1, n2, d2, lcd, resN, op: 'sub' },
      meta: simplestFormMetadata('subDiff', 'Subtract fractions with unlike denominators and simplify.',
        fmtFrac(resN, lcd), correct, options)
    };
  }

  function generateMediumCompareQuestion() {
    // Different num & denom — requires cross-multiplication, no diagram hint
    let n1, d1, n2, d2, attempts = 0;
    do {
      d1 = Math.floor(random() * 11) + 2;           // 2..12
      d2 = Math.floor(random() * 11) + 2;
      n1 = Math.floor(random() * (d1 - 1)) + 1;
      n2 = Math.floor(random() * (d2 - 1)) + 1;
      attempts++;
    } while (
      (d1 === d2 || n1 === n2 || Math.abs(n1 / d1 - n2 / d2) < 0.06) && attempts < 60
    );

    if (d1 === d2 || n1 === n2 || Math.abs(n1 / d1 - n2 / d2) < 0.06) {
      [n1, d1, n2, d2] = [2, 3, 3, 5];
    }
    const val1 = n1 / d1, val2 = n2 / d2;
    const correct = val1 > val2 ? fmtFrac(n1, d1) : fmtFrac(n2, d2);
    return {
      correct,
      options: shuffle([fmtFrac(n1, d1), fmtFrac(n2, d2)]),
      type: 'mcq',
      questionText: `Which fraction is bigger?<br>${fmtFrac(n1, d1)}  or  ${fmtFrac(n2, d2)}`,
      solution: buildCompareSolution(n1, d1, n2, d2),
      solutionData: { type: 'compare', n1, d1, n2, d2 },
      meta: metadata('compare', 'Compare fractions with unlike numerators and denominators.')
    };
  }

  function generateMediumMixedToImproperQuestion() {
    const den   = Math.floor(random() * 8) + 2;          // 2..9
    const num   = Math.floor(random() * (den - 1)) + 1;  // 1..den-1
    const whole = Math.floor(random() * 4) + 1;          // 1..4
    const newNum = whole * den + num;
    const correct = fmtFrac(newNum, den);

    const choices  = new Set([correct]);
    const usedVals = new Set([newNum / den]);

    function tryFrac(n, d) {
      if (!n || !d || d <= 0 || n <= 0) return;
      const v = n / d;
      if ([...usedVals].some(x => Math.abs(x - v) < 1e-9)) return;
      choices.add(fmtFrac(n, d));
      usedVals.add(v);
    }

    // Seeded distractors covering classic mistakes
    tryFrac(whole + num, den);        // forgot to multiply: just added whole+num
    tryFrac(newNum + 1, den);          // off by 1
    tryFrac(newNum - 1, den);          // off by 1
    tryFrac(whole * num + den, den);   // swapped num/den in formula
    tryFrac(newNum + 2, den);

    let attempts = 0;
    while (choices.size < 4 && attempts++ < 60) {
      const offset = (Math.floor(random() * 7) - 3) || 4;
      tryFrac(newNum + offset, den);
    }

    return {
      correct,
      options: shuffle([...choices].slice(0, 4)),
      type: 'mcq',
      questionText: `Convert to an improper fraction:<br>${fmtMixedHTML(whole, num, den)}`,
      solution: buildMixedToImproperSolution(whole, num, den),
      solutionData: { type: 'mixedToImproper', whole, num, den, newNum },
      meta: metadata('mixedToImproper', 'Convert a mixed number to an improper fraction.')
    };
  }

  function generateMediumFractionQuestion() {
    // Repetition encodes the 3:3:2:2 weights. Same-denominator questions
    // remain directly callable but do not belong to the random pool.
    const types = [
      "addDiff", "addDiff", "addDiff",
      "subDiff", "subDiff", "subDiff",
      "compare", "compare",
      "mixedToImproper", "mixedToImproper"
    ];
    switch (types[Math.floor(random() * types.length)]) {
      case "addDiff":         return generateMediumAddDiffQuestion();
      case "subDiff":         return generateMediumSubDiffQuestion();
      case "compare":         return generateMediumCompareQuestion();
      case "mixedToImproper": return generateMediumMixedToImproperQuestion();
      default:                return generateMediumAddDiffQuestion();
    }
  }

  return {
    generateMediumFractionQuestion, generateMediumAddSameQuestion, generateMediumSubSameQuestion,
    generateMediumAddDiffQuestion, generateMediumSubDiffQuestion, generateMediumCompareQuestion,
    generateMediumMixedToImproperQuestion
  };
}
