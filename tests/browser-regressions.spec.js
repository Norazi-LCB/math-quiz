const { test, expect } = require('@playwright/test');

const core = '/multiplication_quiz_core.html';
const names = ['A', 'B', 'C', 'D'];

function hardSave(index, counts, target, maxima = [9, 9, 9, 9]) {
  return {
    currentMode: 'FRAC', fractionLevel: 'HARD', currentPlayerIndex: index,
    qPerPlayer: 3, matchId: 'resume-test',
    players: names.map((name, i) => ({
      name, questionsDone: counts[i], targetQuestions: target, maxQuestions: maxima[i],
      points: 0, score: 0, totalTime: 0, correctStreak: 0
    }))
  };
}

async function openSaved(page, snapshot) {
  await page.goto(core);
  await page.evaluate(save => localStorage.setItem('currentGame', JSON.stringify(save)), snapshot);
  await page.reload();
  await page.getByRole('button', { name: 'Resume Game' }).click();
}

for (const [scenario, initial, next, target] of [
  ['ordinary handoff', hardSave(0, [3, 0, 0, 0], 3), 1, 3],
  ['next round', hardSave(3, [3, 3, 3, 3], 3), 0, 6],
  ['unequal player limits', hardSave(3, [3, 3, 3, 3], 3, [3, 9, 9, 9]), 1, 6]
]) {
  test('reloading the ready screen keeps the correct player after ' + scenario, async ({ page }) => {
    await openSaved(page, initial);
    await page.locator('#proceedBtn').click();
    await expect(page.locator('#currentTurnDisplay')).toHaveText(
      "Next: " + names[next] + "'s Turn (Round " + target / 3 + ")"
    );
    await page.locator('#proceedBtn').click();
    const ready = names[next] + "'s Turn (Round " + target / 3 + "/3)";
    await expect(page.locator('#gameTitle')).toHaveText(ready);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('currentGame')));
    expect(saved.currentPlayerIndex).toBe(next);
    expect(saved.players[next].targetQuestions).toBe(target);
    await page.reload();
    await page.locator('#startBtn').click();
    await expect(page.locator('#gameTitle')).toHaveText(ready);
    await page.locator('#proceedBtn').click();
    await expect(page.locator('#gameTitle')).toHaveText('Round ' + target / 3 + '/3: Question 1/3');
    await expect(page.locator('#choices button')).toHaveCount(4);
  });
}

test('a final handoff records one result, closes the leaderboard and replays', async ({ page }) => {
  await openSaved(page, hardSave(3, [9, 9, 9, 9], 9));
  await page.locator('#proceedBtn').click();
  await expect(page.locator('#currentTurnDisplay')).toHaveText('Match Complete!');
  await page.locator('#proceedBtn').click();
  await page.locator('#showLeaderboardBtn').click();
  await expect(page.locator('#historyList .history-item')).toHaveCount(4);
  await page.locator('#closeLeaderboardBtn').click();
  await expect(page.locator('#leaderboard')).toBeHidden();
  await page.locator('#playAgainBtn').click();
  await expect(page.locator('#startBtn')).toHaveText('GO');
  expect(await page.evaluate(() => [
    localStorage.getItem('currentGame'),
    JSON.parse(localStorage.getItem('multQuizCompetitiveHistoryV1')).length
  ])).toEqual([null, 1]);
});

test('a failed Hard generator has the same fallback as a missing one', async ({ page }) => {
  await page.goto(core + '?mode=FRAC&level=HARD');
  const levels = await page.evaluate(() => {
    window.AdvancedFractionEngine = { generateQuestion() { throw Error('simulated'); } };
    const failed = generateQuestion().meta.level;
    window.AdvancedFractionEngine = undefined;
    return [failed, generateQuestion().meta.level];
  });
  expect(levels).toEqual(['MEDIUM', 'MEDIUM']);
});

