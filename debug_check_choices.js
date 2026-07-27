const { chromium } = require('playwright');
const path = require('path');
(async ()=>{
  const file = 'file://'+path.resolve('multiplication_quiz_core.html');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(file);
  await page.click('.mode-btn[data-mode="FRAC"]');
  await page.click('.level-btn[data-level="HARD"]');
  await page.click('#startBtn');
  await page.waitForSelector('#game:not(.hidden)');
  await page.waitForTimeout(500);
  const info = await page.evaluate(()=>{
    const els = Array.from(document.querySelectorAll('#choices button'));
    return els.map((el,index)=>{
      const rect = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      const inner = Array.from(el.querySelectorAll('*')).map(c=>({tag:c.tagName, cs: window.getComputedStyle(c).cssText, pointer: window.getComputedStyle(c).pointerEvents}));
      const cx = rect.left + rect.width/2;
      const cy = rect.top + rect.height/2;
      const topEl = document.elementFromPoint(cx, cy);
      const topDesc = topEl ? { tag: topEl.tagName, classes: Array.from(topEl.classList || []) , id: topEl.id } : null;
      return {index, text: el.innerText, disabled: el.disabled, ariaDisabled: el.getAttribute('aria-disabled'), style: cs.cssText, rect: {x:rect.x,y:rect.y,width:rect.width,height:rect.height}, classes: Array.from(el.classList), topAtCenter: topDesc, children: inner};
    });
  });
  console.log(JSON.stringify(info,null,2));
  await browser.close();
})();
