# Math Quiz

A browser-based competitive four-player maths quiz built with HTML, CSS and JavaScript.

## Quiz entry points

### Main quiz

Open `multiplication_quiz.html` for the existing multiplication, missing-number, mixed-operation and Easy/Medium fraction modes.

### Advanced fraction quiz

Open `advanced_fraction_quiz.html` for the dedicated Hard fraction competition.

The advanced quiz includes:

- multiplying two fractions;
- dividing two fractions;
- adding mixed numbers;
- subtracting mixed numbers with regrouping;
- finding a fraction of a quantity; and
- ordering three fractions.

It retains the four-player competition model, live timer, speed and streak bonuses, 1.3× Hard multiplier, local game-state persistence, match history and worked solutions after wrong answers.

## Files

- `multiplication_quiz.html` — existing main quiz.
- `multiplication_quiz.css` — shared visual styling.
- `advanced_fraction_quiz.html` — playable advanced fraction competition.
- `advanced_fraction_engine.js` — pure question generation, canonical formatting and validation engine.
- `validate_advanced_fractions.js` — Node validation script.
- `docs/ADVANCED_FRACTION_QUIZ_DRAFT.md` — reviewed implementation specification.

## Running in a browser

The files can be opened directly in a modern browser. A local server is recommended:

```bash
python -m http.server
```

Then open either:

- `http://localhost:8000/multiplication_quiz.html`
- `http://localhost:8000/advanced_fraction_quiz.html`

## Advanced fraction validation

Run:

```bash
node validate_advanced_fractions.js
```

The validator generates:

- 1,000 questions for each of the six Hard subtypes; and
- 1,000 additional questions from the weighted mixed pool.

It checks mathematical correctness, canonical simplified answers, exactly four unique choices, no mathematically equivalent duplicate choices, correct Hard-level metadata and worked-solution availability.

## Core competition features

- Four-player turn-based play
- 100 base points per correct answer
- Speed bonuses
- Streak bonuses
- Live timer
- Local game-state persistence
- Local match history and leaderboard data
- Responsive browser UI

## Browser compatibility

The quiz requires a modern browser with support for:

- ES6 JavaScript
- CSS Grid and Flexbox
- Local Storage API

## Licence

This project is available under the MIT License.