test('iframe keyboard pad preserves typed working as text and clears it on Next', async ({ page }) => {
  await page.goto('/');
  const frame = page.frameLocator('#mainQuizFrame');
  await frame.locator('[data-mode="FRAC"]').click();
  await frame.locator('[data-level="HARD"]').click();
  // Use a real Hard question with a known incorrect choice to avoid random retries.
  await frame.locator('#startBtn').evaluate(button => {
    const quiz = button.ownerDocument.defaultView;
    const generate = quiz.generateQuestion;
    quiz.generateQuestion = () => {
      const question = generate();
      button.dataset.incorrect = question.options.findIndex(value => value !== question.correct);
      return question;
    };
  });
  await frame.locator('#startBtn').click();
  await frame.locator('#workingPadToggle').click();
  const input = frame.locator('#workingPadInput');
  await expect(input).toBeFocused();
  await input.fill('2 < 3 & <b>working</b>');
  const wrong = Number(await frame.locator('#startBtn').getAttribute('data-incorrect'));
  await frame.locator('#choices button').nth(wrong).click();
  await expect(frame.locator('#solModalContent')).toContainText('2 < 3 & <b>working</b>');
  await frame.locator('#solModalNextBtn').click();
  await expect(frame.locator('#solutionModal')).toBeHidden();
  await expect(input).toHaveValue('');
});

test('damaged saves are skipped and malformed history is preserved on completion', async ({ page }) => {
  await page.goto(core);
  await page.evaluate(() => localStorage.setItem('currentGame', '{}'));
  await page.reload();
  await expect(page.locator('#startBtn')).toHaveText('GO');
  await page.evaluate(() => localStorage.setItem('multQuizCompetitiveHistoryV1', '{'));
  await openSaved(page, hardSave(3, [9, 9, 9, 9], 9));
  await page.locator('#proceedBtn').click();
  await page.locator('#proceedBtn').click();
  await expect(page.getByRole('alert')).toContainText('could not be saved');
  await page.locator('#showLeaderboardBtn').click();
  await expect(page.locator('#historyList')).toHaveText('No data yet.');
  expect(await page.evaluate(() => localStorage.getItem('multQuizCompetitiveHistoryV1'))).toBe('{');
});

test('the legacy Advanced link carries Hard through the launcher without changing preferences', async ({ page }) => {
  await page.goto('/advanced_fraction_quiz.html');
  const quiz = page.frameLocator('#mainQuizFrame');
  await expect(quiz.locator('[data-mode="FRAC"]')).toHaveClass(/active/);
  await expect(quiz.locator('[data-level="HARD"]')).toHaveClass(/active/);
  expect(await page.evaluate(() => localStorage.getItem('selectedMode'))).toBeNull();
  await quiz.locator('#startBtn').click();
  await expect(quiz.locator('#gameTitle')).toHaveText('Round 1/3: Question 1/3');
});

test('Medium explains equivalent answers on the chalkboard and keeps strict scoring', async ({ page }) => {
  await page.goto(core + '?mode=FRAC&level=MEDIUM');
  await page.evaluate(() => {
    const original = Math.random;
    const values = [4.5 / 11, 8.5 / 11, 0, 0];
    Math.random = () => values.shift() ?? original();
    const q = generateMediumAddDiffQuestion(); // 1/6 + 1/10 = 8/30 = 4/15
    Math.random = original;
    window.generateQuestion = () => q;
    document.querySelector('#startBtn').dataset.unreduced = q.options.indexOf('8/30');
  });
  const start = page.locator('#startBtn');
  await start.click();
  await expect(page.locator('#questionText')).toContainText(/simplest form/i);
  const index = Number(await start.getAttribute('data-unreduced'));
  expect(index).toBeGreaterThanOrEqual(0);
  await page.locator('#choices button').nth(index).click();
  await expect(page.locator('#solModalContent')).toContainText(/equivalent/i);
  await expect(page.locator('#solModalContent')).toContainText(/both .* by 2/i);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('currentGame')).players[0]))
    .toMatchObject({ score: 0, points: 0, questionsDone: 1 });
  await page.locator('#solModalNextBtn').click();
  await expect(page.locator('#solutionModal')).toBeHidden();
});

