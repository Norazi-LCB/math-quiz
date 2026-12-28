# SOLID + Knuthify Refactor Prep

## Intent

Prepare a behavior-preserving refactor of the browser quiz so its responsibilities are easier to understand, test, and change. Apply SOLID as practical separation and dependency boundaries for this small browser app. Choose how to “Knuthify” each piece of code using the guidance below.

## Implementation status

**Phases 6 and 7** moved configuration into [quiz_config.js](../quiz_config.js) and browser orchestration into [quiz_browser.js](../quiz_browser.js). The controller uses shared audio and shuffle functions, binds controls and manages question timing. The [final audit](SOLID_KNUTHIFY_AUDIT.md) records the design findings, regression results and outstanding browser checks.

### Earlier phases

The [Astra review](ASTRA_REVIEW.md) describes the pre-extraction code. Phase 2 added regression tests first, then moved question routing and generation into [questions/](../questions/). The core page loads classic scripts in dependency order and keeps browser-facing functions available. The existing Hard engine remains separate. The browser entry point wires the events to the modules below.

Phase 3 added ten regression tests against the Phase 2 baseline, then moved scoring, ranking, turn progression and round management into [session.js](../session.js) in separate commits. The module returns decisions and updated values. The page applies them to live players, renders feedback and writes saves.

Match ranking uses points, then elapsed time. Equal results retain turn order. The cumulative leaderboard uses total points alone. At rollover the page still saves the increased targets before switching the player index. An immediate reload can therefore show the previous player. The regression suite records this behavior for a separate fix.

Phase 4 added eleven regression tests before extracting [storage.js](../storage.js) and [history.js](../history.js). Storage handles setup preferences, the `currentGame` snapshot, recovery and access to `multQuizCompetitiveHistoryV1`. History builds ranked match records and calculates leaderboard and admin totals. The page supplies the browser storage, clock and random source. It still handles confirmation before clearing match history.

For round-based games a save records questions per block, while match history records the full count per player. Preserve both formats when reading older data. Malformed history JSON currently produces an empty list for leaderboard and append operations. Admin reads propagate the parse error. This difference is covered by tests.

Phase 5 added ten presentation tests before extracting the views. [quiz_view.js](../quiz_view.js) renders setup, turns, questions, answer controls, feedback, the working pad and results. [solutions.js](../solutions.js) renders the chalkboard and its SVG diagrams. It looks up the modal when opened because its markup follows the browser entry point. [admin_view.js](../admin_view.js) renders the leaderboard, dashboard and match details. Phase 6 moved the remaining orchestration into the browser entry point.

