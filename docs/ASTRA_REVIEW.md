# Math Quiz | Astra review and proposed module map

GPT-6.3 Astra reviewed [4973191](https://github.com/Norazi-LCB/math-quiz/tree/4973191f295053a07a46499a6893567375009e7b) against the [refactor brief](SOLID_KNUTHIFY_PREP.md). Line references below refer to that revision of [the core page](../multiplication_quiz_core.html) unless another path is given.

**Start with regression tests, then extract one question family.** Keep the page in charge of browser events and live state during that first move. The highest risk is changing when the quiz changes state, especially between answering, saving and advancing to the next player. No runtime changes are part of this review.

## Findings to pin down before moving code

1. **A reload can change whose turn it is.** The Proceed handler (2060–2107) raises all targets at the round boundary and saves before assigning the next player index. Compare uninterrupted play with a reload at the next ready screen. Record the saved index and the visible player separately. Treat any fix as a separate decision.
2. **Hard has two fallback paths.** With no advanced engine, the dispatcher returns Medium. An exception from the engine falls through to Easy (776–803). Test both paths and the successful Hard path. Keep the selected level separate from the returned question metadata.
3. **Tests and markup call into the script directly.** [Math topics](../tests/math-topics.spec.js) calls `generateQuestion`, `generatePercentQuestion`, `generateAlgebraQuestion`, `generateIntegerOrderQuestion` and `handleAnswer(player, chosen, correct, seconds, q)`. The player may be a detached object. Keep mutating the supplied player. Resolve randomness at call time with `() => Math.random()` so late test overrides still work. [Resume](../tests/resume_and_modal.spec.js) calls `saveGameState`. Inline admin handlers call `showMatchDetails` (2234).
4. **Global bindings have different meanings.** The [working pad test](../tests/working-pad.spec.js) sets `window.GAME_CONFIG`, but the page reads a separate top-level `const GAME_CONFIG` (264). The test also changes `players[currentPlayerIndex]` and uses `getPlayerTargetQuestions` and `showQuestion`. Keep these live bindings in the classic script. Copying values onto a new object would break direct mutations. Decide separately whether configuration overrides should be supported.
5. **The launcher differs from the README.** [index.html](../index.html) embeds the core in `#mainQuizFrame`. Hard starts inline (354–361, 1966–1991). Test both the frame and direct core route. Avoid reintroducing a page switch based on the README.

## Proposed module map

Use plain functions and ordered classic scripts. The names below describe proposed destinations. Keep the core as the entry point and leave `old_core.html` untouched.

| Destination | Source lines | Responsibility |
| --- | --- | --- |
| `quiz_config.js` | 264–343, 1626–1631 | Player and table defaults, multipliers and round plans. Pass mode and level explicitly. |
| `questions/registry.js` | 306–321, 758–803, 1258–1278 | Select a family using mode, level, supplied random function and session decks. Delegate Hard to the existing browser engine and retain its Node export. |
| `questions/arithmetic.js`, `questions/topics.js`, `questions/fractions.js` | 1280–1386, 977–1257, 523–942 respectively | Generate arithmetic and missing numbers, decimal through integer-order topics, and Easy/Medium fractions. Preserve worked solutions. |
| `session.js` | 380–388, 469–521, 943–950, 1464–1512, 1633–1672, 1753–1757, 2064–2113 | Own players, selection, match ID, turns, decks, score, rank and round transitions. Return the next action to the controller. |
| `storage.js`, `history.js` | 1799–1924, 1997–2059, 2162–2167, 2240–2299 | Read legacy saves, restore preferences, append matches and aggregate results. Supply storage, ID and timestamp functions from the browser. |
| `quiz_view.js`, `solutions.js`, `admin_view.js` | 391–419, 1388–1624, 1661–1796, 1925–1938, 2115–2653 | Render the game, working pad, feedback, chalkboard, SVG, leaderboard and admin views. Keep DOM IDs, classes, callbacks and wording. |
| `quiz_browser.js` and core wrappers | 347–467, 952–975, 1586–1623, 1735–1745, 1941–2113 | Wire events once, preserve both Start listener phases, connect URL selection, time, audio, randomness and storage. Keep global callers working. |

The browser controller asks the registry for a question and the session for the result of an answer. It applies storage, timer and view effects in their existing order. Generators and session rules should work without the DOM or local storage.

## Contracts that explain the design

- **Question shape.** Keep `type`, `correct`, and either `questionText` or `a`, `operator`, `b`. Preserve optional `options`, `visual`, `meta`, `solution`, `solutionData` and `solutionSteps`. Comparison questions may have two choices. Input questions ignore empty submissions and use `parseInt`. Preserve string and numeric types because scoring uses strict equality. Medium can offer an equivalent unreduced distractor for simplification feedback. Hard checks equivalent numeric choices separately from ordering questions.
- **Randomness.** Ordinary `MIXED` samples six families independently. The decimal/percentage/ratio and algebra/integer-order decks each span players and rounds. Preserve draw order and the Medium pool weights of 3/3/2/2. Keep same-denominator generators outside that pool.
- **Scoring and feedback.** Increment the streak before calculating the bonus. Add 100, speed `max(0, round(50 − 5 × seconds))`, and 10 times the new streak from the second correct answer onward. Multiply by 1, 1.15 or 1.3 and round once at the end. Continue measuring time with the timer hidden. Correct answers advance after 1,600 ms by default. Wrong answers reset the streak and wait for Next or the chalkboard, despite a comment mentioning 20 seconds.
- **Turns and saves.** Standard play defaults to seven per player. Hard targets advance 3 → 6 → 9 and both deck modes advance 5 → 10 → 15. Raise targets only after all players finish the block. In `currentGame`, `qPerPlayer` is the block size for these modes. Save targets, maxima and streaks. Current question, timer and decks are omitted. History uses match totals and round metadata in `multQuizCompetitiveHistoryV1`. Rank by points descending, breaking ties by shorter total time. Admin uses this order to count wins. History currently appends without enforcing `historyLimit`.
- **Shared helpers.** Core audio, in-place shuffle and storage keys overlap with [quiz_common.js](../quiz_common.js). Many fraction functions already delegate there. Check behavior before consolidating. The [Hard engine](../advanced_fraction_engine.js) shuffles a copy and has its own sign normalization, mixed-number parsing and validation.

## Migration and verification order

1. **Add characterization tests in `tests/`.** Start with a four-player Hard round. Complete the final player's third question, press Proceed, inspect the saved index and targets, then reload and resume. Compare with uninterrupted play. Add fixtures for older saves, URL versus saved selections, both engine failures and the global calls above. Check the legacy route chain too. `advanced_fraction_quiz.html` sets query parameters that `multiplication_quiz.html` drops on redirect.
2. **Introduce the controller and registry as delegates.** Leave existing functions in place. Check load order, direct and framed entry, Start, Resume and live player state.
3. **Move one generator family per diff.** Begin with arithmetic, then missing numbers, topics, algebra/integer order, Easy and Medium. Use fixed random sequences to compare prompts, option types and order, HTML, metadata and deck continuity. Keep Hard behind its existing API.
4. **Extract scoring and ranking before turn transitions.** Check speed cutoffs, streak reset, multiplier rounding, ties, exact player order and one history append at finish.
5. **Move persistence before views.** Check actual resumed play, selection keys, leaderboard and admin details, confirmed history clearing, keyboard Enter, pad focus and clearing, escaped pad content and single modal continuation.
6. **Document each subtle rule as it moves.** Explain why decimal arithmetic uses integer hundredths, why denominator validation precedes zero normalization, and why round targets differ from match maxima. Record remaining global dependencies and test results with each diff. Track behavior fixes and measured performance issues separately.

## Baseline checks on the reviewed revision

- `node validate_advanced_fractions.js` passed 7,000 generated questions and the mixed-number regression.
- A temporary Node VM harness loaded both scripts and the inline core with browser APIs stubbed. It checked 100 complete decks per mixed mode, round limits, the two Hard fallback paths, and the distinction between the page default of 7 and a window override of 777. Two consecutive correct Hard answers at two seconds produced 182 then 390 cumulative points. Loading a snapshot without target and maximum fields restored 3 and 9 and preserved the points.
- Browser behavior remains unverified. The environment lacked the Playwright test package and the Chromium launcher pointed to a missing executable. Run `npm run test:e2e` in a browser-equipped checkout before extraction and after each move. The VM checks cannot validate rendering, focus, event order or navigation.