test('learning progress survives reload and can be cleared without erasing match history', async ({page}) => {
  const key = 'mathQuizLearningV1';
  await page.goto(core + '?mode=MULT');
  await page.evaluate(() => {
    const generate = window.generateQuestion;
    window.generateQuestion = () => {
      const q = generate();
      document.querySelector('#startBtn').dataset.answer = q.options.indexOf(q.correct);
      return q;
    };
  });
  await page.locator('#startBtn').click();
  const index = Number(await page.locator('#startBtn').getAttribute('data-answer'));
  await page.locator('#choices button').nth(index).click();
  await expect.poll(() => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{"attempts":[]}').attempts.length,key)).toBe(1);
  await page.reload();
  await page.locator('#adminBtn').click();
  await page.locator('#adminPasswordInput').fill('6221');
  await page.locator('#submitPasswordBtn').click();
  await page.locator('[data-tab="tab-learning"]').click();
  await expect(page.locator('#learningProgress')).toContainText('100%');
  await expect(page.locator('#learningProgress')).toContainText('Recall multiplication facts');
  await page.evaluate(() => localStorage.setItem('multQuizCompetitiveHistoryV1','[]'));
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#clearLearningBtn').click();
  await expect(page.locator('#learningProgress')).toContainText('No learning attempts');
  expect(await page.evaluate(k => [localStorage.getItem(k), localStorage.getItem('multQuizCompetitiveHistoryV1'), Boolean(localStorage.getItem('currentGame'))],key)).toEqual([null,'[]',true]);
});

for (const level of ['EASY','MEDIUM','HARD']) {
  test('Money ' + level + ' runs from the launcher and resumes its saved difficulty', async ({page}) => {
    await page.goto('/?mode=MONEY&level=' + level);
    const quiz = page.frameLocator('#mainQuizFrame');
    await expect(quiz.locator('[data-mode="MONEY"]')).toHaveClass(/active/);
    await expect(quiz.locator('[data-level="' + level + '"]')).toHaveClass(/active/);
    await quiz.locator('#startBtn').evaluate(button => {
      const w = button.ownerDocument.defaultView;
      const generate = w.generateQuestion;
      w.generateQuestion = () => {
        const q = generate();
        button.dataset.difficulty = q.meta.difficulty;
        button.dataset.wrong = q.options.findIndex(option => option !== q.correct);
        return q;
      };
    });
    await quiz.locator('#startBtn').click();
    await expect(quiz.locator('#gameTitle')).toHaveText('Round 1/3: Question 1/5');
    await expect(quiz.locator('#questionText')).toContainText(/RM|sen/);
    await expect(quiz.locator('#choices button')).toHaveCount(4);
    await expect(quiz.locator('#workingPadToggle')).toBeVisible();
    expect(await quiz.locator('#startBtn').getAttribute('data-difficulty')).toBe(level);
    const wrong = Number(await quiz.locator('#startBtn').getAttribute('data-wrong'));
    await quiz.locator('#choices button').nth(wrong).click();
    await expect(quiz.locator('#feedback .solution-box')).toBeVisible();
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('currentGame')));
    expect(save.moneyLevel).toBe(level);
    const learning = await page.evaluate(() => JSON.parse(localStorage.getItem('mathQuizLearningV1')).attempts);
    expect(learning[0]).toMatchObject({ topic: 'MONEY', difficulty: level, isCorrect: false });
    await page.goto('/?mode=MONEY&level=' + (level === 'EASY' ? 'HARD' : 'EASY'));
    await expect(quiz.locator('#startBtn')).toHaveText('Resume Game');
    await quiz.locator('#startBtn').click();
    await quiz.locator('#proceedBtn').click();
    await expect(quiz.locator('#gameTitle')).toHaveText('Round 1/3: Question 2/5');
    const delivered = await quiz.locator('#questionText').evaluate(el => el.ownerDocument.defaultView.generateQuestion().meta.difficulty);
    expect(delivered).toBe(level);
  });
}

