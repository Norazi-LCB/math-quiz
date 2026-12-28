function createEasyFractionQuestions({ random, shuffle }, fmtFrac) {
  function metadata(subtype, learningObjective) {
    return {
      mode: 'FRAC', level: 'EASY', subtype,
      topic: 'FRAC', difficulty: 'EASY', learningObjective, answerFormat: 'mcq'
    };
  }

  function generate() {
    const types = ["identify", "equivalent", "compare", "simplify"];
    const selectedType = types[Math.floor(random() * types.length)];

    switch (selectedType) {
      case "identify": return generateEasyIdentifyQuestion();
      case "equivalent": return generateEasyEquivalentQuestion();
      case "compare": return generateEasyCompareQuestion();
      case "simplify": return generateEasySimplifyQuestion();
      default: return generateEasyIdentifyQuestion();
    }
  }

  function generateEasyIdentifyQuestion() {
    const den = Math.floor(random() * 7) + 2; // 2..8
    const num = Math.floor(random() * (den - 1)) + 1; // 1..den-1
    const correct = fmtFrac(num, den);
    const correctVal = num / den;

    const choices = new Set([correct]);
    const values = new Set([correctVal]);

    while (choices.size < 4) {
      const d = Math.floor(random() * 7) + 2;
      const n = Math.floor(random() * (d - 1)) + 1;
      const val = n / d;
      if (![...values].some(v => Math.abs(v - val) < 1e-9)) {
        choices.add(fmtFrac(n, d));
        values.add(val);
      }
    }
    return {
      correct,
      options: shuffle([...choices]),
      type: 'mcq',
      questionText: "What fraction is shaded?",
      visual: { kind: 'pie', numerator: num, denominator: den, hideLabel: true },
      meta: metadata('identify', 'Identify the fraction of a circle that is shaded.')
    };
  }

  function generateEasyEquivalentQuestion() {
    // Pairs like 1/2 = 2/4, 2/4 = 1/2, 1/3 = 2/6, 3/6 = 1/2
    const pairs = [
      { a: [1, 2], b: [2, 4] },
      { a: [1, 2], b: [3, 6] },
      { a: [1, 3], b: [2, 6] },
      { a: [1, 2], b: [4, 8] },
      { a: [2, 3], b: [4, 6] }
    ];
    const pair = pairs[Math.floor(random() * pairs.length)];
    const useAFirst = random() < 0.5;
    const qFrac = useAFirst ? pair.a : pair.b;
    const ansFrac = useAFirst ? pair.b : pair.a;

    const correct = fmtFrac(ansFrac[0], ansFrac[1]);
    const correctVal = ansFrac[0] / ansFrac[1];
    const qVal = qFrac[0] / qFrac[1];

    const choices = new Set([correct]);
    // Distinct spellings like 1/2 and 2/4 must not create a second valid answer.
    const values = new Set([correctVal, qVal]);

    while (choices.size < 4) {
      const d = Math.floor(random() * 7) + 2;
      const n = Math.floor(random() * (d - 1)) + 1;
      const val = n / d;
      if (![...values].some(v => Math.abs(v - val) < 1e-9)) {
        choices.add(fmtFrac(n, d));
        values.add(val);
      }
    }

    return {
      correct,
      options: shuffle([...choices]),
      type: 'mcq',
      questionText: `Which fraction equals ${fmtFrac(qFrac[0], qFrac[1])}?`,
      visual: { kind: 'pie', numerator: qFrac[0], denominator: qFrac[1] },
      meta: metadata('equivalent', 'Recognise equivalent fractions.')
    };
  }

  function generateEasyCompareQuestion() {
    const type = random() < 0.5 ? 'sameDen' : 'sameNum';
    let n1, d1, n2, d2;

    if (type === 'sameDen') {
      d1 = d2 = Math.floor(random() * 6) + 3; // 3..8
      n1 = Math.floor(random() * (d1 - 1)) + 1;
      n2 = n1;
      while (n2 === n1) n2 = Math.floor(random() * (d1 - 1)) + 1;
    } else {
      n1 = n2 = Math.floor(random() * 3) + 1; // 1..3
      d1 = Math.floor(random() * 5) + 4; // 4..8
      d2 = d1;
      while (d2 === d1) d2 = Math.floor(random() * 5) + 4;
    }

    const val1 = n1 / d1;
    const val2 = n2 / d2;
    const correct = val1 > val2 ? fmtFrac(n1, d1) : fmtFrac(n2, d2);

    return {
      correct,
      options: [fmtFrac(n1, d1), fmtFrac(n2, d2)],
      type: 'mcq',
      questionText: "Which fraction is bigger?",
      visual: {
        kind: 'comparePies',
        left: { numerator: n1, denominator: d1 },
        right: { numerator: n2, denominator: d2 }
      },
      meta: metadata('compare', 'Compare fractions with a common numerator or denominator.')
    };
  }

  function generateEasySimplifyQuestion() {
    const set = [
      { q: [2, 4], a: [1, 2] },
      { q: [3, 6], a: [1, 2] },
      { q: [4, 8], a: [1, 2] },
      { q: [2, 6], a: [1, 3] },
      { q: [2, 8], a: [1, 4] }
    ];
    const item = set[Math.floor(random() * set.length)];
    const correct = fmtFrac(item.a[0], item.a[1]);
    const correctVal = item.a[0] / item.a[1];
    const qVal = item.q[0] / item.q[1];
    const choices = new Set([correct]);
    const values = new Set([correctVal, qVal]);

    while (choices.size < 4) {
      const d = Math.floor(random() * 5) + 2;
      const n = Math.floor(random() * (d - 1)) + 1;
      const val = n / d;
      if (![...values].some(v => Math.abs(v - val) < 1e-9)) {
        choices.add(fmtFrac(n, d));
        values.add(val);
      }
    }

    return {
      correct,
      options: shuffle([...choices]),
      type: 'mcq',
      questionText: `Simplify ${fmtFrac(item.q[0], item.q[1])}:`,
      visual: { kind: 'pie', numerator: item.q[0], denominator: item.q[1] },
      meta: metadata('simplify', 'Reduce a fraction to simplest form.')
    };
  }

  return {
    generate, generateEasyIdentifyQuestion, generateEasyEquivalentQuestion,
    generateEasyCompareQuestion, generateEasySimplifyQuestion
  };
}
