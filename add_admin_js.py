# Add admin JavaScript functionality
with open('multiplication_quiz.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Find the proceedBtn event listener and add admin JS after it
proceedBtn_code = '''      proceedBtn.addEventListener('click', () => {
        if (!document.getElementById('finishSummary').classList.contains('hidden')) {
          document.getElementById('finishSummary').classList.add('hidden');
          document.getElementById('scoreboard').classList.remove('hidden');
          document.getElementById('currentTurnDisplay').classList.add('hidden');
          currentPlayerIndex++;
          if (currentPlayerIndex >= players.length) {
            endGame();
            return;
          }
          showPlayerReady();
        } else {
          showQuestion();
        }
      });
    </script>'''

admin_js = '''      proceedBtn.addEventListener('click', () => {
        if (!document.getElementById('finishSummary').classList.contains('hidden')) {
          document.getElementById('finishSummary').classList.add('hidden');
          document.getElementById('scoreboard').classList.remove('hidden');
          document.getElementById('currentTurnDisplay').classList.add('hidden');
          currentPlayerIndex++;
          if (currentPlayerIndex >= players.length) {
            endGame();
            return;
          }
          showPlayerReady();
        } else {
          showQuestion();
        }
      });

      // ===== ADMIN FUNCTIONALITY =====
      const adminPanel = document.getElementById('adminPanel');
      const passwordModal = document.getElementById('passwordModal');
      const adminPasswordInput = document.getElementById('adminPasswordInput');
      const submitPasswordBtn = document.getElementById('submitPasswordBtn');
      const cancelPasswordBtn = document.getElementById('cancelPasswordBtn');

      document.getElementById('adminBtn').addEventListener('click', () => {
        passwordModal.classList.remove('hidden');
        adminPasswordInput.value = "";
        adminPasswordInput.focus();
      });

      function checkPassword() {
        const password = adminPasswordInput.value;
        if (password === "6221") {
          passwordModal.classList.add('hidden');
          adminPanel.classList.remove('hidden');
          renderAdminDashboard();
        } else {
          alert("Incorrect password!");
          adminPasswordInput.value = "";
          adminPasswordInput.focus();
        }
      }

      submitPasswordBtn.addEventListener('click', checkPassword);
      
      adminPasswordInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') checkPassword();
      });

      cancelPasswordBtn.addEventListener('click', () => {
        passwordModal.classList.add('hidden');
      });

      // Tab Switching
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
          document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
          
          btn.classList.add('active');
          document.getElementById(btn.dataset.tab).classList.add('active');
        });
      });

      function renderAdminDashboard() {
        const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
        renderMatchHistoryTable(history);
        renderPlayerStatsTable(history);
      }

      function renderMatchHistoryTable(history) {
        const tbody = document.querySelector('#matchHistoryTable tbody');
        tbody.innerHTML = "";
        
        if (history.length === 0) {
          tbody.innerHTML = "<tr><td colspan='4'>No matches recorded.</td></tr>";
          return;
        }

        const sorted = [...history].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        sorted.forEach(match => {
          const date = new Date(match.timestamp).toLocaleString();
          const winner = match.players[0]; 
          const playerCount = match.players.length;
          
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td>${date}</td>
            <td><strong>${winner.name}</strong> (${winner.points})</td>
            <td>${playerCount}</td>
            <td><button class="small-btn" onclick="alert('${match.players.map(p => `${p.name}: ${p.points}pts`).join('\\\\n')}')">View</button></td>
          `;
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

        const stats = {};

        history.forEach(match => {
          match.players.forEach((p, index) => {
            if (!stats[p.name]) {
              stats[p.name] = {
                name: p.name,
                matches: 0,
                wins: 0,
                totalPoints: 0,
                totalCorrect: 0,
                totalQuestions: 0
              };
            }
            stats[p.name].matches++;
            stats[p.name].totalPoints += p.points;
            stats[p.name].totalCorrect += p.score;
            stats[p.name].totalQuestions += p.questionsDone;
            if (index === 0) stats[p.name].wins++;
          });
        });

        const sortedStats = Object.values(stats).sort((a, b) => b.totalPoints - a.totalPoints);

        sortedStats.forEach((p, index) => {
          const winRate = ((p.wins / p.matches) * 100).toFixed(0) + "%";
          const avgPts = (p.totalPoints / p.matches).toFixed(0);
          const accuracy = p.totalQuestions ? ((p.totalCorrect / p.totalQuestions) * 100).toFixed(1) + "%" : "-";

          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td>#${index + 1}</td>
            <td>${p.name}</td>
            <td>${p.matches}</td>
            <td>${p.wins}</td>
            <td>${winRate}</td>
            <td>${avgPts}</td>
            <td>${accuracy}</td>
          `;
          tbody.appendChild(tr);
        });
      }

      document.getElementById('clearHistoryBtn').addEventListener('click', () => {
        if (confirm("Are you sure you want to delete all history? This cannot be undone.")) {
          localStorage.removeItem(HISTORY_KEY);
          alert("History cleared.");
          renderAdminDashboard();
          loadLeaderboard();
        }
      });
    </script>'''

content = content.replace(proceedBtn_code, admin_js)

with open('multiplication_quiz.html', 'w', encoding='utf-8') as f:
    f.write(content)

print("Added admin JavaScript!")
