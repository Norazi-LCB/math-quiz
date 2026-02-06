# Add admin button and dashboard to HTML
with open('multiplication_quiz.html', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add Admin button after GO button
content = content.replace(
    '  <button id="startBtn">GO</button>\n</div>',
    '  <button id="startBtn">GO</button>\n  <button id="adminBtn" class="secondary-btn" style="margin-top: 10px; font-size: 0.9rem; padding: 8px 16px;">Admin</button>\n</div>'
)

# 2. Add password modal and admin dashboard after leaderboard div
leaderboard_close = '''    </div>

    <script>'''

admin_html = '''    </div>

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

    <script>'''

content = content.replace(leaderboard_close, admin_html)

with open('multiplication_quiz.html', 'w', encoding='utf-8') as f:
    f.write(content)

print("Added admin HTML components!")
