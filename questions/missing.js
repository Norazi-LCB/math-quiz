function createMissingQuestion({ random, shuffle }, config) {
  const skills = {
    MULT: { subtype: 'multiply', learningObjective: 'Find a missing factor in a product.' },
    ADD: { subtype: 'add', learningObjective: 'Find a missing addend in a sum.' },
    SUB: { subtype: 'subtract', learningObjective: 'Find a missing number in a subtraction equation.' },
    DIV: { subtype: 'divide', learningObjective: 'Find a missing dividend or quotient.' }
  };

  return function generateMissingQuestion() {
    const missingTypes = ["MULT", "ADD", "SUB", "DIV"];
    const missingMode = missingTypes[Math.floor(random() * missingTypes.length)];

    let correct, questionText, distractorRange;

    if (missingMode === "MULT") {
      const baseList = (config.baseTables && config.baseTables.length)
        ? config.baseTables : [2];
      const a = baseList[Math.floor(random() * baseList.length)];
      const bMin = config.otherMin ?? 1;
      const bMax = config.otherMax ?? 12;
      const b = Math.floor(random() * (bMax - bMin + 1)) + bMin;
      const product = a * b;
      const hideFirst = random() < 0.5;
      correct = hideFirst ? a : b;
      questionText = hideFirst ? `___ × ${b} = ${product}` : `${a} × ___ = ${product}`;
      distractorRange = 4;
    } else if (missingMode === "ADD") {
      // a + b = sum, hide either a or b
      const a = Math.floor(random() * 50) + 5;  // 5..54
      const b = Math.floor(random() * 50) + 5;  // 5..54
      const sum = a + b;
      const hideFirst = random() < 0.5;
      correct = hideFirst ? a : b;
      questionText = hideFirst ? `___ + ${b} = ${sum}` : `${a} + ___ = ${sum}`;
      distractorRange = 5;
    } else if (missingMode === "SUB") {
      // a - b = diff, hide either a or b
      const diff = Math.floor(random() * 30) + 1; // 1..30
      const b = Math.floor(random() * 30) + 1;    // 1..30
      const a = diff + b;
      const hideFirst = random() < 0.5;
      correct = hideFirst ? a : b;
      questionText = hideFirst ? `___ − ${b} = ${diff}` : `${a} − ___ = ${diff}`;
      distractorRange = 5;
    } else { // DIV
      // a ÷ b = quotient, hide either a or quotient
      const b = Math.floor(random() * 11) + 2;       // 2..12
      const quotient = Math.floor(random() * 11) + 2; // 2..12
      const a = b * quotient;
      const hideFirst = random() < 0.5;
      correct = hideFirst ? a : quotient;
      questionText = hideFirst ? `___ ÷ ${b} = ${quotient}` : `${a} ÷ ${b} = ___`;
      distractorRange = 4;
    }

    const choices = new Set([correct]);
    while (choices.size < 4) {
      let offset = Math.floor(random() * (distractorRange * 2 + 1)) - distractorRange;
      if (offset === 0) offset = distractorRange + 1;
      const cand = correct + offset;
      if (cand > 0) choices.add(cand);
    }
    return {
      correct, options: shuffle([...choices]), type: 'mcq', questionText,
      meta: { topic: 'MISSING', ...skills[missingMode], difficulty: 'MEDIUM', answerFormat: 'mcq' }
    };
  };
}
