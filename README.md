# Multiplication Match Quiz

A competitive 4-player multiplication quiz game built with HTML, CSS, and JavaScript.

## Features

- **4-Player Competition**: Turn-based gameplay for 4 players
- **Scoring System**: 100 base points per correct answer + speed bonuses + streak bonuses
- **Live Timer**: Real-time question timing
- **Leaderboard**: All-time leaderboard stored locally
- **Responsive Design**: Clean, modern UI with animations
- **Audio Feedback**: Sound effects for correct/incorrect answers
- **Game State Persistence**: Resume interrupted games

## How to Play

1. **Setup**: Click "GO" to start a new game
2. **Turn Order**: Players take turns in the configured order
3. **Questions**: Answer multiplication questions as quickly and accurately as possible
4. **Scoring**:
   - 100 points for correct answers
   - Speed bonus: up to 50 points (fades over 10 seconds)
   - Streak bonus: 10 points per consecutive correct answer
5. **Completion**: After all players finish their questions, view results and leaderboard

## Configuration

Edit the `GAME_CONFIG` object in `multiplication_quiz.html` to customize:

- **Players**: Change player names and order
- **Times Tables**: Set which multiplication tables to use (e.g., `[3]` for 3-times table)
- **Question Range**: Set min/max values for the second factor
- **Questions per Player**: Number of questions each player answers
- **Timer Settings**: Enable/disable live timer and auto-advance delay

## Files

- `multiplication_quiz.html` - Main game file with HTML, CSS, and JavaScript
- `multiplication_quiz.css` - Stylesheet (extracted for organization)
- `config.json` - Configuration file (currently not used due to CORS restrictions)

## Running the Game

Simply open `multiplication_quiz.html` in any modern web browser. No server required for basic functionality.

For dynamic configuration loading, run a local server:
```bash
python -m http.server
```
Then open `http://localhost:8000/multiplication_quiz.html`

## Browser Compatibility

Works in all modern browsers that support:
- ES6 JavaScript
- CSS Grid and Flexbox
- Web Audio API (optional, for sound effects)
- Local Storage API

## Viewing and Clearing History

### Viewing History Records

To view the current history records:
1. Click the "All-time leaderboard (this device)" button on the results screen after a match
2. This will display all stored match history

Alternatively, to view the raw data in the browser console:
1. Open browser developer console (F12)
2. Run: `console.log(JSON.parse(localStorage.getItem("multQuizCompetitiveHistoryV1")));`

### Clearing History

To clear all stored match history:
1. Open browser developer console (F12)
2. Run: `localStorage.removeItem("multQuizCompetitiveHistoryV1");`

## Customization

The game is fully customizable through the `GAME_CONFIG` object. You can:
- Change player names and order
- Modify scoring system
- Adjust question difficulty
- Customize UI colors and animations
- Add new features or game modes

## License

This project is open source and available under the MIT License.