The presentation tests use fixed dates and SVG identifiers to check exact markup. Compare changes in the rendered content with the [Phase 4 baseline](https://github.com/Norazi-LCB/math-quiz/commit/181b277799a7475d07f7119d688b6dd763d6692f) before changing the expected digests.

Run `npm run test:core` for the Node regression suite and `npm run test:fractions` for the Hard validator. Run `npm run test:e2e` with Playwright and its browsers installed. The core suite uses a minimal DOM simulation and cannot verify browser interaction.

The seeded checks in [core-regression.cjs](../tests/core-regression.cjs) capture 64 questions for each of 16 routes from the original implementation. If a digest changes, compare the actual question streams against the [baseline](https://github.com/Norazi-LCB/math-quiz/commit/47798676e17bf1faadfe5a5f908688f3a5e389b6) before changing expectations. The round rollover save order and distinct Hard fallback paths are recorded as existing behavior. Review any fixes separately.

## Original snapshot

- Repository: `Norazi-LCB/math-quiz`
- Base branch: `master`
- Base commit inspected: `4d457a9a7c068ec119791bffac80134518c1abe3`
- The root page `index.html` embeds `multiplication_quiz_core.html` in `#mainQuizFrame`.
- `multiplication_quiz_core.html` is about 2,670 lines / 115 KB and contains one large inline script with about 85 function declarations.
- `quiz_common.js` already has shared audio, formatting, fraction, and rendering helpers. Similar helpers also remain in the main core page.
- `advanced_fraction_engine.js` is a separate UMD-style module with question generation, answer evaluation, and validation.
- `old_core.html` is much larger and appears historical. Do not edit or delete it until its use is established.
- Existing browser tests call page globals such as `generateQuestion()` and `saveGameState()`, and one test configures `window.GAME_CONFIG` before page scripts run. Treat those as compatibility seams during extraction.

## SOLID direction

Use these as design checks, not as a reason to add classes or abstractions everywhere:

- **Single responsibility:** separate quiz configuration/routing, question generation, game-session rules, persistence/history, rendering, browser event wiring, and admin views.
- **Open/closed:** route each topic through a generator registry or small strategy map so adding a topic does not require another long conditional in the game controller.
- **Liskov substitution:** give each generator the same documented input/output contract and keep question consumers independent of the concrete topic implementation.
- **Interface segregation:** keep narrow collaborators for storage, randomness/time, rendering, and audio. Avoid growing a single catch-all helper object.
- **Dependency inversion:** keep game rules and mathematical generation independent of `window`, DOM nodes, and `localStorage`; connect browser adapters at the page boundary.

Prefer plain functions and small modules where they fit. Preserve the current no-build browser workflow unless a separate decision authorizes changing it.

## Knuth-style explanation standard

**Choose based on the code.** Use literate programming where a reader could easily miss why a rule works. Let clear names and tests carry routine code. Treat efficiency as a separate question. If profiling a representative quiz reveals a bottleneck, report the workload, measurements, and proposed improvement for separate review. Keep optimization out of this refactor.

Two examples show what a useful explanation should capture.

- In `advanced_fraction_engine.js`, `simplifyFraction` gives equivalent fractions a single representation. Both `2/-4` and `-1/2` reduce to `[-1, 2]`. A zero numerator gives `[0, 1]` only after denominator validation, so `0/0` still throws.
- In `session.js`, the current correct answer counts toward its own streak bonus. The second consecutive correct answer earns 20 bonus points before the multiplier. Moving the increment below the bonus check would delay that reward by one correct answer.

For subtle code, explain the relevant parts of the following list.

1. the representation and assumptions;
2. the invariant or derivation that makes the calculation correct;
3. boundary cases (for example, negative numerators, denominator sign, simplification, equivalent answer choices); and
4. the observable behavior that must stay stable.

Use short comments close to the relevant code. Keep prose and longer rationale in `docs/`. Do not add comments that merely restate a line.

## Behavior contracts to preserve

- The root launcher and direct `/multiplication_quiz_core.html` route continue to work.
- Mode and fraction-level selection, including Hard fractions and the mixed topic modes, keep their current routing and question-count behavior.
- Four-player turn order, round-robin rules, timer, score/streak/speed bonuses, and Hard multiplier keep their current semantics.
- Resume and persistence continue to understand existing `currentGame` records. Match history continues to use `multQuizCompetitiveHistoryV1`; selected mode/level keys and their meaning stay compatible.
- Question objects keep the fields used by the UI: `type`, `questionText`, answer/options, solution data/steps, and mode/level/subtype metadata where applicable.
- Existing DOM IDs and selectors used by the page and tests remain stable through the refactor.
- Keep the test-visible globals as a thin compatibility facade until callers have been migrated deliberately: `generateQuestion`, `saveGameState`, and `GAME_CONFIG` are known examples.
- Preserve all currently supported question families, worked explanations, quiz setup, finish/results, leaderboard/history, admin flow, and working pad.

## Suggested sequence for Astra

1. **Review only:** map functions and state in `multiplication_quiz_core.html` to the responsibilities above; identify duplicate helpers, global dependencies, and test-visible globals. Return a proposed module map and migration order before editing.
2. **Create seams without changing behavior:** define the question-generator contract and browser adapter boundaries. Keep a compatibility facade for current globals and DOM entry points.
3. **Extract pure math and question generation:** move one family at a time. Keep question shapes and solution wording stable unless a separate issue is found and approved.
4. **Extract session rules:** move turn/round progression, scoring, and game-state transitions behind a small session API. Preserve persisted state compatibility.
5. **Extract adapters and presentation:** separate local storage/history, DOM rendering/events, and admin UI. Keep markup IDs and page routes intact.
6. **Document non-obvious math:** add concise derivations and invariants where they help a future maintainer verify correctness.
7. **Review each diff for behavior changes and run the existing test suite when verification is authorized.** Do not combine a large restructure with a feature redesign or visual refresh.

## Astra handoff prompt

> Refactor `Norazi-LCB/math-quiz` following `docs/SOLID_KNUTHIFY_PREP.md`. Start with a review and a proposed module map. Then work in small, reviewable phases, preserving existing browser behavior, persisted game-state compatibility, routes, DOM selectors, and test-visible globals. Apply SOLID through small modules and narrow dependencies. Choose where to “Knuthify” based on the code. Explain subtle math and state invariants beside the implementation, leave routine code concise, and report measured performance issues separately without optimizing during extraction. Do not change quiz rules, question content, UI design, dependencies, or build workflow as part of this refactor. Keep `old_core.html` untouched unless its active use is demonstrated. Before each phase, list the files and behavior at risk; after each phase, summarize the diff and any compatibility facade that remains. Use existing tests as regression checks when verification is authorized; do not mask failures by weakening or removing assertions.

## Original preparation scope exclusions

- Rewriting or deleting historical files.
- Changing question difficulty, scoring, timing, copy, layout, or stored-data formats.
- Introducing a bundler, framework, or new runtime dependency.
- Running Astra or changing the default branch.