test('individual practice revises the learner’s money error without changing a saved match', async ({page}) => {
  await page.goto(core);
  const snapshot=hardSave(0,[0,0,0,0],3);
  await page.evaluate(saved=>localStorage.setItem('currentGame',JSON.stringify(saved)),snapshot);
  await page.reload();
  await page.locator('#practiceBtn').click();
  await page.locator('#practiceLearner').selectOption('player-1');
  await page.locator('#practiceTopic').selectOption('MONEY');
  await page.locator('#practiceLevel').selectOption('HARD');
  await page.locator('#practiceStart').click();
  const wrong=await page.evaluate(()=> {
    const q=practiceController.currentQuestion();
    return q.options.findIndex(v=>v!==q.correct);
  });
  await page.locator('#practiceChoices button').nth(wrong).click();
  await expect(page.locator('#practiceFeedback')).toContainText('Correct answer');
  await page.locator('#practiceExit').click();
  await expect(page.locator('#startBtn')).toHaveText('Resume Game');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('currentGame')))).toEqual(snapshot);
  const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('mathQuizLearningV1')).attempts);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({playerId:'player-1',topic:'MONEY',difficulty:'HARD',source:'practice',isCorrect:false});
  await page.reload();
  await page.locator('#practiceBtn').click();
  await page.locator('#practiceLearner').selectOption('player-1');
  await page.locator('#practiceTopic').selectOption('REVISION');
  await page.locator('#practiceStart').click();
  expect(await page.evaluate(()=>practiceController.currentQuestion().meta.subtype)).toBe(rows[0].subtype);
  expect(await page.evaluate(()=>practiceController.currentQuestion().meta.difficulty)).toBe('HARD');
});

test('adaptive Money advances after five varied correct answers and leaves competition preferences alone', async ({page}) => {
  await page.goto(core+'?mode=FRAC&level=HARD');
  await page.evaluate(()=>localStorage.setItem('selectedFractionLevel','HARD'));
  await page.locator('#practiceBtn').click();
  await page.locator('#practiceLearner').selectOption('player-1');
  await page.locator('#practiceTopic').selectOption('MONEY');
  await page.locator('#practiceLevel').selectOption('ADAPTIVE');
  await page.locator('#practiceStart').click();
  const seen=new Set();
  for(let i=0;i<5;i++){
    await expect(page.locator('#practiceObjective')).toContainText('EASY');
    const q=await page.evaluate(()=>practiceController.currentQuestion());
    seen.add(q.meta.subtype);
    await page.locator('#practiceChoices button').nth(q.options.indexOf(q.correct)).click();
    if(i===4) await expect(page.locator('#practiceFeedback')).toContainText('Next difficulty: Medium');
    await page.locator('#practiceNext').click();
  }
  expect(seen.size).toBe(5);
  await expect(page.locator('#practiceObjective')).toContainText('MEDIUM');
  await page.locator('#practiceExit').click();
  await expect(page.locator('[data-mode="FRAC"]')).toHaveClass(/active/);
  expect(await page.evaluate(()=>localStorage.getItem('selectedFractionLevel'))).toBe('HARD');
  expect(await page.evaluate(()=>localStorage.getItem('currentGame'))).toBeNull();
  await page.reload();
  await page.locator('#practiceBtn').click();
  await page.locator('#practiceLearner').selectOption('player-1');
  await page.locator('#practiceTopic').selectOption('MONEY');
  await page.locator('#practiceLevel').selectOption('ADAPTIVE');
  await page.locator('#practiceStart').click();
  await expect(page.locator('#practiceObjective')).toContainText('MEDIUM');
});

