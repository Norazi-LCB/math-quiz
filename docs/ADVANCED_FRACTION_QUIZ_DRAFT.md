# Advanced Fraction Quiz Draft

Repository reviewed: `Norazi-LCB/math-quiz`

## 1. Existing fraction progression

### Easy
- Identify a shaded fraction
- Find an equivalent fraction
- Compare fractions with the same numerator or denominator
- Simplify familiar proper fractions
- Visual pie hints

### Medium
- Add fractions with unlike denominators
- Subtract fractions with unlike denominators
- Compare unlike fractions using cross multiplication
- Convert a mixed number to an improper fraction
- Worked solution / chalkboard feedback

## 2. Existing Hard-level defect

`FRACTION_LEVEL_CONFIG.HARD.enabled` is currently `false`, but the level button is not disabled from that configuration.

When Hard is selected, `generateFractionQuestion()` falls through to the Easy generator, while `getScoreMultiplier()` still applies the Hard 1.3× multiplier.

Before release:

1. Disable the Hard button when `enabled === false`.
2. Enable it only after `generateHardFractionQuestion()` is implemented and validated.
3. Assert that every Hard question has `meta.level === "HARD"`.

## 3. Proposed Advanced / Hard question families

Use MCQ for the first release because the current input path uses `parseInt()` and cannot safely accept fraction or mixed-number answers.

### A. Multiply two fractions — weight 2

Example:

`3/4 × 2/5 = ?`

Skills:
- Multiply numerators and denominators
- Simplify to lowest terms
- Support proper and improper answers

Distractors:
- Add numerators and denominators
- Multiply numerator only
- Correct but unsimplified answer
- Reciprocal mistake

### B. Divide two fractions — weight 2

Example:

`5/6 ÷ 2/3 = ?`

Skills:
- Keep-change-flip
- Multiply by the reciprocal
- Simplify
- Preserve improper form unless mixed form is explicitly requested

Distractors:
- Divide straight across
- Flip the first fraction
- Multiply without flipping
- Correct but unsimplified answer

### C. Add mixed numbers — weight 2

Example:

`1 2/3 + 2 3/4 = ?`

Skills:
- Convert mixed numbers to improper fractions
- Find the LCD
- Add and simplify
- Return a canonical mixed number

Include:
- Questions without carrying
- Questions where the fractional sum exceeds one

### D. Subtract mixed numbers with regrouping — weight 2

Example:

`4 1/5 − 2 3/5 = ?`

Skills:
- Borrow one whole
- Rewrite the fractional part
- Subtract and simplify

This family needs especially clear worked feedback.

### E. Fraction of a quantity — weight 1

Example:

`What is 3/8 of 48?`

Skills:
- Divide by the denominator
- Multiply by the numerator
- Produce a whole-number answer

Use quantities that divide cleanly in the first release.

### F. Order three fractions — weight 1

Example:

`Arrange 2/3, 5/8, 3/4 from smallest to largest.`

Skills:
- Compare multiple fractions
- Use common denominators or cross multiplication

Each MCQ option should be a complete ordering.

## 4. Recommended weighted pool

```js
const types = [
  "multiply", "multiply",
  "divide", "divide",
  "addMixed", "addMixed",
  "subMixed", "subMixed",
  "fractionOfQuantity",
  "orderThree"
];
```

With seven questions per player, this gives variety while keeping the core advanced operations common.

## 5. Question object contract

Continue the existing structure:

```js
{
  correct: "4 5/12",
  options: ["4 5/12", "3 5/12", "4 1/12", "53/24"],
  type: "mcq",
  questionText: "1 2/3 + 2 3/4 = ?",
  solution: "<div>...</div>",
  solutionData: { ... },
  meta: {
    mode: "FRAC",
    level: "HARD",
    subtype: "addMixed"
  }
}
```

## 6. Helpers required

### Canonical formatting

Add:

```js
toMixedNumber(numerator, denominator)
fmtMixedText(whole, numerator, denominator)
```

Canonical policy:

- Zero: `0`
- Proper fraction: simplified `n/d`
- Improper fraction: simplified `n/d`, unless mixed form is requested
- Mixed number: `w n/d`
- Mixed fractional part must always be proper and simplified

### Fraction value parser

Extend `parseFracVal()` to support:

- `3/4`
- `7/4`
- `1 3/4`
- Whole numbers

This is needed for equivalent-value detection and “correct value but not simplified” feedback.

### Advanced distractor builder

Do not reuse `makeFracDistractors()` unchanged because it rejects improper fractions and assumes values are no greater than one.

Suggested interface:

```js
makeAdvancedFractionOptions({
  correctNumerator,
  correctDenominator,
  answerFormat,
  distractors
})
```

Requirements:

- Exactly four display-unique options
- One canonical correct answer
- No duplicate numeric values, except an intentional unsimplified trap
- Support proper, improper, mixed and whole-number results

## 7. Worked-solution builders

Add focused builders:

```js
buildMultiplyFractionSolution()
buildDivideFractionSolution()
buildAddMixedSolution()
buildSubtractMixedSolution()
buildFractionOfQuantitySolution()
buildOrderThreeSolution()
```

Each solution should have no more than four compact steps.

The chalkboard modal should be based on question capability (`q.solution` or `q.solutionData`), not hard-coded to Medium only.

## 8. UI behaviour

- Keep the label as either `Hard` or rename it to `Advanced`, consistently
- Disable the button until all Hard generators are ready
- No persistent pie hints in Hard
- Wrong answers require manual “Next” after the worked explanation
- Correct answers retain auto-advance
- Keep the 1.3× score multiplier initially

## 9. Fairness and generation constraints

Every generated question must satisfy:

- Denominator is never zero
- Division divisor is never zero
- Final answer is canonical and simplified
- No negative result in the first release
- No ambiguous MCQ choices
- No duplicate option text
- No unintended equivalent answer choices
- Mixed fractional part is proper and simplified
- Fraction-of-quantity result is a whole number
- Order-three operands have three distinct values
- Generator terminates without recursive retry loops

## 10. Validation plan

Add a browser-independent Node validation script that samples at least 1,000 questions per subtype.

Assert:

- Four options where four are expected
- Correct answer appears exactly once canonically
- Every option parses successfully
- Metadata is `mode: FRAC`, `level: HARD`, and the expected subtype
- Independently recomputed mathematics matches the answer
- No recursion overflow or generation failure
- All six question families are reachable

Manual checks:

- Hard selection persists through reload
- Resume-game state preserves Hard
- Wrong-answer solution advances exactly once
- Score multiplier is 1.3×
- Hard never serves an Easy or Medium question
- Easy and Medium behaviour remains unchanged

## 11. Suggested implementation order

1. Fix level enable/disable behaviour.
2. Add canonical formatting and mixed-number parsing.
3. Add multiplication and division generators.
4. Add mixed-number addition and subtraction.
5. Add fraction-of-quantity and ordering generators.
6. Generalise chalkboard feedback.
7. Add generator validation script.
8. Enable Hard only after validation passes.

## 12. Acceptance criteria

- Hard produces only `meta.level === "HARD"` questions.
- All six proposed question families are reachable.
- Each answer is mathematically correct and canonical.
- No question contains two equivalent correct choices.
- Worked solutions match the generated operands and answer.
- Hard selection, scoring, persistence and history continue to work.
- Existing Easy and Medium behaviour does not regress.
