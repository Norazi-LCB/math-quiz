# Local verification — SOLID/Knuthify review branch

## Cost and release policy

- Keep PR #3 in draft; do not merge before the owner's acceptance.
- Develop and run Node regressions in the development workspace; the owner runs
  browser/mobile verification on their PC when ready.
- Avoid hosted Actions runs for ordinary review-branch changes. Review-branch
  commit messages include `[skip ci]` for the push/pull_request workflow.
  This does not disable Actions globally or remove any required check.
- To pause the workflow itself: open the [Actions tab](https://github.com/Norazi-LCB/math-quiz/actions), select Playwright E2E, then its three-dot menu > Disable workflow.
  Re-enable when needed. The owner controls this setting. Skipped required checks
  may remain pending; resolve that gate deliberately before merging.
- GitHub billing gross usage is before discounts; inspect net usage to know
  what is actually billable. Standard hosted public-repository runs are free;
  private-repository usage draws from the account's monthly allowance. Existing
  artifacts can still count toward storage. Local commands do not consume hosted
  runner compute. See [GitHub billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
  [usage reports](https://docs.github.com/en/billing/reference/billing-reports)
  and [skipping workflow runs](https://docs.github.com/en/actions/managing-workflow-runs/skipping-workflow-runs).

## What needs local acceptance?

All phases are cumulative. Test the latest review-branch head once; there is no
need to check out each older phase separately. Prior automated passes establish
the exercised behavior, not full manual acceptance on every device.

| Phase | Verify locally |
| --- | --- |
| 1–2: review, seams and generators | Root launcher, direct core and legacy routes; all arithmetic, fractions, mixed topics and algebra generators; question types, hints and solutions. |
| 3: session extraction | Four-player rotation, round/turn counts, scoring, speed/streak bonus, ranking, ties, complete match and replay. |
| 4–5: adapters and UI separation | Setup, saved preferences, reload/resume (including round boundaries), history/leaderboard, admin PIN and tabs, working pad, all buttons and keyboard input. |
| 6–7: Knuthify, compatibility/audit and bug fixes | Timer, hidden clock, broken/missing Hard engine fallback, incorrect-answer feedback, chalkboard/modal, audio unlock/mute, narrow viewport, legacy saves and malformed data. |
| 8: math accuracy and fairness | Fraction simplest-form choices, decimal and percentage explanations/diagrams, negative integers, distinct choices, balanced mixed-topic allocation. |
| 9: metadata and learning | Per-player records, actual topic/level, stable identity, reload, wrong/correct records, separate history and learning clearing, storage errors. |
| 10: Money | Every level, RM/sen, exact change, split bills, discounts, affordable quantities, fair skill coverage, independent saved difficulty and longer prompt wrapping. |
| 11: Individual practice | Learner selection, manual topic/level, recent-error revision, correct/wrong feedback, ten-question results, abort/reload, practice evidence and unchanged competition. |
| 12: Adaptive practice and mastery | Learner-specific starting levels, five-answer promotion/hold/demotion, fallback actual difficulty, fixed-level practice, recent mastery status and unchanged multiplayer. |
| 13: Time, Clocks & Calendars | Analogue clock positions, hour/minute and weekday conversion, 12/24h, timetable, month and leap-year boundaries, 3 difficulty levels, fair turns, save/resume, adaptive/targeted practice and mastery. |
| 14: Measurement & Unit Conversions | All metric conversions, decimal values, mixed-unit real-world arithmetic, fair turns, independent preference and resume, adaptive difficulty, targeted revision and mastery. |

## 1. Setup (Windows PowerShell)

Install Git, Node.js (22 LTS recommended) and Python 3. Use a dedicated test
browser/profile to avoid modifying real learning or match history.

Existing clone (run from its root, with no uncommitted work that would conflict):

```powershell
git status
git fetch origin
git switch codex/solid-knuthify-prep
git pull --ff-only
git rev-parse --short HEAD
npm ci
```

Fresh clone instead:

```powershell
git clone -b codex/solid-knuthify-prep https://github.com/Norazi-LCB/math-quiz.git
cd math-quiz
npm ci
```

Do not run git merge or force-push. Record the tested commit SHA.

## 2. Node regressions

```powershell
npm run test:core
npm run test:fractions
```

At Phase 14: 185 Node tests including 7,500 seeded questions and 45 boundary
cases each for Money, Time and Measurement (plus targeted assertions), and
7,000 advanced fraction questions.
Later phases add tests; use the actual totals and require zero failures.

## 3. Browser tests

```powershell
npx playwright install chromium firefox webkit
```

The repository config defines only Chromium. Create an **untracked**
`playwright.local.config.cjs` alongside it; do not commit this personal file:

```js
const base = require('./playwright.config.js');
const { devices } = require('@playwright/test');

module.exports = {
  ...base,
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: {
    ...base.webServer,
    command: 'python -m http.server 4173 --bind 127.0.0.1'
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'mobile-android', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-ios', use: { ...devices['iPhone 13'] } }
  ]
};
```

If Windows uses the Python launcher, change the command to
`py -3 -m http.server 4173 --bind 127.0.0.1`. On macOS/Linux use `python3`.
The pinned Playwright version runs the same desktop tests across the engines.
Mobile runs can uncover layout or desktop-only test assumptions; review failures
rather than marking them passed. The WebKit engine is not actual Apple Safari.

```powershell
npx playwright test -c playwright.local.config.cjs --project=chromium --project=firefox --project=webkit
npx playwright test -c playwright.local.config.cjs --project=mobile-android --project=mobile-ios
npx playwright show-report
```

View or retain the desktop report before running mobile if you need both reports;
the next run can overwrite it. Phase 10 CI previously passed 32 Chromium tests. Phase 11 adds one browser
regression; Phase 12 adds another, Phase 13 adds four and Phase 14 adds four
(42 total), pending local verification.

## 4. Manual device verification

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/ on PC. Test actual Chrome/Chromium, Firefox and Safari
(on macOS). For phones on a trusted private Wi-Fi, stop the loopback-only server
and start `python -m http.server 8080 --bind 0.0.0.0` from the repository root.
Use `ipconfig` (Windows) to find the PC's LAN IPv4 address, then open
`http://PC-LAN-IP:8080/` in Android Chrome and iPhone Safari. Allow a private
network firewall rule if needed; do not expose the server to the internet. Stop
the server with Ctrl+C after testing. Local storage differs between browsers,
origins and profiles.

### Acceptance checklist

- [ ] Launcher, direct core and legacy redirect routes load without console errors.
- [ ] All modes (including mixed, arithmetic, missing, algebra/integers, fractions and Money) generate playable questions.
- [ ] Fraction and Money difficulty selectors show valid levels and independent preferences.
- [ ] Easy, Medium and Hard fractions: correct calculation, unique choices, simpler forms and worked explanations.
- [ ] Phase 8 decimals/percent/ratio visuals and signed integer arithmetic agree with answers.
- [ ] Money Easy: coins, RM/sen conversion, total and change.
- [ ] Money Medium: quantities, receipt, budget, splitting and unit prices.
- [ ] Money Hard: discounts, reverse discounts, ratio, receipt change, compare offers.
- [ ] Money 3 rounds × 5 questions per player; each level supplies all five skills per turn.
- [ ] Wrong and correct answers, Enter/input, timer, sounds, Next, solution modal and working pad work.
- [ ] Four players rotate correctly; scores, streaks, speed and ranks match outcomes.
- [ ] Reload mid-turn and on ready screen; resume preserves players, mode and level; a completed match appears once.
- [ ] Admin tabs, leaderboard/history/detail, individual progress, clear controls and cancel confirmations work.
- [ ] Learning records retain correct learner, skill and difficulty (including Hard fallback); wrong answers recorded.
- [ ] In a throwaway profile, clear learning independently from match history and vice versa.
- [ ] Individual practice: all topic types, easy fraction diagrams, both answer types, and Money at all levels.
- [ ] Ten-question result, next, exit, reload and attempted answers; no competition points or history changes.
- [ ] Targeted revision uses the selected learner’s own previous errors, actual level and skill; no-data fallback is explicit.
- [ ] Admin counts practice attempts separately; storage failure warns without preventing practice.
- [ ] Adaptive Money and Fractions: begin at Easy with a fresh learner, move one level up after four or five correct across three distinct skills, hold with three correct, move down after two or fewer correct.
- [ ] Adaptive is opt-in; fixed levels, targeted revision, other topics, and competition preferences/scoring are unchanged.
- [ ] Reload and choose the same learner and topic: recent evidence determines starting level. Has no effect on another learner.
- [ ] Admin mastery: insufficient evidence, demonstrated (four of five correct including last two), developing after recent errors, no false credit for a missing Hard engine, hints remain visible evidence.
- [ ] Time Easy: read clock hands (hour hand between marks when needed; 12 at the top), hour/minute, weekday and weeks/day conversions.
- [ ] Time Medium: 12/24-hour conversion (including noon/midnight), elapsed and finishing time, month boundary and bus timetable.
- [ ] Time Hard: overnight and multi-day intervals, leap-year February including century years, date/year boundaries and backward weekday offsets.
- [ ] Time competition: 5 different skills per turn, 15 questions per player, independent preference and correct resume, visible clock and worked solutions.
- [ ] Time individual practice: fixed levels, Adaptive, targeted revision and recent mastery; clock visual is marked as shown evidence.
- [ ] Measurement Easy: cm/mm, m/cm, km/m, kg/g and L/mL conversions.
- [ ] Measurement Medium: decimal mm/m, m/km, g/kg, L/mL and compound m/cm; verify 1 mm = 0.001 m, 1 g = 0.001 kg and no equivalent choices.
- [ ] Measurement Hard: trail distances (including kilometre carry), flour remaining (including borrowing), ribbon comparison, liquid volume and equal shares.
- [ ] Measurement competition: 5 distinct skills per turn, 15 questions per player, independent saved level and resume, correct units and worked solutions.
- [ ] Measurement individual practice: fixed levels, Adaptive up/hold/down, targeted revision and mastery isolated by learner/topic; no match points.
- [ ] Responsive screen: no clipped prompts, overflowing choices, unusable pad or hidden buttons; test portrait/landscape.
- [ ] Repeat on real Chromium, Firefox, Safari, Android Chrome and iOS Safari.

## 5. Report back before merging

Use the following template (include only actual results):

```text
Commit SHA:
OS / browser versions:
Node regressions: PASS / FAIL (count)
Fractions: PASS / FAIL (count)
Chromium:
Firefox:
WebKit:
Mobile Android emulation:
Mobile iOS emulation:
Actual Safari:
Android Chrome:
iPhone Safari:
Manual checklist:
Failures: mode, level, steps, expected/actual, screenshot or error
```

Do not merge or re-enable CI merely to produce a passing check. Share any failure
and we can fix it on the draft review branch before final acceptance.
