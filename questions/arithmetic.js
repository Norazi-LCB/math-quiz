function createArithmeticQuestions({ random, shuffle }, config) {
  function addition() {
    const a = Math.floor(random() * 90) + 10; // 10..99
    const b = Math.floor(random() * 90) + 10; // 10..99
    return {
      a, b, correct: a + b, operator: '+', type: 'input',
      meta: {
        topic: 'ADD', subtype: 'add', difficulty: 'EASY', answerFormat: 'input',
        learningObjective: 'Add two two-digit numbers.'
      }
    };
  }

  function subtraction() {
    const a = Math.floor(random() * 98) + 3; // 3..100
    const b = Math.floor(random() * (a - 2)) + 1; // 1..a-2
    return {
      a, b, correct: a - b, operator: '−', type: 'input',
      meta: {
        topic: 'SUB', subtype: 'subtract', difficulty: 'EASY', answerFormat: 'input',
        learningObjective: 'Subtract whole numbers up to 100.'
      }
    };
  }

  function division() {
    // Build the dividend from a whole quotient so division is always exact.
    const ans = Math.floor(random() * 11) + 2; // 2..12
    const factor = Math.floor(random() * 11) + 2; // 2..12
    const a = ans * factor;
    const b = factor;

    const correct = ans;
    const choices = new Set([correct]);
    while (choices.size < 4) {
      let offset = Math.floor(random() * 5) - 2;
      if (offset === 0) offset = 3;
      const val = correct + offset;
      if (val > 0) choices.add(val);
    }
    return {
      a, b, correct, operator: '÷', options: shuffle([...choices]), type: 'mcq',
      meta: {
        topic: 'DIV', subtype: 'divide', difficulty: 'EASY', answerFormat: 'mcq',
        learningObjective: 'Divide whole numbers without a remainder.'
      }
    };
  }

  function multiplication() {
    const baseList = (config.baseTables && config.baseTables.length)
      ? config.baseTables
      : [2];
    const a = baseList[Math.floor(random() * baseList.length)];
    const bMin = config.otherMin ?? 1;
    const bMax = config.otherMax ?? 12;
    const b = Math.floor(random() * (bMax - bMin + 1)) + bMin;

    const correct = a * b;
    const choices = new Set([correct]);
    while (choices.size < 4) {
      let offset = Math.floor(random() * 7) - 3; // -3..3
      if (offset === 0) offset = 4;
      const cand = correct + offset * a;
      if (cand > 0) choices.add(cand);
    }
    return {
      a, b, correct, operator: '×', options: shuffle([...choices]), type: 'mcq',
      meta: {
        topic: 'MULT', subtype: 'multiply', difficulty: 'EASY', answerFormat: 'mcq',
        learningObjective: 'Recall multiplication facts.'
      }
    };
  }

  return { ADD: addition, SUB: subtraction, DIV: division, MULT: multiplication };
}
