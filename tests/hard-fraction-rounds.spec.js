const { test, expect } = require('@playwright/test');

async function clearQuizStorage(page) {
  await page.addInitScript(() => window.localStorage.clear());
}

test.beforeEach(async ({ page }) => {
  await clearQuizStorage(page);
});

test('Hard fraction mode alternates 3 rounds of 3 questions between learners', async ({ page }) => {
  await page.goto('/multiplication_quiz_core.html');
  await page.locator('.mode-btn[data-mode="FRAC"]').click();
  await page.locator('.level-btn[data-level="HARD"]').click();
  await page.locator('#startBtn').click();

  const roundLabel = page.locator('#gameTitle');
  await expect(roundLabel).toHaveText(/Round 1\/3: Question 1\/3/);

  async function answerOneQuestion() {
    const enabledButton = page.locator('#choices button:not(:disabled)').first();
    await expect(enabledButton).toBeVisible({ timeout: 10000 });
    await enabledButton.click();
    await page.waitForTimeout(250);

    const solutionNext = page.locator('#solutionModal:not(.hidden) #solModalNextBtn');
    if (await solutionNext.count() > 0) {
      await solutionNext.click();
      await page.waitForTimeout(250);
    }
    const manualNext = page.locator('button.next-btn');
    if (await manualNext.count() > 0) {
      await manualNext.click();
      await page.waitForTimeout(250);
    }
  }

  async function transitionToNextPlayer() {
    await expect(page.locator('#finishSummary:not(.hidden)')).toBeVisible({ timeout: 10000 });
    const proceedBtn = page.locator('#proceedBtn:not(.hidden)');
    await expect(proceedBtn).toBeVisible();
    await proceedBtn.click();
    await page.waitForTimeout(300);

    // Click proceed on Player Ready screen (starts question)
    if (await proceedBtn.count() > 0) {
      await proceedBtn.click();
      await page.waitForTimeout(300);
    }
    await page.waitForSelector('#choices button:not(:disabled)', { state: 'visible', timeout: 10000 });
  }

  // Player 1 (Adiva) answers Round 1 (3 questions)
  for (let i = 0; i < 3; i += 1) {
    await answerOneQuestion();
  }

  // Transition from Player 1 to Player 2
  await transitionToNextPlayer();
  await expect(roundLabel).toHaveText(/Round 1\/3: Question 1\/3/);

  // Player 2 (Ayaana) answers Round 1 (3 questions)
  for (let i = 0; i < 3; i += 1) {
    await answerOneQuestion();
  }

  // Transition from Player 2 to Player 3
  await transitionToNextPlayer();
  await expect(roundLabel).toHaveText(/Round 1\/3: Question 1\/3/);

  // Player 3 (Azim) answers Round 1 (3 questions)
  for (let i = 0; i < 3; i += 1) {
    await answerOneQuestion();
  }

  // Transition from Player 3 to Player 4
  await transitionToNextPlayer();
  await expect(roundLabel).toHaveText(/Round 1\/3: Question 1\/3/);

  // Player 4 (Auliya) answers Round 1 (3 questions)
  for (let i = 0; i < 3; i += 1) {
    await answerOneQuestion();
  }

  // Transition from Player 4 back to Player 1 (Round 2 begins!)
  await transitionToNextPlayer();
  await expect(roundLabel).toHaveText(/Round 2\/3: Question 1\/3/);
});

test('Hard fraction match saves leaderboard history with round config', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/multiplication_quiz_core.html');
  await page.locator('.mode-btn[data-mode="FRAC"]').click();
  await page.locator('.level-btn[data-level="HARD"]').click();
  await page.locator('#startBtn').click();

  async function finishMatch(maxClicks = 150) {
    for (let q = 0; q < maxClicks; q += 1) {
      if (await page.locator('#results:not(.hidden)').count() > 0) return;
      const btn = page.locator('#choices button:not(:disabled)').first();
      if (await btn.count() === 0) {
        const proceedBtn = page.locator('#proceedBtn:not(.hidden)');
        if (await proceedBtn.count() > 0) {
          await proceedBtn.click();
          await page.waitForTimeout(200);
        }
        await page.waitForTimeout(200);
        continue;
      }
      await btn.click();
      await page.waitForTimeout(200);
      const solutionNext = page.locator('#solutionModal:not(.hidden) #solModalNextBtn');
      if (await solutionNext.count() > 0) {
        await solutionNext.click();
        await page.waitForTimeout(200);
      }
      const manualNext = page.locator('button.next-btn');
      if (await manualNext.count() > 0) {
        await manualNext.click();
        await page.waitForTimeout(200);
      }
      const proceedBtn = page.locator('#proceedBtn:not(.hidden)');
      if (await proceedBtn.count() > 0) {
        await proceedBtn.click();
        await page.waitForTimeout(200);
      }
    }
  }

  await finishMatch();
  await expect(page.locator('#results')).toBeVisible({ timeout: 60000 });

  const hardHistory = await page.evaluate(() => {
    const history = JSON.parse(localStorage.getItem('multQuizCompetitiveHistoryV1') || '[]');
    return history[history.length - 1];
  });
  expect(hardHistory.config.currentMode).toBe('FRAC');
  expect(hardHistory.config.fractionLevel).toBe('HARD');
  expect(hardHistory.config.rounds).toBe(3);
  expect(hardHistory.config.questionsPerRound).toBe(3);
  expect(hardHistory.config.totalQuestionsPerPlayer).toBe(9);
  expect(hardHistory.players.length).toBe(4);
  expect(hardHistory.players[0]).toMatchObject({
    name: expect.any(String),
    points: expect.any(Number),
    score: expect.any(Number),
    questionsDone: 9,
    totalTime: expect.any(Number)
  });
});
