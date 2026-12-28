// A generator may take a match turn after its dependencies are bound. It returns
// { type, correct, questionText | (a, operator, b) }, plus options for MCQs.
// Built-in generators describe the delivered skill in meta, even for mixed modes:
// { topic, subtype, difficulty, learningObjective, answerFormat, distractors? }.
// Pass through answer types, visuals, fraction levels and solution fields unchanged.
function createQuestionRegistry({ random, shuffle }, generators) {
  const routes = new Map(Object.entries(generators));

  // Standalone previews and generator tests draw freely without touching a match.
  function makeDeck(topics) {
    let remaining = [];
    return function draw() {
      if (!remaining.length) remaining = shuffle([...topics]);
      return remaining.pop();
    };
  }

  const topics = ['DECIMAL', 'PERCENT', 'RATIO'];
  const algebra = ['ALGEBRA', 'INTEGER_ORDER'];
  const mixedModes = ['ADD', 'SUB', 'DIV', ...topics];
  const pools = new Map([['TOPIC_MIXED', topics], ['ALGEBRA_MIXED', algebra], ['MIXED', mixedModes]]);
  const nextMixedTopic = makeDeck(topics);
  const nextAlgebraTopic = makeDeck(algebra);

  // Only topic order is repeatable. Operands and answer positions still use
  // fresh randomness. A reload can reconstruct a turn from the saved match ID.
  function deckRandom(key) {
    let seed = 0;
    for (const ch of key) seed = (Math.imul(31, seed) + ch.charCodeAt(0)) >>> 0;
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  }

  function matchTopic(pool, { matchId, seat, done, block }) {
    // Deal consecutive slices of a repeating cycle, then shuffle each seat's
    // slice. Thus 3 turns of 5 give 5 of each topic, or the same 8/7 split
    // for every seat when the cycle has length 2.
    const order = shuffle([...pool], deckRandom(String(matchId)));
    const start = done - done % block;
    const turn = Array.from({ length: block }, (_, i) => order[(start + i) % order.length]);
    return shuffle(turn, deckRandom(`${matchId}:${seat}:${start}`))[done % block];
  }

  function generate(mode, turn) {
    if (turn && pools.has(mode)) mode = matchTopic(pools.get(mode), turn);
    else if (mode === 'TOPIC_MIXED') mode = nextMixedTopic();
    else if (mode === 'ALGEBRA_MIXED') mode = nextAlgebraTopic();
    else if (mode === 'MIXED') mode = mixedModes[Math.floor(random() * mixedModes.length)];

    const generator = routes.get(mode) || routes.get('MULT');
    return generator(turn);
  }

  return { generate, matchTopic, nextMixedTopic, nextAlgebraTopic };
}
