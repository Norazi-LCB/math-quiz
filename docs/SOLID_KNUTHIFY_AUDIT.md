# Phase 7 · SOLID and Knuthify audit

**Original Phase 7 decision.** Keep the browser extraction on the review branch pending real browser checks. The Node comparisons found no gameplay differences in the exercised matches. The audit covers the [Phase 5 baseline](https://github.com/Norazi-LCB/math-quiz/commit/e8966c0816e94ed56651bbe781abda39dcfc0128) through [the last Phase 7 code change](https://github.com/Norazi-LCB/math-quiz/commit/78fe5ea4b9501a73aabca1b008d6c7b83130681b).

## Browser verification and fixes after the audit

[Draft PR #3](https://github.com/Norazi-LCB/math-quiz/pull/3) runs the tests on Ubuntu 24.04 because the locked Playwright release could not install Chromium on Ubuntu 26.04. The [pre-fix Chromium run](https://github.com/Norazi-LCB/math-quiz/actions/runs/52268467141) passed all 19 existing tests. Check the latest PR run for the expanded suite.

- The summary and Proceed now use the same eligibility calculation. The ready screen saves the next player with the new targets before a reload can restore the wrong turn.
- The timer treats zero as a valid timestamp and interval ID. Only null means inactive.
- If the Hard engine is missing or throws, the quiz uses the existing Medium fallback. The selected match mode, round plan and multiplier stay unchanged.
- Resume rejects invalid rosters and out-of-range indices before updating the live session. Corrupt history documents are preserved. The result screen warns when it cannot record a match.
- Legacy redirects preserve mode and level through the launcher. The iframe receives its source once, before gameplay starts.

The sections below describe the original audit baseline.

## How a turn works

The [core page](../multiplication_quiz_core.html) loads [configuration](../quiz_config.js) and the [browser controller](../quiz_browser.js) after the quiz controls. The controller binds persistent listeners once. It reads the current selection, asks the question registry for a question and supplies a submission callback to the quiz view. The timer uses elapsed time, including when the clock is hidden. The view owns controls that exist only for one question.

On submission the controller stops the timer, asks [QuizSession](../session.js) to score the answer and applies the returned fields to the live player. It updates the view and saves the game. A correct answer schedules the next question. A wrong answer waits for Next or the chalkboard. The chalkboard looks up its elements when opened because the markup follows the browser script.

## Design findings

| Principle | Evidence | Remaining constraint |
| --- | --- | --- |
| Single responsibility | Session rules calculate decisions, storage serializes records, history aggregates matches, and the three views render the UI. | The controller also hosts legacy wrappers, mutable game state and module setup. Keep new math and scoring rules in their own modules. |
| Open/closed | A new direct family can be registered without editing the dispatcher. The isolated DOUBLE test demonstrates this. | New shuffled pools still need explicit deck rules and setup controls. |
| Liskov substitution | A family returns a typed answer with either prompt text or arithmetic operands. The 16 seeded route checks preserve answer types, options, solutions and metadata. | Input, comparison and four-choice questions have different shapes. Consumers must branch on type and optional fields. |
| Interface segregation | The timer accepts clock, scheduler, cancellation and display functions. Storage and history take separate collaborators. | The quiz view still takes many DOM references. Splitting that interface is worthwhile only if another consumer needs a smaller part. |
| Dependency inversion | The session and registry tests run without browser globals. History accepts time and randomness. The page supplies storage and timers. | The Hard engine and some shared fraction helpers still call Math.random directly. Test overrides depend on lookup at draw time. |

## Explanation and math review

- [Hard fractions](../advanced_fraction_engine.js) validate the denominator before normalizing zero. The new test checks both 0/0 and 0/−4, sign normalization and the negative mixed-number round trip.
- [Medium fractions](../questions/fractions-medium.js) convert each numerator to common units before adding. Keep the raw numerator and denominator for the worked solution. A deliberately unreduced choice can trigger simplification feedback.
- [Algebra](../questions/algebra.js) constructs a product from a nonzero factor and a known answer to guarantee an integer solution. [Decimals](../questions/topics.js) already explain why arithmetic uses integer hundredths.
- [Scoring](../session.js) counts the current answer toward the streak before awarding points. Round targets accumulate while match maxima stay fixed. The tests cover both, including unequal limits on older saves.

## Compatibility and follow-up

1. **Browser verification is outstanding.** Run the existing Playwright suite on a checkout with the pinned test package and browsers installed. Check the launcher iframe, direct entry, real keyboard focus, audio, modal continuation, replay and close controls. The new page requires both browser scripts to be served with the existing assets.
2. **Round-boundary reload.** The page still saves increased targets before changing the active player. Reloading on the ready screen can restore the previous player. A fix should include a revised save-order test.
3. **Timer starting at zero.** The existing falsy start check treats a timestamp of exactly zero as idle. This can skip cancellation. A separate fix should distinguish null from zero and cover a clock starting at zero.
4. **Hard fallback.** A missing engine yields Medium, while a throwing engine yields Easy. The regression suite records both. Decide the intended rule before changing either path.
5. **Existing integration contracts.** A top-level GAME_CONFIG binding remains distinct from a window property of the same name. The generated match-history View button still calls the global showMatchDetails function. Four static replay and close buttons now use IDs and event listeners. The older page routes and storage keys are unchanged.

## Verification record

| Check | Result |
| --- | --- |
| npm run test:core | 67 passed, including 56 existing tests, six pre-extraction checks and five additional checks |
| npm run test:fractions | 7,000 generated questions and the mixed-number regression passed |
| Temporary Phase 5 differential replay | 1,144 simulated checkpoints matched across 16 completed matches on every code commit |
| npm run test:e2e | Could not run. The environment lacked @playwright/test and the available playwright command did not support test. |

The replay used the Node VM harness with a fixed date, seeded generation, controlled elapsed time and a wrong answer every third question. It compared simulated element values, classes, rendered markup, attributes, storage and ticker state. Both runs included the four new button IDs in the simulated element map. This comparison does not establish visual layout, browser event propagation or audio playback.
