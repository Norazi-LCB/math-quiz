# Math Quiz

A browser-based competitive four-player maths quiz built with HTML, CSS and JavaScript.

## Main entry point

Open `index.html` as the unified quiz launcher.

The launcher displays the existing main quiz and connects its fraction levels as follows:

- **Easy** and **Medium** continue in `multiplication_quiz.html`.
- **Hard** opens `advanced_fraction_quiz.html`.
- Selecting Hard and pressing **GO** also opens the advanced quiz.
- The browser Back button and the floating **Main quiz** control return from Advanced to the main quiz.

The original pages can still be opened directly when needed.

## Advanced fraction quiz

The Hard fraction competition includes:

- multiplying two fractions;
- dividing two fractions;
- adding mixed numbers;
- subtracting mixed numbers with regrouping;
- finding a fraction of a quantity; and
- ordering three fractions.

It retains the four-player competition model, live timer, speed and streak bonuses, 1.3× Hard multiplier, local game-state persistence, match history, keyboard working pad and worked solutions after wrong answers.

## Files

- `index.html` — unified launcher that connects the main quiz to Advanced fractions.
- `multiplication_quiz.html` — multiplication, missing-number, mixed-operation, a combined decimals/percentages/ratio-proportion MCQ mode, a separate algebra-basics/integers-and-order-of-operations MCQ mode (each with three rounds of five questions per player and shuffled topic families), and Easy/Medium fractions.
- `multiplication_quiz.css` — shared visual styling.
- `advanced_fraction_quiz.html` — redirect helper to `multiplication_quiz.html?mode=FRAC&level=HARD`.
- `advanced_fraction_engine.js` — pure question generation, canonical formatting and validation engine.
- `validate_advanced_fractions.js` — Node validation script.
- `docs/ADVANCED_FRACTION_QUIZ_DRAFT.md` — reviewed implementation specification.

## Running in a browser

Run a local server from the repository folder:

```bash
python -m http.server
```

Then open:

```text
http://localhost:8000/
```

Using a local server is recommended because the launcher integrates the two quiz pages through same-origin browser access. If direct `file://` iframe access is restricted by the browser, the launcher exposes a Hard-fractions shortcut instead.

Direct entry points remain available:

- `http://localhost:8000/multiplication_quiz.html`
- `http://localhost:8000/advanced_fraction_quiz.html` (redirects to the integrated Hard fraction experience)

## Advanced fraction validation

Run:

```bash
node validate_advanced_fractions.js
```

The validator generates:

- 1,000 questions for each of the six Hard subtypes; and
- 1,000 additional questions from the weighted mixed pool.

It checks mathematical correctness, canonical simplified or mixed-number answers, exactly four unique choices, no mathematically equivalent duplicate choices, correct Hard-level metadata and worked-solution availability.

## Core competition features

- Four-player turn-based play
- 100 base points per correct answer
- Speed bonuses
- Streak bonuses
- Live timer
- Local game-state persistence
- Local match history and leaderboard data
- Responsive browser UI
- Keyboard calculation working pad for Advanced fractions

## Browser compatibility

The quiz requires a modern browser with support for:

- ES6 JavaScript
- CSS Grid and Flexbox
- Local Storage API
- Same-origin iframe access when using the unified launcher

## Licence

This project is available under the MIT License.
