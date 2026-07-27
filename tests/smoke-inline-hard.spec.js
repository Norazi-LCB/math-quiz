const { test, expect } = require('@playwright/test');

test('inline Hard fractions run inside main UI', async ({ page }) => {
  await page.goto('/multiplication_quiz_core.html');
  // Click Fractions mode
  await page.locator('.mode-btn[data-mode="FRAC"]').click();
  await page.locator('.level-btn[data-level="HARD"]').click();
  // Click start (should start inline)
  await page.locator('#startBtn').click();
  // Game should be visible in main UI
  await expect(page.locator('#game')).toBeVisible();
  // If hard level, question family should be one of advanced labels OR the engine provided options count 4
  await expect(page.locator('#choices button')).toHaveCount(4);
});
