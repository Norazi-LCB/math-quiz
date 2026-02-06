import os

def install_admin():
    file_path = 'multiplication_quiz.html'
    
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    # 1. Add Admin Button
    if 'id="adminBtn"' not in content:
        print("Adding Admin Button...")
        target_btn = '<button id="startBtn">GO</button>'
        replacement_btn = '<button id="startBtn">GO</button>\n  <button id="adminBtn" class="secondary-btn" style="margin-top: 10px; font-size: 0.9rem; padding: 8px 16px;">Admin</button>'
        content = content.replace(target_btn, replacement_btn)
    else:
        print("Admin Button already present.")

    # 2. Add Admin HTML Components
    if 'id="passwordModal"' not in content:
        print("Adding Admin HTML Components...")
        # Find the end of leaderboard div
        leaderboard_end_marker = '  <button onclick="document.getElementById(\'leaderboard\').classList.add(\'hidden\')">\n    Close\n  </button>\n</div>'
        
        admin_html = '''
<div id="passwordModal" class="card hidden">
  <h2>Enter Admin Password</h2>
  <input type="password" id="adminPasswordInput" placeholder="Password" />
  <div class="modal-buttons" style="margin-top: 15px;">
    <button id="submitPasswordBtn">Submit</button>
    <button id="cancelPasswordBtn" class="secondary-btn">Cancel</button>
  </div>
</div>

<div id="adminPanel" class="card hidden admin-dashboard">
  <div class="admin-header">
    <h2>Admin Dashboard</h2>
    <button class="close-btn" onclick="document.getElementById('adminPanel').classList.add('hidden')">&times;</button>
  </div>

  <div class="admin-tabs">
    <button class="tab-btn active" data-tab="tab-history">Match History</button>
    <button class="tab-btn" data-tab="tab-stats">Player Stats</button>
    <button class="tab-btn" data-tab="tab-actions">Actions</button>
  </div>

  <div class="tab-content active" id="tab-history">
    <div class="table-container">
      <table id="matchHistoryTable">
        <thead>
          <tr>
            <th>Date</th>
            <th>Winner</th>
            <th>Players</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </div>
  </div>

  <div class="tab-content" id="tab-stats">
    <div class="table-container">
      <table id="playerStatsTable">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Player</th>
            <th>Matches</th>
            <th>Wins</th>
            <th>Win %</th>
            <th>Avg Pts</th>
            <th>Accuracy</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </div>
  </div>

  <div class="tab-content" id="tab-actions">
    <div class="admin-actions-centered">
      <p>Manage your competitive history data here.</p>
      <button id="clearHistoryBtn" style="background: var(--error-color);">Clear All History</button>
    </div>
  </div>
</div>
'''
        # We insert it after the leaderboard div
        # Note: The marker might vary slightly in whitespace, so let's be careful.
        # We can look for the closing </div> of leaderboard and <script> tag.
        
        # Alternative: Insert before <script> tag if we are sure it's the right place.
        # The script tag starts immediately after leaderboard in the original file?
        # Let's check the file content around line 70.
        
        if leaderboard_end_marker in content:
             content = content.replace(leaderboard_end_marker, leaderboard_end_marker + '\n' + admin_html)
        else:
             # Fallback: Insert before <script>
             print("Leaderboard marker not found exactly. Inserting before <script>...")
             content = content.replace('<script>', admin_html + '\n<script>')

    # 3. Add Admin JavaScript
    if '// ===== ADMIN FUNCTIONALITY =====' not in content:
        print("Adding Admin JavaScript...")
        admin_js = '''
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
'''
        # Insert before the last </script> tag
        last_script_tag = content.rfind('</script>')
        if last_script_tag != -1:
            content = content[:last_script_tag] + admin_js + content[last_script_tag:]
        else:
            print("Error: Could not find closing script tag.")

    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(content)
    
    print("Installation complete.")

if __name__ == "__main__":
    install_admin()