for (const level of ['EASY','MEDIUM','HARD']) {
  test('Time ' + level + ' routes from launcher, shows worked feedback and resumes original difficulty', async ({page}) => {
    await page.goto('/?mode=TIME&level='+level);
    const quiz=page.frameLocator('#mainQuizFrame');
    await expect(quiz.locator('[data-mode="TIME"]')).toHaveClass(/active/);
    await expect(quiz.locator('[data-level="'+level+'"]')).toHaveClass(/active/);
    await quiz.locator('#startBtn').evaluate((button,level)=>{
      const w=button.ownerDocument.defaultView;
      const generate=w.generateQuestion;
      w.generateQuestion=()=>{
        const q=level==='EASY'?w.generateTimeQuestion('EASY','readClock'):generate();
        button.dataset.wrong=q.options.findIndex(v=>v!==q.correct);
        return q;
      };
    },level);
    await quiz.locator('#startBtn').click();
    await expect(quiz.locator('#gameTitle')).toHaveText('Round 1/3: Question 1/5');
    await expect(quiz.locator('#choices button')).toHaveCount(4);
    await expect(quiz.locator('#workingPadToggle')).toBeVisible();
    if(level==='EASY'){
      await expect(quiz.locator('#fractionHint .analogue-clock')).toBeVisible();
      await expect(quiz.locator('#fractionHint .clock-number')).toHaveCount(12);
      await expect(quiz.locator('#fractionHint [role="img"]')).toHaveAttribute('aria-label',/Hour hand/);
    }
    const wrong=Number(await quiz.locator('#startBtn').getAttribute('data-wrong'));
    await quiz.locator('#choices button').nth(wrong).click();
    await expect(quiz.locator('#feedback .solution-box')).toBeVisible();
    const data=await page.evaluate(()=>({
      save:JSON.parse(localStorage.getItem('currentGame')),
      learning:JSON.parse(localStorage.getItem('mathQuizLearningV1')).attempts
    }));
    expect(data.save.timeLevel).toBe(level);
    expect(data.learning[0]).toMatchObject({topic:'TIME',difficulty:level,isCorrect:false});
    if(level==='EASY')expect(data.learning[0].hintShown).toBe(true);
    await page.goto('/?mode=TIME&level='+(level==='EASY'?'HARD':'EASY'));
    await expect(quiz.locator('#startBtn')).toHaveText('Resume Game');
    await quiz.locator('#startBtn').click();
    await quiz.locator('#proceedBtn').click();
    await expect(quiz.locator('#gameTitle')).toHaveText('Round 1/3: Question 2/5');
    expect(await quiz.locator('#questionText').evaluate(el=>el.ownerDocument.defaultView.generateQuestion().meta.difficulty)).toBe(level);
  });
}

test('adaptive Time practice renders a readable clock and advances with diverse correct answers', async ({page}) => {
  await page.goto(core);
  await page.locator('#practiceBtn').click();
  await page.locator('#practiceLearner').selectOption('player-1');
  await page.locator('#practiceTopic').selectOption('TIME');
  await page.locator('#practiceLevel').selectOption('ADAPTIVE');
  await page.locator('#practiceStart').click();
  await expect(page.locator('#practiceVisual .analogue-clock')).toBeVisible();
  const geometry=await page.locator('#practiceVisual .clock-face').boundingBox();
  expect(Math.abs(geometry.width-geometry.height)).toBeLessThan(2);
  const seen=new Set();
  for(let i=0;i<5;i++){
    const q=await page.evaluate(()=>practiceController.currentQuestion());
    expect(q.meta.difficulty).toBe('EASY');
    seen.add(q.meta.subtype);
    await page.locator('#practiceChoices button').nth(q.options.indexOf(q.correct)).click();
    await page.locator('#practiceNext').click();
  }
  expect(seen.size).toBe(5);
  await expect(page.locator('#practiceObjective')).toContainText('MEDIUM');
  await page.locator('#practiceExit').click();
  expect(await page.evaluate(()=>adaptiveStartLevel(quizAssessment.list(),'player-1','TIME'))).toBe('MEDIUM');
  expect(await page.evaluate(()=>localStorage.getItem('currentGame'))).toBeNull();
});

