# Money & real-world word problems (Phase 10)

Select **Money · Real-World Problems (RM)** and Easy, Medium or Hard. Direct
links can use `?mode=MONEY&level=EASY` (or MEDIUM or HARD) on either the
launcher or core page. Money has its own saved difficulty.

| Level | Skills (one question from each during every turn) |
| --- | --- |
| Easy | Count Malaysian coins, RM to sen, sen to RM, total cost, change |
| Medium | Receipt total, budget balance, equal bill sharing, unit price, maximum affordable quantity |
| Hard | Percentage discount, reverse discount, ratio sharing, discounted receipt with change, comparing a percentage offer to a fixed reduction |

The questions use English and familiar Malaysian examples. These are simulated
prices and sentence-based problems, not actual shop quotations or illustrated
receipts. The levels indicate the complexity of the operations, not a certified
school-year or mastery classification.

## Invariants

- `questions/money.js` generates four distinct, consistently formatted choices
  and worked solution steps. Money calculations use integer sen (100 sen = RM1)
  before displaying ringgit to two decimal places. The given values ensure
  discounts, equal sharing and ratio parts are exact. Whole-item quantity
  questions deliberately round down; no fractional items can be purchased.
- Coin problems use 5, 10, 20 and 50 sen. Cash-change questions are constructed
  so that the amount tendered covers the total and the exact change is a
  multiple of five sen. Cash-rounding rules are not a separate skill.
- One match has three rounds of five questions per player, giving each of four
  learners 15 questions (60 total). The registry's deterministic per-match and
  per-seat deck gives each player every skill once per turn, even on resume.
  Operands and answer positions are drawn separately, so matching skill coverage
  does not establish identical difficulty for every randomly generated question.
- Difficulty is selected for the match. Money uses the same multiplier table
  as fractions (Easy 1, Medium 1.15, Hard 1.3). Existing streaks, speed bonuses,
  ranking and round transitions are unchanged.
- The working pad is available at every Money level. Incorrect answers show the
  generated working. Question metadata feeds the existing local learning
  journal automatically, with topic MONEY and actual level and skill.

## Compatibility

`selectedMoneyLevel` is independent of `selectedFractionLevel`. Money records
add `moneyLevel` to the saved match and completed match config. Older non-Money
records keep their formats and behavior. No new dependency, backend or network
storage is required. Learning observations remain local to the browser and are
not mastery certifications.

## Verification

Run `npm run test:core` for all generator and integration checks, including
7,500 seeded Money questions and 45 fixed-random boundary examples, plus the
complete four-player matches and saved difficulty. Run `npm run test:fractions`
for the existing 7,000-question validator and `npm run test:e2e` for Chromium
launcher, gameplay, wrong-answer feedback, progress and resume checks. Manual
desktop and mobile viewport checks are still useful for long prompts, wrapping
of choices, and working-pad behavior.
