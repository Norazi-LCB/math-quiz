const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4173/multiplication_quiz_core.html');
  await page.click('.mode-btn[data-mode="FRAC"]');
  await page.click('.level-btn[data-level="HARD"]');
  await page.click('#startBtn');
  await page.waitForSelector('#game:not(.hidden)');
  await page.waitForTimeout(1000);
  const info = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('#choices button'));
    return els.map((el, index) => ({
      index,
      text: el.innerText,
      disabled: el.disabled,
      attrDisabled: el.getAttribute('disabled'),
      ariaDisabled: el.getAttribute('aria-disabled'),
      style: window.getComputedStyle(el).cssText,
      rect: el.getBoundingClientRect().toJSON(),
      classes: Array.from(el.classList),
      tag: el.tagName,
      parentHidden: el.closest('div.hidden') !== null
    }));
  });
  console.log('page.isVisible', await page.isVisible('#choices button'));
  console.log('page.isEnabled', await page.isEnabled('#choices button'));
  console.log(JSON.stringify(info, null, 2));
  await browser.close();
})();
