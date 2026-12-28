# Time, clocks and calendars (Phase 13)

Select **Time · Clocks & Calendars** and Easy, Medium or Hard for competition.
Both the launcher and core accept `?mode=TIME&level=EASY` (also MEDIUM or HARD).
Individual practice supports all three fixed levels, Adaptive, and recent-error
revision for Time. No new dependency or network service is used.

| Level | Skills (one question from each during each multiplayer turn) |
| --- | --- |
| Easy | Read an analogue clock, hours/minutes to minutes, add minutes, next weekday, weeks/days to days |
| Medium | Convert 12/24-hour time, elapsed time in one day, finishing time, add days across a month boundary, read a bus timetable |
| Hard | Overnight elapsed duration, multi-day duration, Gregorian leap-year February, date arithmetic spanning two month boundaries, weekday subtraction |

## Representations and invariants

- Times are integer minutes, not decimal hours. There are 60 minutes in an
  hour, 1,440 in a day, and seven days in a week.
- Analogue clock questions show a 12-hour dial and do not infer AM/PM.
  The hour hand moves 30° per hour plus 0.5° per minute; the minute hand
  moves 6° per minute. The hour hand is shorter and thicker. A screen-reader
  description specifies the hour-hand position and where the minute hand
  points; the graphical circle and labels are responsive CSS.
- Digital clock conversions distinguish midnight (00:00 or 12:00 AM) and
  noon (12:00 or 12:00 PM). Same-day and next-day intervals are explicit,
  and multi-day questions specify the number of days between dates and assume
  24-hour days.
- Calendar questions use Gregorian civil dates with the year included and
  a written month name. Calendar calculations are independent of device
  timezone, locale or daylight-saving-time changes. Gregorian leap years
  are divisible by four except century years not divisible by 400. An
  explicit number of days after a date excludes the starting date.
- Answers use one consistent time/duration/date unit and format per question,
  four distinct choices, and worked steps. Subtypes identify the actual
  operation and not the selected game mode.

## Competition and persistence

Time follows Money's three rounds, each with five questions per player, so
each of four players sees all five skills at the selected level per round
(15 per learner, 60 total). The skill schedule survives resume; operands
and answer order are drawn separately. The existing score and streak rules
and difficulty multipliers apply (Easy 1, Medium 1.15, Hard 1.3). The working
pad is available. `selectedTimeLevel` is independent of Money and Fractions;
Time saves and completed history records add `timeLevel` only for Time.
Legacy records and prior modes keep their existing contracts.

## Individual practice, adaptive and mastery

Time uses the Phase 12 adaptive rules: start at Easy unless prior evidence
qualifies for a higher level, cycle through skills, evaluate each block of
five actual answers, and move at most one step within a session (4/5 correct
with at least three skills to promote, 0–2/5 to reduce, otherwise stay).
Targeted revision re-generates the actual missed subtype and level.
Learning evidence is keyed by learner and concrete topic TIME/subtype/level.
Visible clocks are recorded as visible visuals (hint availability), not
proof of assistance. Admin Learning Progress reports the same recent mastery
statuses as other topics. No automatic curriculum certification is implied.

## Verification

Use [LOCAL_VERIFICATION.md](LOCAL_VERIFICATION.md) to run the cumulative Node
and browser checks. The generator is tested with 7,500 seeded questions, 45
fixed-random boundary cases, and targeted midnight/noon, year/month rollover,
leap-century and extreme multi-day intervals. The date checks also passed under
multiple device timezone settings. In addition to these checks,
local acceptance should include the analog clock layout and hand positions,
readable date options, midnight/noon, February leap-year transitions,
month/year boundaries, four-player skill quotas, independent difficulty
preferences, resume, worked feedback, adaptive transitions, and targeted
revision/mastery. The date-format and clock display are intentionally English;
local browser and mobile verification remains outstanding.
