(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.AdvancedFractionEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SUBTYPES = Object.freeze([
    'multiply',
    'divide',
    'addMixed',
    'subMixed',
    'fractionOfQuantity',
    'orderThree'
  ]);

  const LEARNING_OBJECTIVES = Object.freeze({
    multiply: 'Multiply fractions and simplify the product.',
    divide: 'Divide fractions by multiplying by the reciprocal.',
    addMixed: 'Add mixed numbers using a common denominator.',
    subMixed: 'Subtract mixed numbers using a common denominator.',
    fractionOfQuantity: 'Find a fraction of a whole quantity.',
    orderThree: 'Order three fractions from smallest to largest.'
  });

  const WEIGHTED_TYPES = Object.freeze([
    'multiply', 'multiply',
    'divide', 'divide',
    'addMixed', 'addMixed',
    'subMixed', 'subMixed',
    'fractionOfQuantity',
    'orderThree'
  ]);

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
      [x, y] = [y, x % y];
    }
    return x || 1;
  }

  function lcm(a, b) {
    return Math.abs(a * b) / gcd(a, b);
  }

  function simplifyFraction(numerator, denominator) {
    if (!Number.isInteger(numerator) || !Number.isInteger(denominator) || denominator === 0) {
      throw new Error('Fraction requires integer values and a non-zero denominator.');
    }
    // Validate first so 0/0 cannot become zero. A positive denominator and
    // common-factor reduction give 2/-4 and -1/2 the same pair, [-1, 2].
    if (numerator === 0) return [0, 1];
    const sign = denominator < 0 ? -1 : 1;
    const divisor = gcd(numerator, denominator);
    return [(numerator / divisor) * sign, Math.abs(denominator / divisor)];
  }

  function formatFraction(numerator, denominator) {
    const [n, d] = simplifyFraction(numerator, denominator);
    return d === 1 ? String(n) : `${n}/${d}`;
  }

  function formatMixed(numerator, denominator) {
    const [n, d] = simplifyFraction(numerator, denominator);
    if (d === 1) return String(n);
    if (Math.abs(n) < d) return `${n}/${d}`;
    // The sign belongs to the whole mixed number. For -7/3 the whole
    // part is -2 and the unsigned remainder is 1, displayed as -2 1/3.
    const whole = Math.trunc(n / d);
    const remainder = Math.abs(n % d);
    return remainder === 0 ? String(whole) : `${whole} ${remainder}/${d}`;
  }

  function parseAnswerValue(answer) {
    if (typeof answer === 'number') return answer;
    const text = String(answer).trim();
    let match = text.match(/^(-?\d+)\s+(\d+)\/(\d+)$/);
    if (match) {
      const whole = Number(match[1]);
      const numerator = Number(match[2]);
      const denominator = Number(match[3]);
      if (!denominator) return NaN;
      return whole < 0
        ? whole - numerator / denominator
        : whole + numerator / denominator;
    }
    match = text.match(/^(-?\d+)\/(\d+)$/);
    if (match) {
      const denominator = Number(match[2]);
      return denominator ? Number(match[1]) / denominator : NaN;
    }
    return Number(text);
  }

  function sameValue(a, b) {
    const left = parseAnswerValue(a);
    const right = parseAnswerValue(b);
    return Number.isFinite(left) && Number.isFinite(right) && Math.abs(left - right) < 1e-10;
  }

  function makeFractionOptions(correctNumerator, correctDenominator, candidates, format = 'fraction') {
    const formatter = format === 'mixed' ? formatMixed : formatFraction;
    const correct = formatter(correctNumerator, correctDenominator);
    const options = [correct];

    function add(numerator, denominator) {
      if (options.length >= 4) return;
      if (!Number.isInteger(numerator) || !Number.isInteger(denominator)) return;
      if (numerator <= 0 || denominator <= 0) return;
      const display = formatter(numerator, denominator);
      if (options.includes(display)) return;
      if (options.some(option => sameValue(option, display))) return;
      options.push(display);
    }

    (candidates || []).forEach(([n, d]) => add(n, d));

    const [baseN, baseD] = simplifyFraction(correctNumerator, correctDenominator);
    for (let distance = 1; options.length < 4 && distance <= 20; distance += 1) {
      add(baseN + distance, baseD);
      add(baseN - distance, baseD);
      add(baseN + distance, baseD + 1);
      add(baseN + distance, Math.max(1, baseD - 1));
    }

    if (options.length !== 4) {
      throw new Error(`Could not build four unique options for ${correct}.`);
    }
    return { correct, options: shuffle(options) };
  }

  function makeWholeOptions(correct, candidates) {
    const options = [String(correct)];
    for (const candidate of candidates || []) {
      if (options.length >= 4) break;
      if (!Number.isInteger(candidate) || candidate < 0) continue;
      const display = String(candidate);
      if (!options.includes(display)) options.push(display);
    }
    for (let offset = 1; options.length < 4; offset += 1) {
      for (const value of [correct + offset, correct - offset]) {
        if (value >= 0 && !options.includes(String(value))) options.push(String(value));
        if (options.length >= 4) break;
      }
    }
    return { correct: String(correct), options: shuffle(options) };
  }

  function buildFinalFractionStep(rawN, rawD, formattedResult) {
    const raw = `${rawN}/${rawD}`;
    const [simplifiedN, simplifiedD] = simplifyFraction(rawN, rawD);
    const simplified = formatFraction(rawN, rawD);

    if (simplifiedD === 1) {
      return raw === formattedResult
        ? `${formattedResult} is already in simplest form.`
        : `Simplify ${raw} to the whole number ${formattedResult}.`;
    }

    if (Math.abs(simplifiedN) > simplifiedD) {
      return raw === simplified
        ? `Convert ${simplified} to the mixed number ${formattedResult}.`
        : `Simplify ${raw} to ${simplified}, then convert to the mixed number ${formattedResult}.`;
    }

    return raw === simplified
      ? `${formattedResult} is already in simplest form.`
      : `Simplify ${raw} to ${formattedResult}.`;
  }

  function baseQuestion(subtype, correct, options, questionText, steps, data) {
    return {
      correct,
      options,
      type: 'mcq',
      questionText,
      solutionSteps: steps,
      solutionData: data,
      meta: {
        mode: 'FRAC', level: 'HARD', subtype,
        topic: 'FRAC', difficulty: 'HARD', learningObjective: LEARNING_OBJECTIVES[subtype], answerFormat: 'mcq'
      }
    };
  }

  function generateMultiplyQuestion() {
    const d1 = randomInt(2, 12);
    const d2 = randomInt(2, 12);
    const n1 = randomInt(1, d1 - 1);
    const n2 = randomInt(1, d2 - 1);
    const rawN = n1 * n2;
    const rawD = d1 * d2;
    const result = makeFractionOptions(rawN, rawD, [
      [n1 + n2, d1 + d2],
      [rawN, d1 + d2],
      [n1 * d2, d1 * n2],
      [rawN + 1, rawD],
      [rawN, rawD + 1]
    ], 'mixed');
    return baseQuestion(
      'multiply', result.correct, result.options,
      `${n1}/${d1} × ${n2}/${d2} = ?`,
      [
        `Multiply the numerators: ${n1} × ${n2} = ${rawN}.`,
        `Multiply the denominators: ${d1} × ${d2} = ${rawD}.`,
        buildFinalFractionStep(rawN, rawD, result.correct)
      ],
      { n1, d1, n2, d2 }
    );
  }

  function generateDivideQuestion() {
    const d1 = randomInt(2, 12);
    const d2 = randomInt(2, 12);
    const n1 = randomInt(1, d1 - 1);
    const n2 = randomInt(1, d2 - 1);
    const rawN = n1 * d2;
    const rawD = d1 * n2;
    const result = makeFractionOptions(rawN, rawD, [
      [n1 * n2, d1 * d2],
      [n1 * d1, n2 * d2],
      [n2 * d1, d2 * n1],
      [rawN + 1, rawD],
      [rawN, rawD + 1]
    ], 'mixed');
    return baseQuestion(
      'divide', result.correct, result.options,
      `${n1}/${d1} ÷ ${n2}/${d2} = ?`,
      [
        `Keep ${n1}/${d1}, change ÷ to ×, and flip ${n2}/${d2} to ${d2}/${n2}.`,
        `Multiply: ${n1}/${d1} × ${d2}/${n2} = ${rawN}/${rawD}.`,
        buildFinalFractionStep(rawN, rawD, result.correct)
      ],
      { n1, d1, n2, d2 }
    );
  }

  function generateAddMixedQuestion() {
    const w1 = randomInt(1, 4);
    const w2 = randomInt(1, 4);
    let d1 = randomInt(2, 9);
    let d2 = randomInt(2, 9);
    if (d2 === d1) d2 = d2 === 9 ? 8 : d2 + 1;
    const n1 = randomInt(1, d1 - 1);
    const n2 = randomInt(1, d2 - 1);
    const improper1 = w1 * d1 + n1;
    const improper2 = w2 * d2 + n2;
    const lcd = lcm(d1, d2);
    const rawN = improper1 * (lcd / d1) + improper2 * (lcd / d2);
    const result = makeFractionOptions(rawN, lcd, [
      [rawN + lcd, lcd],
      [rawN - 1, lcd],
      [rawN + 1, lcd],
      [(w1 + w2) * lcd + n1 + n2, lcd],
      [improper1 + improper2, d1 + d2]
    ], 'mixed');
    return baseQuestion(
      'addMixed', result.correct, result.options,
      `${w1} ${n1}/${d1} + ${w2} ${n2}/${d2} = ?`,
      [
        `Convert to improper fractions: ${w1} ${n1}/${d1} = ${improper1}/${d1} and ${w2} ${n2}/${d2} = ${improper2}/${d2}.`,
        `Use LCD ${lcd}: ${improper1 * (lcd / d1)}/${lcd} + ${improper2 * (lcd / d2)}/${lcd}.`,
        `Add to get ${rawN}/${lcd}.`,
        `Convert and simplify: ${result.correct}.`
      ],
      { w1, n1, d1, w2, n2, d2 }
    );
  }

  function generateSubtractMixedQuestion() {
    const denominator = randomInt(3, 10);
    const w2 = randomInt(1, 3);
    const w1 = randomInt(w2 + 1, w2 + 4);
    const n1 = randomInt(1, denominator - 2);
    const n2 = randomInt(n1 + 1, denominator - 1);
    const improper1 = w1 * denominator + n1;
    const improper2 = w2 * denominator + n2;
    const rawN = improper1 - improper2;
    const borrowedWhole = w1 - 1;
    const borrowedNumerator = n1 + denominator;
    const result = makeFractionOptions(rawN, denominator, [
      [(w1 - w2) * denominator + (n2 - n1), denominator],
      [rawN + denominator, denominator],
      [rawN - 1, denominator],
      [rawN + 1, denominator],
      [(w1 - w2) * denominator + Math.abs(n1 - n2), denominator]
    ], 'mixed');
    const improperResult = rawN;
    return baseQuestion(
      'subMixed', result.correct, result.options,
      `${w1} ${n1}/${denominator} − ${w2} ${n2}/${denominator} = ?`,
      [
        `Convert to improper fractions: ${w1} ${n1}/${denominator} = ${improper1}/${denominator} and ${w2} ${n2}/${denominator} = ${improper2}/${denominator}.`,
        `Subtract numerators: ${improper1} − ${improper2} = ${improperResult}.`,
        `Keep the denominator: ${improperResult}/${denominator}.`,
        `Simplify the result to ${result.correct}.`
      ],
      { w1, n1, w2, n2, denominator }
    );
  }

  function generateFractionOfQuantityQuestion() {
    const denominator = randomInt(2, 10);
    const numerator = randomInt(1, denominator - 1);
    const unit = randomInt(2, 12);
    const quantity = denominator * unit;
    const correctValue = numerator * unit;
    const result = makeWholeOptions(correctValue, [
      quantity / denominator,
      quantity * numerator,
      quantity - correctValue,
      correctValue + numerator,
      correctValue - numerator
    ]);
    return baseQuestion(
      'fractionOfQuantity', result.correct, result.options,
      `What is ${numerator}/${denominator} of ${quantity}?`,
      [
        `Divide the quantity by the denominator: ${quantity} ÷ ${denominator} = ${unit}.`,
        `Multiply by the numerator: ${unit} × ${numerator} = ${correctValue}.`
      ],
      { numerator, denominator, quantity }
    );
  }

  function generateOrderThreeQuestion() {
    let fractions;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      fractions = [0, 1, 2].map(() => {
        const d = randomInt(3, 12);
        return { n: randomInt(1, d - 1), d };
      });
      const values = fractions.map(item => item.n / item.d);
      const distinct = new Set(values.map(value => value.toFixed(10))).size === 3;
      const separated = Math.min(
        Math.abs(values[0] - values[1]),
        Math.abs(values[0] - values[2]),
        Math.abs(values[1] - values[2])
      ) >= 0.03;
      if (distinct && separated) break;
    }
    const sorted = [...fractions].sort((a, b) => a.n / a.d - b.n / b.d);
    const label = item => `${item.n}/${item.d}`;
    const correct = sorted.map(label).join(' < ');
    const permutations = [
      [fractions[0], fractions[1], fractions[2]],
      [fractions[0], fractions[2], fractions[1]],
      [fractions[1], fractions[0], fractions[2]],
      [fractions[1], fractions[2], fractions[0]],
      [fractions[2], fractions[0], fractions[1]],
      [fractions[2], fractions[1], fractions[0]]
    ].map(items => items.map(label).join(' < '));
    const options = [correct, ...shuffle(permutations.filter(option => option !== correct)).slice(0, 3)];
    const lcd = lcm(lcm(fractions[0].d, fractions[1].d), fractions[2].d);
    const converted = fractions.map(item => `${item.n * (lcd / item.d)}/${lcd}`);
    return baseQuestion(
      'orderThree', correct, shuffle(options),
      `Arrange ${fractions.map(label).join(', ')} from smallest to largest.`,
      [
        `Use common denominator ${lcd}.`,
        `Equivalent fractions: ${converted.join(', ')}.`,
        `Compare the numerators and order them: ${correct}.`
      ],
      { fractions }
    );
  }

  const GENERATORS = Object.freeze({
    multiply: generateMultiplyQuestion,
    divide: generateDivideQuestion,
    addMixed: generateAddMixedQuestion,
    subMixed: generateSubtractMixedQuestion,
    fractionOfQuantity: generateFractionOfQuantityQuestion,
    orderThree: generateOrderThreeQuestion
  });

  function generateQuestion(subtype) {
    const selected = subtype || WEIGHTED_TYPES[randomInt(0, WEIGHTED_TYPES.length - 1)];
    const generator = GENERATORS[selected];
    if (!generator) throw new Error(`Unknown advanced fraction subtype: ${selected}`);
    return generator();
  }

  function evaluateQuestion(question) {
    const data = question.solutionData;
    switch (question.meta.subtype) {
      case 'multiply':
        return formatMixed(data.n1 * data.n2, data.d1 * data.d2);
      case 'divide':
        return formatMixed(data.n1 * data.d2, data.d1 * data.n2);
      case 'addMixed': {
        const left = data.w1 * data.d1 + data.n1;
        const right = data.w2 * data.d2 + data.n2;
        return formatMixed(left * data.d2 + right * data.d1, data.d1 * data.d2);
      }
      case 'subMixed': {
        const left = data.w1 * data.denominator + data.n1;
        const right = data.w2 * data.denominator + data.n2;
        return formatMixed(left - right, data.denominator);
      }
      case 'fractionOfQuantity':
        return String((data.quantity / data.denominator) * data.numerator);
      case 'orderThree':
        return [...data.fractions]
          .sort((a, b) => a.n / a.d - b.n / b.d)
          .map(item => `${item.n}/${item.d}`)
          .join(' < ');
      default:
        throw new Error(`Cannot evaluate subtype ${question.meta.subtype}`);
    }
  }

  function validateQuestion(question, expectedSubtype) {
    const errors = [];
    if (!question || question.type !== 'mcq') errors.push('Question must be MCQ.');
    if (!question.meta || question.meta.mode !== 'FRAC' || question.meta.level !== 'HARD') {
      errors.push('Question metadata must identify HARD fraction mode.');
    }
    if (expectedSubtype && question.meta.subtype !== expectedSubtype) {
      errors.push(`Expected subtype ${expectedSubtype}, got ${question.meta.subtype}.`);
    }
    if (!Array.isArray(question.options) || question.options.length !== 4) {
      errors.push('Question must contain exactly four options.');
    } else {
      if (new Set(question.options).size !== 4) errors.push('Option text must be unique.');
      if (question.options.filter(option => option === question.correct).length !== 1) {
        errors.push('Correct option must appear exactly once.');
      }
      if (question.meta.subtype !== 'orderThree') {
        const values = question.options.map(parseAnswerValue);
        if (values.some(value => !Number.isFinite(value))) errors.push('Every option must parse as a number.');
        for (let i = 0; i < values.length; i += 1) {
          for (let j = i + 1; j < values.length; j += 1) {
            if (Math.abs(values[i] - values[j]) < 1e-10) errors.push('Equivalent numeric options are not allowed.');
          }
        }
      }
    }
    if (evaluateQuestion(question) !== question.correct) {
      errors.push(`Independent evaluation produced ${evaluateQuestion(question)}, not ${question.correct}.`);
    }
    if (!Array.isArray(question.solutionSteps) || question.solutionSteps.length < 2) {
      errors.push('Question needs worked solution steps.');
    }
    return errors;
  }

  function runValidation(samplesPerSubtype = 1000) {
    const report = {};
    for (const subtype of SUBTYPES) {
      const failures = [];
      for (let i = 0; i < samplesPerSubtype; i += 1) {
        try {
          const question = generateQuestion(subtype);
          const errors = validateQuestion(question, subtype);
          if (errors.length) failures.push({ index: i, errors, question });
        } catch (error) {
          failures.push({ index: i, errors: [error.message] });
        }
        if (failures.length >= 10) break;
      }
      report[subtype] = { samples: samplesPerSubtype, failures };
    }
    return report;
  }

  return Object.freeze({
    SUBTYPES,
    WEIGHTED_TYPES,
    gcd,
    lcm,
    simplifyFraction,
    formatFraction,
    formatMixed,
    parseAnswerValue,
    generateQuestion,
    evaluateQuestion,
    validateQuestion,
    runValidation
  });
});
