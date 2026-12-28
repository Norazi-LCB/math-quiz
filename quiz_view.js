function createQuizView(
  {
    document, setupDiv, gameDiv, resultsDiv, startBtn, scoreboardEl, questionTextEl, timerDisplay,
    choicesDiv, feedbackEl, proceedBtn, winnerBannerEl, resultsTable,
    workingPadToggleEl, workingPadPanelEl, workingPadInputEl
  },
  { requestFrame, scoreboardRound }
) {
  function renderOrder(roster) {
    document.getElementById('orderDisplay').textContent = "Order: " + roster.map(p => p.name).join(" → ");
    document.getElementById('currentPlayerDisplay').textContent = "Current player: " + roster[0].name;
  }

  function showStart() {
    startBtn.textContent = "GO";
  }

  function showResume() {
    startBtn.textContent = "Resume Game";
    const newGameBtn = document.createElement('button');
    newGameBtn.textContent = "New Game";
    newGameBtn.style.marginLeft = '10px';
    return newGameBtn;
  }

  function showGame() {
    setupDiv.classList.add('hidden');
    gameDiv.classList.remove('hidden');
  }

  function markSelection(key, selected) {
    document.querySelectorAll('.' + key + '-btn').forEach(b => {
      b.classList.toggle('active', b.dataset[key] === selected);
    });
  }

  function selectButton(key, btn) {
    document.querySelectorAll('.' + key + '-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }

  function showLevels(visible) {
    document.getElementById('fractionLevelSelection').style.display = visible ? 'flex' : 'none';
  }

  function showTime(seconds) {
    timerDisplay.textContent = seconds === null ? '–' : seconds.toFixed(1);
  }

  function clearWorkingPad() {
    if (workingPadInputEl) workingPadInputEl.value = '';
  }

  function setWorkingPadOpen(open) {
    if (!workingPadPanelEl || !workingPadToggleEl) return;
    workingPadPanelEl.classList.toggle('hidden', !open);
    workingPadToggleEl.setAttribute('aria-expanded', String(open));
    workingPadToggleEl.textContent = open ? '⌨ Hide working pad' : '⌨ Show working pad';
    if (open) requestFrame(() => workingPadInputEl?.focus());
  }

  function updateWorkingPadVisibility(show) {
    const pad = document.querySelector('.working-pad');
    if (!pad) return;
    pad.classList.toggle('hidden', !show);
    if (!show) setWorkingPadOpen(false);
  }

  function hideQuestion() {
    document.getElementById('questionSection').classList.add('hidden');
    document.querySelector('.timer').classList.add('hidden');
    choicesDiv.classList.add('hidden');
    document.getElementById('inputArea').classList.add('hidden');
    feedbackEl.classList.add('hidden');
    document.getElementById('fractionHint').classList.add('hidden');
  }

  function resetWorkingPad() {
    try { updateWorkingPadVisibility(false); } catch (e) {}
    try { clearWorkingPad(); } catch (e) {}
  }

  function showPlayerReady(player, roundInfo) {
    const title = roundInfo
      ? `${player.name}'s Turn (Round ${roundInfo.round}/${roundInfo.totalRounds})`
      : `${player.name}'s Turn Now`;

    document.getElementById('gameTitle').textContent = title;
    document.getElementById('currentTurnDisplay').textContent = title;
    document.getElementById('currentTurnDisplay').classList.remove('hidden');
    document.getElementById('readyText').classList.add('hidden');
    hideQuestion();
    proceedBtn.classList.remove('hidden');
    resetWorkingPad();
  }

  function renderScoreboard(sorted, currentPlayer, progressFor) {
    scoreboardEl.innerHTML = "";
    sorted.forEach((p, index) => {
      const rank = index + 1;
      const div = document.createElement('div');
      div.className = "sb-player";
      if (currentPlayer && p.name === currentPlayer.name) {
        div.classList.add('sb-player-current');
      }

      const nameEl = document.createElement('div');
      nameEl.className = "sb-name";
      nameEl.innerHTML = `<span>${p.name}</span> <span class="sb-rank-badge">#${rank}</span>`;

      const ptsEl = document.createElement('div');
      ptsEl.className = "sb-points";
      ptsEl.textContent = `${p.points} pts`;

      const metaEl = document.createElement('div');
      metaEl.className = "sb-meta";
      const { target, roundInfo, maxQuestions } = progressFor(p);
      const avg = p.questionsDone ? (p.totalTime / p.questionsDone).toFixed(2) : "-";
      if (roundInfo) {
        const displayRound = scoreboardRound(p.questionsDone, roundInfo);
        metaEl.textContent = `Round ${displayRound}/${roundInfo.totalRounds}, Q${roundInfo.questionInRound}/${roundInfo.questionsPerRound} • Answered: ${p.questionsDone}/${maxQuestions}, Correct: ${p.score} • Avg time: ${avg}s`;
      } else {
        metaEl.textContent = `Answered: ${p.questionsDone}/${target}, Correct: ${p.score} • Avg time: ${avg}s`;
      }

      div.appendChild(nameEl);
      div.appendChild(ptsEl);
      div.appendChild(metaEl);

      scoreboardEl.appendChild(div);
    });
  }

  function showSummary(player, nextPlayer, roundRobinConfig, { isFinal, blockRound, nextRound }) {
    const avgTime = player.questionsDone ? (player.totalTime / player.questionsDone).toFixed(2) : "-";
    let roundSummaryText = `<p>${player.name} completed all questions.</p>`;
    if (roundRobinConfig) {
      if (isFinal) {
        roundSummaryText = `<p>${player.name} completed all ${roundRobinConfig.rounds} rounds (${player.maxQuestions} questions)!</p>`;
      } else {
        roundSummaryText = `<p>${player.name} completed Round ${blockRound} of ${roundRobinConfig.rounds}.</p>`;
      }
    }

    document.getElementById('finishSummary').innerHTML = `
        ${roundSummaryText}
        <p>Points: ${player.points}</p>
        <p>Answered: ${player.questionsDone}/${player.maxQuestions}</p>
        <p>Correct: ${player.score}</p>
        <p>Avg time: ${avgTime}s</p>
      `;
    document.getElementById('finishSummary').classList.remove('hidden');

    const display = document.getElementById('currentTurnDisplay');
    if (nextPlayer !== null) {
      const when = roundRobinConfig ? `(Round ${nextRound})` : 'Now';
      display.textContent = `Next: ${nextPlayer.name}'s Turn ${when}`;
    } else {
      display.textContent = 'Match Complete!';
    }
    display.classList.remove('hidden');
    proceedBtn.classList.remove('hidden');
    hideQuestion();
    resetWorkingPad();
  }

  function hideSummary() {
    document.getElementById('finishSummary').classList.add('hidden');
    document.getElementById('scoreboard').classList.remove('hidden');
    document.getElementById('currentTurnDisplay').classList.add('hidden');
  }

  function showResults() {
    gameDiv.classList.add('hidden');
    resultsDiv.classList.remove('hidden');
  }

  function renderResults(ranked) {
    const champion = ranked[0];
    winnerBannerEl.innerHTML =
      `👑 <span>${champion.name}</span> is the champion! (${champion.points} pts)`;

    let html = `
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Player</th>
            <th>Pts</th>
            <th>Correct</th>
            <th>Questions</th>
            <th>Avg time (s)</th>
          </tr>
        </thead>
        <tbody>
    `;
    ranked.forEach((p, idx) => {
      const avg = p.questionsDone
        ? (p.totalTime / p.questionsDone).toFixed(2)
        : "-";
      html += `
        <tr>
          <td>${idx + 1}</td>
          <td>${p.name}</td>
          <td>${p.points}</td>
          <td>${p.score}</td>
          <td>${p.questionsDone}</td>
          <td>${avg}</td>
        </tr>
      `;
    });
    html += "</tbody></table>";
    resultsTable.innerHTML = html;
  }

  return {
    renderOrder, showStart, showResume, showGame, markSelection, selectButton, showLevels, showTime,
    clearWorkingPad, setWorkingPadOpen, updateWorkingPadVisibility,
    showPlayerReady, renderScoreboard, showSummary, hideSummary, showResults, renderResults
  };
}
