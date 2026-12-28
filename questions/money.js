function createMoneyQuestions({ random, shuffle }, { formatTopicSolution }) {
  // All monetary inputs and calculations use integer sen. Only the labels
  // turn these into ringgit. data retains just the givens, in reading order.
  const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = items => items[integer(0, items.length - 1)];
  const rm = n => `RM${Math.floor(n / 100)}.${String(n % 100).padStart(2, '0')}`;
  const sen = n => `${n} sen`;
  const buns = n => `${n} buns`;

  // Prefer mistakes specific to the problem. Fixed offsets cover collisions
  // without retries, even if the random source returns the same value forever.
  function choices(answer, wrong, format = rm) {
    const step = format === buns ? 1 : 10;
    const values = [answer, ...wrong, answer - step, answer + step, answer + 2 * step, answer + 3 * step];
    return [...new Set(values.filter(n => n > 0))].slice(0, 4).map(format);
  }

  function problem(data, learningObjective, questionText, options, steps, mistake) {
    const correct = options[0];
    const distractors = mistake ? [{ answer: options[1], misconception: mistake }] : undefined;
    return {
      data, questionText, correct, options: shuffle(options), type: 'mcq',
      solution: formatTopicSolution(steps),
      meta: { learningObjective, answerFormat: 'mcq', ...(distractors && { distractors }) }
    };
  }

  function conversion(toSen) {
    const whole = integer(1, 9);
    const part = integer(1, 19) * 5;
    const amount = whole * 100 + part;
    return problem({ amount },
      toSen ? 'Convert ringgit to sen.' : 'Write a value in sen as ringgit.',
      toSen ? `How many sen is ${rm(amount)}?` : `How much is ${sen(amount)} in ringgit?`,
      choices(amount, [whole * 10 + part, amount + 100, whole * 100], toSen ? sen : rm),
      toSen ? [
        `Each ringgit is 100 sen. The ringgit part gives ${whole} × 100 = ${sen(whole * 100)}.`,
        `Add the remaining ${sen(part)} to get ${sen(whole * 100)} + ${sen(part)} = ${sen(amount)}.`
      ] : [
        `Divide ${sen(amount)} by 100 to get ${whole} ringgit with ${sen(part)} left.`,
        `Write the sen with two digits after the decimal point to get ${rm(amount)}.`
      ]);
  }

  const EASY = {
    countCoins() {
      const coins = [5, 10, 20, 50];
      const coin = pick(coins), other = pick(coins.filter(n => n !== coin));
      const n = integer(2, 5), m = integer(2, 5);
      const total = n * coin + m * other;
      return problem({ n, coin, m, other }, 'Count the value of Malaysian coins.',
        `Siti has ${n} coins worth ${sen(coin)} each and ${m} coins worth ${sen(other)} each. How many sen in all?`,
        choices(total, [coin + other, total - coin, total + other], sen), [
          `Count each group. ${n} × ${sen(coin)} = ${sen(n * coin)} and ${m} × ${sen(other)} = ${sen(m * other)}.`,
          `Add both groups. ${sen(n * coin)} + ${sen(m * other)} = ${sen(total)}.`
        ], 'Counted only one coin of each value.');
    },
    ringgitToSen: () => conversion(true),
    senToRinggit: () => conversion(false),
    totalCost() {
      const price = integer(10, 35) * 10, extra = integer(5, 20) * 10;
      const total = price + extra;
      return problem({ price, extra }, 'Add two prices in ringgit and sen.',
        `A curry puff costs ${rm(price)} and a drink costs ${rm(extra)}. How much do they cost together?`,
        choices(total, [Math.abs(price - extra), total + 100, total - 50]), [
          `Write both prices in sen. ${rm(price)} is ${sen(price)} and ${rm(extra)} is ${sen(extra)}.`,
          `Add the prices. ${sen(price)} + ${sen(extra)} = ${sen(total)} = ${rm(total)}.`
        ]);
    },
    change() {
      const paid = pick([500, 1000]), price = integer(12, paid / 10 - 1) * 10;
      const change = paid - price;
      return problem({ paid, price }, 'Find change from a ringgit note.',
        `Amir hands over a ${rm(paid)} note for a snack costing ${rm(price)}. How much change does he get?`,
        choices(change, [price, change - 100, change + 50, change - 50]), [
          `Subtract the cost from the amount paid. ${rm(paid)} − ${rm(price)} = ${rm(change)}.`,
          `Check by adding the cost and change. ${rm(price)} + ${rm(change)} = ${rm(paid)}.`
        ]);
    }
  };

  // Work backwards from a fair share to avoid a rounding rule or spare sen.
  function divideBill(sharing) {
    const count = integer(3, 8);
    const each = sharing ? integer(21, 49) * 25 : integer(7, 36) * 10;
    const total = count * each;
    return problem({ total, count },
      sharing ? 'Split a bill equally among friends.' : 'Find the unit price of an item.',
      sharing ? `A mamak stall bill of ${rm(total)} is split equally among ${count} friends. How much does each pay?`
        : `A pack costs ${rm(total)} for ${count} identical pens. How much does each pen cost?`,
      choices(each, [each + 50, each - 50, each + pick([-25, 25])]), [
        `Divide ${sen(total)} into ${count} equal parts. ${sen(total)} ÷ ${count} = ${sen(each)}.`,
        `That is ${rm(each)} each. Check that ${count} × ${rm(each)} = ${rm(total)}.`
      ]);
  }

  const MEDIUM = {
    receiptTotal() {
      const qty = integer(2, 5), price = integer(15, 40) * 10;
      const qty2 = integer(2, 6), extra = integer(5, 14) * 10;
      const total = qty * price + qty2 * extra;
      return problem({ qty, price, qty2, extra }, 'Calculate a receipt total from quantities and unit prices.',
        `Mei buys ${qty} notebooks at ${rm(price)} each and ${qty2} pencils at ${rm(extra)} each. What is the total?`,
        choices(total, [price + extra, qty * price + extra, total + price]), [
          `The notebooks cost ${qty} × ${rm(price)} = ${rm(qty * price)}.`,
          `The pencils cost ${qty2} × ${rm(extra)} = ${rm(qty2 * extra)}.`,
          `Add both costs. ${rm(qty * price)} + ${rm(qty2 * extra)} = ${rm(total)}.`
        ], 'Added unit prices without using quantities.');
    },
    budgetBalance() {
      const budget = pick([1000, 1500, 2000]);
      const qty = integer(3, 6), price = integer(8, 12) * 10, extra = integer(12, 25) * 10;
      const total = qty * price + extra, left = budget - total;
      return problem({ budget, qty, price, extra }, 'Find the remaining budget after several purchases.',
        `Ravi has ${rm(budget)}. He buys ${qty} satay sticks at ${rm(price)} each and juice for ${rm(extra)}. How much is left?`,
        choices(left, [left + extra, total, budget - price - extra]), [
          `The satay costs ${qty} × ${rm(price)} = ${rm(qty * price)}.`,
          `Include the juice. ${rm(qty * price)} + ${rm(extra)} = ${rm(total)}.`,
          `Subtract the total. ${rm(budget)} − ${rm(total)} = ${rm(left)}.`
        ], 'Left out the juice.');
    },
    equalShare: () => divideBill(true),
    unitPrice: () => divideBill(false),
    affordableQuantity() {
      const budget = pick([500, 1000, 1500]), price = integer(9, 16) * 10;
      const count = Math.floor(budget / price);
      return problem({ budget, price }, 'Find the maximum quantity within a budget.',
        `Aina has ${rm(budget)}. Buns cost ${rm(price)} each. How many whole buns can she buy at most?`,
        choices(count, [count + 1, count - 1, count + pick(count > 3 ? [-2, 2] : [2])], buns), [
          `${sen(budget)} ÷ ${sen(price)} gives ${count} with ${sen(budget % price)} left.`,
          `One more would cost ${rm((count + 1) * price)} in total, above her budget. She can buy ${buns(count)}.`
        ]);
    }
  };

  // Whole-ringgit starting prices and rates in multiples of 5% keep all
  // discounts divisible by 5 sen, including the reverse-discount problems.
  const rate = () => pick([10, 15, 20, 25, 30, 40]);
  function salePrice(reverse) {
    const price = integer(18, 85) * 100, percent = rate();
    const saving = price * percent / 100, sale = price - saving;
    if (reverse) {
      return problem({ sale, percent }, 'Recover the original price after a percentage discount.',
        `A school bag now costs ${rm(sale)} after a ${percent}% discount. What was the original price?`,
        choices(price, [sale, price + 100, price + pick([-100, 200])]), [
          `The sale price is 100% − ${percent}% = ${100 - percent}% of the original price.`,
          `Find 1% by dividing ${rm(sale)} by ${100 - percent}. This gives ${rm(price / 100)}.`,
          `Multiply by 100 for the original price. ${rm(price / 100)} × 100 = ${rm(price)}.`
        ]);
    }
    return problem({ price, percent }, 'Calculate the price after a percentage discount.',
      `A batik shirt costs ${rm(price)}. A shop takes ${percent}% off. What is the sale price?`,
      choices(sale, [saving, price + saving, price - percent * 100]), [
        `Find the discount. ${rm(price)} × ${percent} ÷ 100 = ${rm(saving)}.`,
        `Subtract it from the price. ${rm(price)} − ${rm(saving)} = ${rm(sale)}.`
      ], 'Gave the saving instead of the sale price.');
  }

  const HARD = {
    discount: () => salePrice(false),
    reverseDiscount: () => salePrice(true),
    ratioShare() {
      const [first, second] = pick([[2, 3], [3, 2], [3, 4], [4, 5], [5, 3]]);
      const part = integer(5, 30) * 50, total = part * (first + second);
      return problem({ total, first, second }, 'Divide money in a given ratio.',
        `Farah and Wei share ${rm(total)} in the ratio ${first}:${second}, respectively. How much does Farah get?`,
        choices(first * part, [second * part, part, total / 2]), [
          `There are ${first} + ${second} = ${first + second} equal parts.`,
          `One part is ${rm(total)} ÷ ${first + second} = ${rm(part)}.`,
          `Farah gets ${first} parts, so she gets ${first} × ${rm(part)} = ${rm(first * part)}.`
        ], 'Calculated the other person’s share.');
    },
    receiptChange() {
      const qty = integer(2, 4), price = integer(4, 9) * 100, extra = integer(3, 10) * 100;
      const percent = rate(), paid = pick([5000, 10000]);
      const total = qty * price + extra, saving = total * percent / 100;
      const change = paid - total + saving;
      return problem({ qty, price, extra, percent, paid }, 'Find change after a discount on an entire bill.',
        `Nora buys ${qty} rice meals at ${rm(price)} each and fruit for ${rm(extra)}. The whole bill is ${percent}% off. What change does she get from ${rm(paid)}?`,
        choices(change, [paid - total, paid - total - saving, total - saving, change - extra]), [
          `First add the purchases. ${qty} × ${rm(price)} + ${rm(extra)} = ${rm(total)}.`,
          `The discount is ${rm(total)} × ${percent} ÷ 100 = ${rm(saving)}.`,
          `The bill is ${rm(total)} − ${rm(saving)} = ${rm(total - saving)}.`,
          `The change is ${rm(paid)} − ${rm(total - saving)} = ${rm(change)}.`
        ], 'Ignored the discount.');
    },
    compareOffers() {
      const price = integer(30, 85) * 100, percent = rate();
      const saving = price * percent / 100;
      const gap = integer(2, 10) * 25;
      const fixed = saving + pick([-gap, gap]);
      const winner = saving > fixed ? 'A' : 'B';
      const other = winner === 'A' ? 'B' : 'A';
      const answer = `${winner} by ${rm(gap)}`;
      const wrong = rm(gap + pick([-25, 25]));
      return problem({ price, percent, fixed }, 'Compare a percentage discount with a fixed saving.',
        `A racket costs ${rm(price)}. Offer A takes ${percent}% off. Offer B takes ${rm(fixed)} off. Which offer saves more, and by how much?`,
        [answer, `${other} by ${rm(gap)}`, `A by ${wrong}`, `B by ${wrong}`], [
          `Offer A saves ${rm(price)} × ${percent} ÷ 100 = ${rm(saving)}. Offer B saves ${rm(fixed)}.`,
          `Subtract the smaller saving from the larger. ${rm(Math.max(saving, fixed))} − ${rm(Math.min(saving, fixed))} = ${rm(gap)}.`,
          `The better deal is offer ${answer}.`
        ], 'Selected the smaller saving.');
    }
  };

  const levels = { EASY, MEDIUM, HARD };
  function subtypes(level) {
    if (!Object.hasOwn(levels, level)) throw new RangeError('Unknown money level');
    return Object.keys(levels[level]);
  }

  function generate(level, subtype = pick(subtypes(level))) {
    if (!subtypes(level).includes(subtype)) throw new RangeError('Unknown money skill for level');
    const q = levels[level][subtype]();
    Object.assign(q.meta, { topic: 'MONEY', subtype, difficulty: level });
    return q;
  }

  return { generate, subtypes };
}
