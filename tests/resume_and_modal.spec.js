const { test, expect } = require('@playwright/test');

test('resume flow via saveGameState and reload', async ({ page }) => {
  await page.goto('/multiplication_quiz_core.html');
  await page.locator('.mode-btn[data-mode="FRAC"]').click();
  await page.locator('.level-btn[data-level="HARD"]').click();
  await page.locator('#startBtn').click();
  await expect(page.locator('#game')).toBeVisible();

  // Trigger in-page save of state
  await page.evaluate(() => { try { saveGameState(); } catch (e) { /* ignore */ } });

  await page.reload();
  // Start button should reflect a saved game
  await expect(page.locator('#startBtn')).toHaveText(/Resume/i);
  await expect(page.locator('button', { hasText: 'New Game' })).toBeVisible();
});

// Attempt to trigger the chalkboard modal by choosing a wrong option
test('advanced chalkboard modal appears for a wrong Hard fraction answer', async ({ page }) => {
  await page.goto('/multiplication_quiz_core.html');
  await page.locator('.mode-btn[data-mode="FRAC"]').click();
  await page.locator('.level-btn[data-level="HARD"]').click();
  await page.locator('#startBtn').click();
  await expect(page.locator('#game')).toBeVisible();

  let modalShown = false;
  const getQuestionText = async () => page.locator('#questionText').innerText();
  let currentQuestion = await getQuestionText();

  for (let attempt = 0; attempt < 8 && !modalShown; attempt++) {
    await page.waitForSelector('#choices button', { timeout: 10000 });
    const count = await page.locator('#choices button').count();
    if (count === 0) {
      await page.waitForTimeout(250);
      continue;
    }

    for (let index = 0; index < count && !modalShown; index++) {
      await page.evaluate(i => {
        const buttons = Array.from(document.querySelectorAll('#choices button'));
        if (buttons[i]) buttons[i].click();
      }, index);

      try {
        await page.waitForSelector('#solutionModal:not(.hidden)', { timeout: 2500 });
        modalShown = true;
        break;
      } catch (e) {
        const nextQuestion = await getQuestionText();
        if (nextQuestion !== currentQuestion) {
          currentQuestion = nextQuestion;
          break;
        }
        await page.waitForTimeout(250);
      }
    }
  }

  expect(modalShown).toBe(true);
  await expect(page.locator('#solModalContent')).not.toBeEmpty();
});
