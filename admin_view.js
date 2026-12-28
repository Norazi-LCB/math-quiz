function createAdminView(
  { document, historyList, leaderboardDiv, passwordModal, adminPasswordInput, adminPanel },
  { escapeHtml, rankPlayers, newestFirst, playerStats, playerMetrics, formatDate }
) {
  function showLeaderboard() {
    leaderboardDiv.classList.remove('hidden');
  }

  function renderLeaderboard(list) {
    historyList.innerHTML = "";
    if (list.length === 0) {
      historyList.innerHTML = "<p>No data yet.</p>";
      return;
    }

    list.forEach((entry, index) => {
      const div = document.createElement('div');
      div.className = "history-item";
      div.innerHTML =
        `<strong>#${index + 1} ${escapeHtml(entry.name)}</strong> – ${entry.totalPoints} pts (from ${entry.sessions} matches)`;
      historyList.appendChild(div);
    });
  }

  function resetPassword() {
    adminPasswordInput.value = "";
    adminPasswordInput.focus();
  }

  function promptPassword() {
    passwordModal.classList.remove('hidden');
    resetPassword();
  }

  function hidePassword() {
    passwordModal.classList.add('hidden');
  }

  function openDashboard() {
    hidePassword();
    adminPanel.classList.remove('hidden');
  }

  function selectTab(btn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  }

  function showMatchDetails(players) {
    const modal = document.getElementById('matchDetailsModal');
    const content = document.getElementById('matchDetailsContent');

    // Parse JSON if string
    const decoded = typeof players === 'string' ? JSON.parse(players) : players;

    const sorted = rankPlayers(decoded);

    let html = `
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>Points</th>
                <th>Correct</th>
                <th>Avg Time (s)</th>
              </tr>
            </thead>
            <tbody>
        `;

    sorted.forEach((p, idx) => {
      const avg = p.questionsDone ? (p.totalTime / p.questionsDone).toFixed(2) : "-";
      html += `
            <tr>
              <td>${idx + 1}</td>
              <td>${escapeHtml(p.name)}</td>
              <td>${p.points}</td>
              <td>${p.score}/${p.questionsDone}</td>
              <td>${avg}</td>
            </tr>
          `;
    });

    html += "</tbody></table>";
    content.innerHTML = html;
    modal.classList.remove('hidden');
  }

  function renderMatchHistoryTable(history) {
    const tbody = document.querySelector('#matchHistoryTable tbody');
    tbody.innerHTML = "";

    if (history.length === 0) {
      tbody.innerHTML = "<tr><td colspan='4'>No matches recorded.</td></tr>";
      return;
    }

    const sorted = newestFirst(history);

    sorted.forEach(match => {
      const date = formatDate(match.timestamp);
      const winner = match.players[0];
      const playerCount = match.players.length;

      const tr = document.createElement('tr');
      tr.innerHTML = `
            <td>${date}</td>
            <td><strong>${escapeHtml(winner.name)}</strong> (${winner.points})</td>
            <td>${playerCount}</td>
            <td><button type="button" class="small-btn">View</button></td>
          `;
      tr.querySelector('button').addEventListener('click', () => showMatchDetails(match.players));
      tbody.appendChild(tr);
    });
  }

  function renderPlayerStatsTable(history) {
    const tbody = document.querySelector('#playerStatsTable tbody');
    tbody.innerHTML = "";

    if (history.length === 0) {
      tbody.innerHTML = "<tr><td colspan='7'>No data available.</td></tr>";
      return;
    }

    const sortedStats = playerStats(history);

    sortedStats.forEach((p, index) => {
      const { winRate, avgPts, accuracy } = playerMetrics(p);
      const tr = document.createElement('tr');
      tr.innerHTML = `
            <td>#${index + 1}</td>
            <td>${escapeHtml(p.name)}</td>
            <td>${p.matches}</td>
            <td>${p.wins}</td>
            <td>${winRate}</td>
            <td>${avgPts}</td>
            <td>${accuracy}</td>
          `;
      tbody.appendChild(tr);
    });
  }

  function renderLearningProgress(summary) {
    const content = document.getElementById('learningProgress');
    if (summary === null) {
      content.textContent = 'Learning records could not be read. Existing data was left unchanged.';
      return;
    }
    if (!summary.length) {
      content.innerHTML = '<p>No learning attempts recorded yet.</p>';
      return;
    }
    content.innerHTML = summary.map(player => `
      <h3>${escapeHtml(player.name)}</h3>
      <table><thead><tr><th>Skill</th><th>Level</th><th>Correct / attempts</th>
        <th>Accuracy</th><th>Avg sec</th><th>Hint shown</th><th>Practice attempts</th><th>Recent mastery evidence</th></tr></thead>
      <tbody>${player.skills.map(skill => `<tr>
        <td>${escapeHtml(skill.topic)} · ${escapeHtml(skill.learningObjective)}</td>
        <td>${escapeHtml(skill.difficulty)}</td><td>${skill.correct}/${skill.attempts}</td>
        <td>${(skill.accuracy * 100).toFixed(0)}%</td><td>${skill.averageSeconds.toFixed(1)}</td>
        <td>${skill.hintsShown}/${skill.attempts}</td><td>${skill.practiceAttempts}</td><td>${skill.mastery ? ({
          building:'Building evidence',developing:'Developing',demonstrated:'Demonstrated'
        })[skill.mastery.status]+' ('+skill.mastery.correct+'/'+skill.mastery.count+'; hints '+skill.mastery.hintsShown+'/'+skill.mastery.count+')' : 'Not assessed'}</td></tr>`).join('')}</tbody></table>`).join('');
  }

  return {
    renderLearningProgress, showLeaderboard, renderLeaderboard, promptPassword, hidePassword, resetPassword,
    openDashboard, selectTab, showMatchDetails, renderMatchHistoryTable, renderPlayerStatsTable
  };
}
