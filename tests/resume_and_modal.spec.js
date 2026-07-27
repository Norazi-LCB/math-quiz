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
  // Capture console and page errors to help diagnose intermittent closures
  const logs = [];
  page.on('console', msg => logs.push({ kind: 'console', type: msg.type(), text: msg.text() }));
  page.on('pageerror', err => logs.push({ kind: 'pageerror', message: err.message, stack: err.stack }));
  page.on('crash', () => logs.push({ kind: 'crash' }));

  let modalShown = false;
  const getQuestionText = async () => {
    await page.waitForSelector('#questionText', { state: 'visible', timeout: 5000 });
    return page.locator('#questionText').innerText();
  };
  let currentQuestion = await getQuestionText();

  for (let attempt = 0; attempt < 8 && !modalShown; attempt++) {
    // If the page was unexpectedly closed/crashed, abort early and surface logs
    if (page.isClosed && page.isClosed()) break;
    await page.waitForSelector('#choices button', { timeout: 10000 });
    const count = await page.locator('#choices button').count();
    if (count === 0) {
      await page.waitForTimeout(250);
      continue;
    }

    for (let index = 0; index < count && !modalShown; index++) {
      const btn = page.locator('#choices button').nth(index);
      // Use Playwright click to ensure stable interaction across workers
      try {
        await btn.click({ timeout: 2000 });
      } catch (e) {
        // If click fails (detached/hidden), skip to next
        continue;
      }

      try {
        await page.waitForSelector('#solutionModal:not(.hidden)', { timeout: 2500 });
        modalShown = true;
        break;
      } catch (e) {
        // If modal didn't show, check whether question advanced; if so, update and continue outer loop
        let nextQuestion = null;
        try {
          nextQuestion = await getQuestionText();
        } catch (err) {
          // If questionText not available, wait a bit and continue
          await page.waitForTimeout(250);
          continue;
        }
        if (nextQuestion !== currentQuestion) {
          currentQuestion = nextQuestion;
          break;
        }
        await page.waitForTimeout(250);
      }
    }
  }

  if (!modalShown) {
    console.error('Modal was not shown; captured logs:');
    console.error(JSON.stringify(logs, null, 2));
  }
  expect(modalShown).toBe(true);
  await expect(page.locator('#solModalContent')).not.toBeEmpty();
});
