function createQuizView(
  {
    document, setupDiv, gameDiv, resultsDiv, startBtn, scoreboardEl, questionTextEl, timerDisplay,
    choicesDiv, feedbackEl, proceedBtn, winnerBannerEl, resultsTable,
    workingPadToggleEl, workingPadPanelEl, workingPadInputEl
  },
  { requestFrame, scoreboardRound, escapeHtml, fracToHTML, renderFractionPie, renderComparePies, renderAnalogueClock, parseFracVal, gcd }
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
      if (p === currentPlayer) {
        div.classList.add('sb-player-current');
      }

      const nameEl = document.createElement('div');
      nameEl.className = "sb-name";
      nameEl.innerHTML = `<span>${escapeHtml(p.name)}</span> <span class="sb-rank-badge">#${rank}</span>`;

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
    let roundSummaryText = `<p>${escapeHtml(player.name)} completed all questions.</p>`;
    if (roundRobinConfig) {
      if (isFinal) {
        roundSummaryText = `<p>${escapeHtml(player.name)} completed all ${roundRobinConfig.rounds} rounds (${player.maxQuestions} questions)!</p>`;
      } else {
        roundSummaryText = `<p>${escapeHtml(player.name)} completed Round ${blockRound} of ${roundRobinConfig.rounds}.</p>`;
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

  function showHistoryWarning() {
    const warning = document.createElement('p');
    warning.setAttribute('role', 'alert');
    warning.textContent = 'This result could not be saved to match history. Your previous history was left unchanged.';
    resultsDiv.appendChild(warning);
  }

  function renderResults(ranked) {
    const champion = ranked[0];
    winnerBannerEl.innerHTML =
      `👑 <span>${escapeHtml(champion.name)}</span> is the champion! (${champion.points} pts)`;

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
          <td>${escapeHtml(p.name)}</td>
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

  function showQuestionScreen(roundInfo, showLiveTimer) {
    document.getElementById('gameTitle').textContent = roundInfo
      ? `Round ${roundInfo.round}/${roundInfo.totalRounds}: Question ${roundInfo.questionInRound}/${roundInfo.questionsPerRound}`
      : 'Question';
    document.getElementById('currentTurnDisplay').classList.add('hidden');
    document.getElementById('readyText').classList.add('hidden');
    document.getElementById('questionSection').classList.remove('hidden');
    if (showLiveTimer) {
      document.querySelector('.timer').classList.remove('hidden');
    }

    feedbackEl.classList.remove('hidden');
    proceedBtn.classList.add('hidden');
  }

  function renderHint(q, isFraction) {
    const fractionHintEl = document.getElementById('fractionHint');

    if (q.visual?.kind === 'clock') {
      fractionHintEl.classList.remove('hidden');
      fractionHintEl.innerHTML = renderAnalogueClock(q.visual);
    } else if (isFraction && q.visual) {
      fractionHintEl.classList.remove('hidden');
      if (q.visual.kind === 'bar' || q.visual.kind === 'pie') {
        // Hide label if Identify, Simplify, or Equivalent (redundant)
        const showLabel = !['identify', 'simplify', 'equivalent'].includes(q.meta.subtype);
        fractionHintEl.innerHTML = renderFractionPie(q.visual.numerator, q.visual.denominator, showLabel);
      } else if (q.visual.kind === 'compareBars' || q.visual.kind === 'comparePies') {
        fractionHintEl.innerHTML = renderComparePies(
          q.visual.left.numerator, q.visual.left.denominator,
          q.visual.right.numerator, q.visual.right.denominator
        );
      }
    } else {
      fractionHintEl.classList.add('hidden');
      fractionHintEl.innerHTML = "";
    }
  }

  function renderQuestion(q, isFraction, showPad, submit) {
    renderHint(q, isFraction);
    updateWorkingPadVisibility(showPad);
    if (showPad) {
      clearWorkingPad();
      if (workingPadInputEl) {
        workingPadInputEl.placeholder = q.meta?.topic === 'MONEY'
          ? 'Example:\n3 × RM4.50 = RM13.50\nRM20.00 − RM13.50 = RM6.50'
          : q.meta?.topic === 'TIME'
          ? 'Example:\n1 hour = 60 minutes\n09:40 + 35 min = 10:15'
          : q.meta?.topic === 'MEASUREMENT'
          ? 'Example:\n1 m = 100 cm\n2 m 35 cm = 235 cm'
          : 'Example:\n  10/11 × 3/10\n  = 10/11 × 10/3\n  = 100/33\n  = 3 1/33';
      }
    }
    questionTextEl.setAttribute('data-topic', q.meta?.topic || '');
    choicesDiv.setAttribute('data-topic', q.meta?.topic || '');

    questionTextEl.innerHTML = fracToHTML(q.questionText || `${q.a} ${q.operator} ${q.b} = ?`);
    questionTextEl.classList.remove('fade-in');
    void questionTextEl.offsetWidth;
    questionTextEl.classList.add('fade-in');

    choicesDiv.innerHTML = "";
    feedbackEl.textContent = "";
    gameDiv.classList.remove('correct-flash', 'wrong-shake');

    if (q.type === 'mcq') {
      choicesDiv.classList.remove('hidden');
      document.getElementById('inputArea').classList.add('hidden');

      q.options.forEach(val => {
        const btn = document.createElement('button');
        btn.innerHTML = fracToHTML(val);
        btn.onclick = () => submit(val);
        choicesDiv.appendChild(btn);
      });
    } else {
      choicesDiv.classList.add('hidden');
      const inputArea = document.getElementById('inputArea');
      inputArea.classList.remove('hidden');

      const input = document.getElementById('answerInput');
      input.value = "";
      input.focus();

      const submitHandler = () => {
        const raw = input.value.trim();
        const val = Number(raw);
        if (!raw || !Number.isFinite(val)) return;
        submit(val);

        // Detach both submission paths after a valid answer.
        document.getElementById('submitAnswerBtn').onclick = null;
        input.onkeydown = null;
      };

      document.getElementById('submitAnswerBtn').onclick = submitHandler;
      input.onkeydown = (e) => {
        if (e.key === "Enter") submitHandler();
      };
    }
  }

  function setInputDisabled(disabled) {
    document.getElementById('submitAnswerBtn').disabled = disabled;
    document.getElementById('answerInput').disabled = disabled;
  }

  function disableAnswers() {
    choicesDiv.querySelectorAll('button').forEach(button => button.disabled = true);
    setInputDisabled(true);
  }

  function showCorrect(outcome, multiplier) {
    const { speedBonus, streakBonus, totalGain } = outcome;
    feedbackEl.textContent =
      `✅ Correct! +${totalGain} pts (100 base + ${speedBonus} speed + ${streakBonus} streak) × ${multiplier.toFixed(2).replace(/0$/, '')}`;
    feedbackEl.style.color = "#16a34a";

    gameDiv.classList.remove('correct-flash');
    void gameDiv.offsetWidth;
    gameDiv.classList.add('correct-flash');
  }

  function showIncorrect(chosen, correct, q, isFrac, onNext, openBoard) {
    // Equivalent fractions can merit a simplification hint even when strict grading fails.
    const chosenVal  = parseFracVal(chosen);
    const correctVal = parseFracVal(correct);
    const forgotSimplify = isFrac && Math.abs(chosenVal - correctVal) < 1e-9;

    let html = '';
    if (forgotSimplify) {
      html =
        `❌ Almost — but you need to simplify!<br>` +
        `<span style="font-size:1.1em">${fracToHTML(chosen)} = ${fracToHTML(correct)}</span><br>` +
        `<small style="color:#6b7280">Always reduce the fraction to its lowest terms.</small>`;
    } else if (isFrac) {
      // Work out whether the correct answer is simplified at all (check gcd)
      const parts = String(correct).split('/');
      const isSimplified = parts.length === 2
        ? gcd(Number(parts[0]), Number(parts[1])) === 1
        : true;
      const isCompare = q?.meta?.subtype === 'compare';
      html =
        `❌ Incorrect. Correct answer: <span style="font-size:1.1em">${fracToHTML(correct)}</span><br>` +
        (!isCompare && isSimplified
          ? `<small style="color:#6b7280">💡 Remember: always simplify your answer to lowest terms.</small>`
          : '');
    } else {
      html = `❌ Incorrect. Correct answer: <strong>${correct}</strong>`;
    }

    if (q?.solution) html += q.solution;
    feedbackEl.innerHTML = html;
    feedbackEl.style.color = "#dc2626";

    if (openBoard) {
      feedbackEl.innerHTML = '';
      feedbackEl.classList.add('hidden');
      openBoard(q, onNext, forgotSimplify ? chosen : null);
    } else {
      const nextBtn = document.createElement('button');
      nextBtn.textContent = 'Next →';
      nextBtn.className = 'next-btn';
      nextBtn.onclick = onNext;
      feedbackEl.appendChild(nextBtn);
    }

    gameDiv.classList.remove('wrong-shake');
    void gameDiv.offsetWidth;
    gameDiv.classList.add('wrong-shake');
  }

  return {
    showQuestionScreen, renderQuestion, setInputDisabled, disableAnswers, showCorrect, showIncorrect,
    renderOrder, showStart, showResume, showGame, markSelection, selectButton, showLevels, showTime,
    clearWorkingPad, setWorkingPadOpen, updateWorkingPadVisibility,
    showPlayerReady, renderScoreboard, showSummary, hideSummary, showResults, showHistoryWarning, renderResults
  };
}
