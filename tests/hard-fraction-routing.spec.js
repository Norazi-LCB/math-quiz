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
  await expect(page).toHaveURL(/\/multiplication_quiz\.html$/);
  await mainQuizFrame(page);
});

test('Hard is only selected first and launches Advanced only after GO', async ({ page }) => {
  await page.goto('/multiplication_quiz.html');
  const quiz = await mainQuizFrame(page);

  await quiz.locator('.mode-btn[data-mode="FRAC"]').click();
  await quiz.locator('.level-btn[data-level="HARD"]').click();

  await expect(quiz.locator('.mode-btn[data-mode="FRAC"]')).toHaveClass(/active/);
  await expect(quiz.locator('.level-btn[data-level="HARD"]')).toHaveClass(/active/);
  await expect(page).toHaveURL(/\/multiplication_quiz\.html$/);

  await quiz.locator('#startBtn').click();

  await expect(page).toHaveURL(/\/advanced_fraction_quiz\.html\?from=main$/);
  await expect(page.locator('h1')).toHaveText('Advanced Fraction Match');
  await expect(page.locator('#setup')).toBeVisible();
});

test('Advanced quiz starts a Hard-family question and exposes the keyboard working pad', async ({ page }) => {
  await page.goto('/multiplication_quiz.html');
  const quiz = await mainQuizFrame(page);

  await quiz.locator('.mode-btn[data-mode="FRAC"]').click();
  await quiz.locator('.level-btn[data-level="HARD"]').click();
  await quiz.locator('#startBtn').click();

  await expect(page).toHaveURL(/\/advanced_fraction_quiz\.html\?from=main$/);
  await page.locator('#startBtn').click();

  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#questionFamily')).toHaveText(
    /Multiply fractions|Divide fractions|Add mixed numbers|Subtract with regrouping|Fraction of a quantity|Order three fractions/
  );
  await expect(page.locator('#workingPadToggle')).toBeVisible();
  await expect(page.locator('#choices button')).toHaveCount(4);
});

test('Easy fractions still run inside the standard quiz engine', async ({ page }) => {
  await page.goto('/multiplication_quiz.html');
  const quiz = await mainQuizFrame(page);

  await quiz.locator('.mode-btn[data-mode="FRAC"]').click();
  await quiz.locator('.level-btn[data-level="EASY"]').click();
  await quiz.locator('#startBtn').click();

  await expect(page).toHaveURL(/\/multiplication_quiz\.html$/);
  await expect(quiz.locator('#game')).toBeVisible();
  await expect(quiz.locator('#questionText')).toBeVisible();
});