for (const level of ['EASY','MEDIUM','HARD']) {
  test('Measurement ' + level + ' routes from launcher, shows worked feedback and resumes original difficulty', async ({page}) => {
    await page.goto('/?mode=MEASUREMENT&level='+level);
    const quiz=page.frameLocator('#mainQuizFrame');
    await expect(quiz.locator('[data-mode="MEASUREMENT"]')).toHaveClass(/active/);
    await expect(quiz.locator('[data-level="'+level+'"]')).toHaveClass(/active/);
    await quiz.locator('#startBtn').evaluate((button,level)=>{
      const w=button.ownerDocument.defaultView;
      const generate=w.generateQuestion;
      w.generateQuestion=()=>{
        const q=generate();
        button.dataset.wrong=q.options.findIndex(v=>v!==q.correct);
        return q;
      };
    },level);
    await quiz.locator('#startBtn').click();
    await expect(quiz.locator('#gameTitle')).toHaveText('Round 1/3: Question 1/5');
    await expect(quiz.locator('#choices button')).toHaveCount(4);
    await expect(quiz.locator('#workingPadToggle')).toBeVisible();
    const wrong=Number(await quiz.locator('#startBtn').getAttribute('data-wrong'));
    await quiz.locator('#choices button').nth(wrong).click();
    await expect(quiz.locator('#feedback .solution-box')).toBeVisible();
    const data=await page.evaluate(()=>({
      save:JSON.parse(localStorage.getItem('currentGame')),
      learning:JSON.parse(localStorage.getItem('mathQuizLearningV1')).attempts
    }));
    expect(data.save.measurementLevel).toBe(level);
    expect(data.learning[0]).toMatchObject({topic:'MEASUREMENT',difficulty:level,isCorrect:false});
    await page.goto('/?mode=MEASUREMENT&level='+(level==='EASY'?'HARD':'EASY'));
    await expect(quiz.locator('#startBtn')).toHaveText('Resume Game');
    await quiz.locator('#startBtn').click();
    await quiz.locator('#proceedBtn').click();
    await expect(quiz.locator('#gameTitle')).toHaveText('Round 1/3: Question 2/5');
    expect(await quiz.locator('#questionText').evaluate(el=>el.ownerDocument.defaultView.generateQuestion().meta.difficulty)).toBe(level);
  });
}

test('adaptive Measurement practice advances with diverse correct answers', async ({page}) => {
  await page.goto(core);
  await page.locator('#practiceBtn').click();
  await page.locator('#practiceLearner').selectOption('player-1');
  await page.locator('#practiceTopic').selectOption('MEASUREMENT');
  await page.locator('#practiceLevel').selectOption('ADAPTIVE');
  await page.locator('#practiceStart').click();
  const seen=new Set();
  for(let i=0;i<5;i++){
    const q=await page.evaluate(()=>practiceController.currentQuestion());
    expect(q.meta.difficulty).toBe('EASY');
    seen.add(q.meta.subtype);
    await page.locator('#practiceChoices button').nth(q.options.indexOf(q.correct)).click();
    await page.locator('#practiceNext').click();
  }
  expect(seen.size).toBe(5);
  await expect(page.locator('#practiceObjective')).toContainText('MEDIUM');
  await page.locator('#practiceExit').click();
  expect(await page.evaluate(()=>adaptiveStartLevel(quizAssessment.list(),'player-1','MEASUREMENT'))).toBe('MEDIUM');
  expect(await page.evaluate(()=>localStorage.getItem('currentGame'))).toBeNull();
});
