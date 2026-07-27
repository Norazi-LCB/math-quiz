const { test, expect } = require('@playwright/test');

test('working pad hides on finish and is cleared when advancing', async ({ page }) => {
  // Ensure the page's GAME_CONFIG defaultQuestionsPerPlayer is 1 before scripts run
  await page.addInitScript(() => {
    window.GAME_CONFIG = window.GAME_CONFIG || {};
    window.GAME_CONFIG.defaultQuestionsPerPlayer = 1;
  });
  await page.goto('/multiplication_quiz_core.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.locator('.mode-btn[data-mode="FRAC"]').click();
  await page.locator('.level-btn[data-level="HARD"]').click();
  await page.locator('#startBtn').click();

  await expect(page.locator('#game')).toBeVisible();

  // Open working pad and type some notes
  await page.locator('#workingPadToggle').click();
  await expect(page.locator('#workingPadPanel')).toBeVisible();
  await page.locator('#workingPadInput').fill('3/4 × 2/5 =');

  // Instead of relying on UI timing for auto-advance, force the player to be marked finished
  await page.evaluate(() => {
    // mark current player as finished and re-run the UI update
    players[currentPlayerIndex].questionsDone = getPlayerTargetQuestions(players[currentPlayerIndex]);
    showQuestion();
  });

  // After forcing finish, finish summary should be visible
  await expect(page.locator('#finishSummary')).toBeVisible({ timeout: 2000 });

  // Working pad should be hidden and cleared
  await expect(page.locator('.working-pad')).toHaveClass(/hidden/);
  const val = await page.locator('#workingPadInput').inputValue();
  expect(val).toBe('');
});
