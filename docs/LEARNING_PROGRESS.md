# Learning progress foundation (Phase 9)

The existing four-player competition remains unchanged. New question metadata is
emitted by each built-in generator, so the recorded skill is independent of
the selected mode and the wording of the question.

## Question contract

The existing question and solution fields remain supported. The new metadata
fields are:

| Field | Meaning |
| --- | --- |
| topic | Concrete family ID, such as DECIMAL, PERCENT or FRAC |
| subtype | Stable skill identifier inside that family |
| difficulty | EASY, MEDIUM or HARD for the question delivered |
| learningObjective | Human-readable objective |
| answerFormat | input or mcq, matching the question type |
| distractors | Optional array of answer and misconception pairs, only where a known mistake produces that choice |

Fraction metadata retains the original mode, level and subtype fields. Arithmetic
is labelled EASY, nonfraction topics beyond basic arithmetic MEDIUM, and fractions
use their actual level, including the Medium fallback in a Hard match. These are
initial classifications, not age or syllabus certifications. Changing a label
must be deliberate because it is part of the progress grouping.

## Evidence

`assessment.js` validates, records and aggregates question attempts using storage
methods provided by `storage.js`. The browser submits one observation per
answered slot (match ID, player ID, question number). A stale click cannot award
points twice. An older save can reopen a slot, but an existing retained
observation for that slot is not duplicated. Preview generators and synthetic
questions with no skill metadata do not create evidence.

The journal uses the separate localStorage key `mathQuizLearningV1`
with schema version 1. Each record includes the learner identity, delivered
skill, selected game mode, prompt, answer, expected answer, correctness, elapsed
seconds, visible visual hint and timestamp. Prompt strings can contain generator
markup and are stored as data only. Known distractor tags describe possible errors;
they do not establish why a child made a mistake.

Admin > Learning Progress shows per-player counts, accuracy and mean response
time grouped by (topic, subtype, difficulty), plus the number of questions with
a visible hint. The summary API also counts correct hinted and unhinted answers
and known misconception tags. A visible hint is evidence of availability,
not proof of assistance. [Phase 12](ADAPTIVE_MASTERY.md) adds recent mastery status and optional adaptive practice; the original accuracy counts remain unchanged.

Keep stable player IDs when renaming or reordering learners. Legacy saves without
IDs join the configured roster when names match unambiguously, or remain legacy
records. Older match totals lack topic evidence and are not backfilled.

## Persistence and privacy

The latest 1,000 attempts per learner are retained across reloads. This rolling
window is intended to keep the device journal bounded for the usual roster.
There is no network upload, external account or backend cost. Records from other
browsers or devices are independent. Learning-record clearing requires confirmation
and leaves competition history or an unfinished game intact. Competition-history
clearing leaves learning records intact. The Admin gate is a local casual PIN,
not a confidentiality boundary.

Failed or malformed learning storage is preserved and shown as a warning; play
continues. Match progress and the learning journal are separate writes, so a
device failure between them can omit a learning observation. The journal is not
a transactional multi-tab or cross-device database. Deduplication applies to
retained slots; expired records are unavailable for analysis.

## Verification

- `npm run test:core`: includes metadata contract coverage, the original seeded
  stream comparisons, learning journal, retention, fallback, identity, reload,
  duplicate submission, corrupt data, quota and clearing checks.
- `npm run test:fractions`: existing 7,000-question validator.
- `npm run test:e2e`: includes a real browser learning-record reload and clearing check.

[Phase 10 Money & Real-World Word Problems](MONEY_MODULE.md) uses the same contract.
[Individual practice and targeted revision (Phase 11)](PRACTICE_MODULE.md) also uses this journal.
[Phase 12 adaptive difficulty and recent mastery evidence](ADAPTIVE_MASTERY.md) derive from the same journal.
[Phase 13 Time, Clocks & Calendars](TIME_MODULE.md) supports all three levels and the same adaptive and mastery rules.
[Phase 14 Measurement & Unit Conversions](MEASUREMENT_MODULE.md) adds three levels with the same evidence contract.
