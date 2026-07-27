const { test, expect } = require('@playwright/test');

test('working pad hides on finish and is cleared when advancing', async ({ page }) => {
  // Ensure the page's GAME_CONFIG defaultQuestionsPerPlayer is 1 before scripts run
  await page.addInitScript(() => {
    window.GAME_CONFIG = window.GAME_CONFIG || {};
    window.GAME_CONFIG.defaultQuestionsPerPlayer = 1;
  });
  await page.goto('/multiplication_quiz_core.html');

  await page.locator('.mode-btn[data-mode="FRAC"]').click();
  await page.locator('.level-btn[data-level="HARD"]').click();
  await page.locator('#startBtn').click();

  await expect(page.locator('#game')).toBeVisible();

  // Open working pad and type some notes
  await page.locator('#workingPadToggle').click();
  await expect(page.locator('#workingPadPanel')).toBeVisible();
  await page.locator('#workingPadInput').fill('3/4 × 2/5 =');

  // Answer the question (choose first option)
  await page.locator('#choices button').first().click();

  // After answering (qPerPlayer=1) finish summary should be visible
  await expect(page.locator('#finishSummary')).toBeVisible({ timeout: 5000 });

  // Working pad should be hidden and cleared
  await expect(page.locator('.working-pad')).toHaveClass(/hidden/);
  const val = await page.locator('#workingPadInput').inputValue();
  expect(val).toBe('');
});
