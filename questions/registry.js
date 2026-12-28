// A generator takes no arguments after its dependencies are bound. It returns
// { type, correct, questionText | (a, operator, b) }, plus options for MCQs.
// Preserve answer types and any visual, meta, solution, solutionData or solutionSteps.
function createQuestionRegistry({ random, shuffle }, generators) {
  const routes = new Map(Object.entries(generators));

  // Each shuffled deck spans player and round boundaries. A five-question
  // turn can finish partway through a deck, leaving the rest for the next player.
  function makeDeck(topics) {
    let remaining = [];
    return function draw() {
      if (!remaining.length) remaining = shuffle([...topics]);
      return remaining.pop();
    };
  }

  const nextMixedTopic = makeDeck(['DECIMAL', 'PERCENT', 'RATIO']);
  const nextAlgebraTopic = makeDeck(['ALGEBRA', 'INTEGER_ORDER']);
  const mixedModes = ['ADD', 'SUB', 'DIV', 'DECIMAL', 'PERCENT', 'RATIO'];

  function generate(mode) {
    if (mode === 'TOPIC_MIXED') mode = nextMixedTopic();
    else if (mode === 'ALGEBRA_MIXED') mode = nextAlgebraTopic();
    else if (mode === 'MIXED') mode = mixedModes[Math.floor(random() * mixedModes.length)];

    const generator = routes.get(mode) || routes.get('MULT');
    return generator();
  }

  return { generate, nextMixedTopic, nextAlgebraTopic };
}
