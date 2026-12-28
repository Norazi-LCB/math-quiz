# Phase 14 — Measurement & Unit Conversions

Metric length, mass and capacity conversions are available in competition and
individual practice. All three levels contain five skills.

| Easy | Medium | Hard |
| --- | --- | --- |
| cm → mm | mm → m | Trail distance (km and m) |
| m → cm | m → km | Flour remaining (kg and g) |
| km → m | g → kg | Comparing lengths (m and cm) |
| kg → g | Decimal L → mL | Total liquid volume |
| L → mL | Compound m and cm | Equal shares of a volume |

## Exact arithmetic and worked explanations

Store quantities as integer millimetres, grams or millilitres, and use the
corresponding powers of ten for display. For example, 1 mm is exactly 0.001 m;
1001 g is exactly 1.001 kg. Formatting uses integer quotient and remainder,
not binary floating-point rounding. Keep all four choices in the requested
unit and compare quantities before formatting, so duplicate distractors are
removed. Deterministic positive alternatives fill any remaining slots.
Each question has its actual topic, subtype, difficulty, objective and
answer format, and worked steps explain the conversion and relevant arithmetic.

Questions are text-based; no visual ruler, scale or measuring cylinder is
introduced in this phase. No imperial conversions or approximation questions.

## Competition and learning evidence

Launch Measurement from setup or use `/?mode=MEASUREMENT&level=HARD`.
Difficulty is stored separately from Money, Time and Fractions; an unfinished
match resumes its original level. The existing round-robin policy deals each
player five distinct skills per turn for three rounds (15 questions per player).
The existing multipliers 1, 1.15 and 1.3 apply; no adaptive changes to competition.

Select Measurement in Individual practice at a fixed level, or Adaptive.
The existing [adaptive rules](ADAPTIVE_MASTERY.md) move one level at a time
based on actual answers, and recent evidence is isolated by learner and topic.
Targeted revision selects the learner's concrete previously missed subtype.
Mastery is derived from recent retained observations; there is no new storage
schema, dependency or network service.

## Verification

- `npm run test:core`: 185 Node regressions, including 7,500 seeded Measurement
  questions, 45 constant-random boundary cases and exact decimal assertions.
- Three complete competitive matches verify skill balance, scoring, recovery
  and learning metadata. Practice checks promotion to Hard, demotion back to
  Easy, learner/topic isolation and targeted revision/mastery.
- `npm run test:fractions`: 7,000 existing advanced fraction cases.
- Four additional Playwright tests are prepared for local execution, not run
  in hosted CI. See [LOCAL_VERIFICATION.md](LOCAL_VERIFICATION.md).
