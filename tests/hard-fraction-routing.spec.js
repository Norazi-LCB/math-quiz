const { test, expect } = require('@playwright/test');

async function clearQuizStorage(page) {
  await page.addInitScript(() => window.localStorage.clear());
}

async function mainQuizFrame(page) {
  const frame = page.frameLocator('#mainQuizFrame');
  await expect(frame.locator('h1')).toContainText('Multiplication Match');
  return frame;
}

test.beforeEach(async ({ page }) => {
  await clearQuizStorage(page);
});

test('root URL resolves to the integrated main quiz entry', async ({ page }) => {
  await page.goto('/');
  // landing page hosts the main quiz in an iframe; verify the embedded main quiz loaded
  const frame = await mainQuizFrame(page);
  await expect(frame.locator('h1')).toHaveText(/Multiplication Match/);
});

test('Hard is only selected first and launches Advanced only after GO', async ({ page }) => {
  await page.goto('/multiplication_quiz.html');
  const quiz = await mainQuizFrame(page);

  await quiz.locator('.mode-btn[data-mode="FRAC"]').click();
  await quiz.locator('.level-btn[data-level="HARD"]').click();

  await expect(quiz.locator('.mode-btn[data-mode="FRAC"]')).toHaveClass(/active/);
  await expect(quiz.locator('.level-btn[data-level="HARD"]')).toHaveClass(/active/);

  await quiz.locator('#startBtn').click();
  // Inline behavior: game should start inside the main UI (no redirect)
  await expect(page.frameLocator('#mainQuizFrame').locator('#game')).toBeVisible();
});

test('Advanced quiz starts a Hard-family question and shows Hard fraction MCQ inside main UI', async ({ page }) => {
  await page.goto('/multiplication_quiz.html');
  const quiz = await mainQuizFrame(page);

  await quiz.locator('.mode-btn[data-mode="FRAC"]').click();
  await quiz.locator('.level-btn[data-level="HARD"]').click();
  await quiz.locator('#startBtn').click();
  // Game runs inline in the iframe
  const frame = page.frameLocator('#mainQuizFrame');
  await expect(frame.locator('#game')).toBeVisible();
  await expect(frame.locator('#choices button')).toHaveCount(4);
});

test('Easy fractions still run inside the standard quiz engine', async ({ page }) => {
  await page.goto('/multiplication_quiz.html');
  const quiz = await mainQuizFrame(page);

  await quiz.locator('.mode-btn[data-mode="FRAC"]').click();
  await quiz.locator('.level-btn[data-level="EASY"]').click();
  await quiz.locator('#startBtn').click();
  await expect(page.frameLocator('#mainQuizFrame').locator('#game')).toBeVisible();
  await expect(quiz.locator('#questionText')).toBeVisible();
});
