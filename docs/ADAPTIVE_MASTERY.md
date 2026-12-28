# Phase 12 — Adaptive difficulty and mastery evidence

Adaptive difficulty is opt-in in **Individual practice**. Select a learner,
Fractions, Money, [Time (Phase 13)](TIME_MODULE.md) or [Measurement (Phase 14)](MEASUREMENT_MODULE.md), then Adaptive. Manual Easy/Medium/Hard, targeted revision,
and the multiplayer competition remain unchanged. Other practice topics have
one established difficulty and cannot be promoted to a nonexistent generator.

## Adaptive level rules

Start from Easy for a learner without eligible evidence for the selected topic.
The starting recommendation is derived from that learner's retained learning
journal, not the name, scores, speed, or another learner's attempts. Consider
actual delivered levels in recorded order (practice and competition). For each
consecutive same-level run within that topic, evaluate its last five answers
only when there are at least five; an unearned higher-level run cannot advance
the starting level. Qualifying Easy evidence must precede qualifying Medium
evidence to start Hard. Later struggling (two or fewer correct in five) at a lower level can reduce the
recommendation, but successful or inconclusive review of easier material does
not undo previously earned higher-level recommendations. This is intentionally conservative. Old retained evidence can
expire; no separate permanent promotion flag is stored.

Within a ten-question adaptive session, cycle through distinct available
subtypes at the current level, and evaluate after a non-overlapping block of
five actual answers at that level and topic:

| Eligible block | Decision |
| --- | --- |
| 4–5 correct, at least 3 distinct skill subtypes | Move up one level if possible |
| 0–2 correct | Move down one level if possible |
| Otherwise | Remain at the same level |

The bounds are Easy and Hard; a decision cannot skip a level. Reset the block
after each decision, including when staying at the same level. Show the next
difficulty when it changes and the session suggestion at completion. When
starting another practice session, the journal-derived recommendation is
recomputed; partial sessions and old evidence may affect it. There is no time
penalty or hint-availability penalty.

If a requested Hard fraction question falls back to Medium, display the actual
question's level and a related-skill warning. Record that answer as Medium,
never as Hard. It cannot complete the active Hard decision block. If the
learning journal cannot be read, start Adaptive at Easy and show the storage
warning; attempts can still drive the current in-memory session, but failed
writes do not become persisted evidence.

## Recent mastery tracking

Admin > Learning Progress now displays recent mastery evidence and recent hint availability per concrete
(topic, subtype, difficulty) for each learner. It preserves the original
retained-window accuracy, practice attempts and hint counts.

| Recent status | Criteria |
| --- | --- |
| Building evidence | Fewer than five attempts for that concrete skill |
| Demonstrated | At least four of the last five correct, and both most recent correct |
| Developing | Five observations but the demonstrated criterion is not met |

The recent status can rise or fall as evidence changes. No attempts means no
mastery row. It does not infer mastery from historical match totals or another
learner's results. The algorithm returns recent count, correct, accuracy,
visible-hint count and unhinted-correct count. A displayed hint is availability,
not proof of assistance. Demonstrated is an operational recent evidence label,
not an independent mastery guarantee, curriculum certification, or age-level
assessment. Both practice and competition contribute actual delivered evidence.

The existing version-1 journal remains unchanged; statuses and recommendations
are computed at read time from the retained window of at most 1,000 attempts per
learner. Separate competition and learning clearing rules still apply. No new
network service, package dependency, or paid inference is required.

## Verification

Tests cover learner and topic isolation, mixed/fallback evidence, fixed topics,
threshold boundaries, insufficient sample/coverage, recent errors, hint and
speed independence, one-level movement, storage failure, adaptive session
progression, actual fallback labels, unchanged competition state, and dashboard
mastery. The browser regression checks adaptive Money progression, reload, and
competition preference isolation. Use [LOCAL_VERIFICATION.md](LOCAL_VERIFICATION.md)
for the cumulative user-run browser checklist. Hosted CI is intentionally skipped.
