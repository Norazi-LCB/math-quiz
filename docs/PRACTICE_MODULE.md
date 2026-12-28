# Phase 11 — Individual practice and targeted revision

From the competition setup, choose **Individual practice**, select an existing
learner, and choose a topic or **Revise recent errors**. A session has ten
questions, no competition scoring, no live countdown, and a working pad.
Fractions, Money and [Time](TIME_MODULE.md) offer all three levels. Other topics keep their established
question metadata levels. Results show the number correct; the learner can
return to the competition setup without changing an unfinished match, saved
competition mode or difficulty, player scores, or competitive history.

## Revision policy

The pure planner in `practice.js` selects only the learner's own records.
It considers the last five retained attempts per concrete topic, subtype and
level. Any skill with a recent wrong answer is eligible. Sort by error rate,
then number of errors; rotate through the ranked skills over a ten-question
session. The plan is frozen at session start, so a mistake is not repeatedly
inserted into an active session. A new session recalculates the plan.

Generate new operands rather than replaying old prompts. Money, Time and Measurement support
direct subtype selection; the other families use the shared generator and a
bounded search of at most 40 questions for the requested skill. If a retired
subtype or unavailable Hard fraction engine prevents an exact match, label
the related skill and record actual delivered metadata rather than claiming
the requested difficulty. With no recent recorded errors, use multiplication;
if the journal cannot be read, report that explicitly.

This is a simple, transparent revision heuristic, not automatic mastery
certification or adaptive level promotion. [Phase 12 Adaptive](ADAPTIVE_MASTERY.md)
is a separate opt-in practice option. No cross-device sync, paid AI
service, or new dependency. Practice uses the same answer equality rules and
fraction visuals as the competition; existing worked steps are shown where
available, otherwise the correct answer is shown. The selected topic/level is
not persisted. An unanswered question and the active session are discarded
when leaving or reloading; answered learning observations are retained.

## Evidence and compatibility

Learning rows have the same version-1 contract with an optional
`source: "practice"` field. Existing rows remain valid and represent
competition observations. The practice ID namespace and slot guard prevent
duplicate submissions and stale callbacks from recording more attempts.
Admin Learning Progress includes a practice-attempt count; accuracy and time
remain aggregate evidence across both activity types. A visible diagram is
recorded as a visible hint. Errors in learning storage preserve the journal
and do not prevent continuing practice.

## Local acceptance

See [LOCAL_VERIFICATION.md](LOCAL_VERIFICATION.md) for commands and the
cumulative checklist. Phase 11 adds the pure planner, ten-question session,
targeted revision, stale callback, input and corrupt-storage regressions,
plus a Playwright practice and saved-game isolation check. Browser tests are
prepared for the owner to run locally; no hosted CI run is required.
