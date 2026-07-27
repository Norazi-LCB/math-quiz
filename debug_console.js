const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.on('console', msg => console.log('CONSOLE['+msg.type()+']', msg.text()));
  page.on('pageerror', err => console.log('PAGEERROR', err.message));
  const filePath = path.resolve(__dirname, 'multiplication_quiz_core.html');
  const url = 'file://' + filePath.replace(/\\/g, '/');
  console.log('Loading', url);
  await page.goto(url, { waitUntil: 'load', timeout: 10000 }).catch(e => console.log('GOTO ERR', e.message));
  await page.waitForTimeout(2000);
  // Try to click FRAC/HARD and start
  try {
    await page.click('.mode-btn[data-mode="FRAC"]');
    await page.click('.level-btn[data-level="HARD"]');
    await page.click('#startBtn');
  } catch (e) {
    console.log('INTERACT ERR', e.message);
  }
  await page.waitForTimeout(2000);
  const choices = await page.$$eval('#choices button', els => els.map(e => e.innerText));
  console.log('choices found', choices.length, choices);
  await browser.close();
})();