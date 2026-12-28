const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.clear());
  await page.goto('/multiplication_quiz_core.html');
});

test('combined topic mode mixes valid decimal, percentage, and ratio MCQs', async ({ page }) => {
  const topics = [
    { mode: 'DECIMAL', prompt: /\d+\.\d+ [+\u2212] \d+\.\d+ = \?/ },
    { mode: 'PERCENT', prompt: /%|percentage/i },
    { mode: 'RATIO', prompt: /\d+:\d+ = / }
  ];

  await page.locator('.mode-btn[data-mode="TOPIC_MIXED"]').click();
  const questions = await page.evaluate(() => {
    const generated = [];
    for (let index = 0; index < 300; index += 1) {
      const question = generateQuestion();
      const text = question.questionText;
      let expected;
      let match;

      if ((match = text.match(/^([\d.]+) ([+\u2212]) ([\d.]+) = \?$/))) {
        expected = Number(match[1]) + (match[2] === '+' ? 1 : -1) * Number(match[3]);
      } else if ((match = text.match(/^(\d+)% of (\d+) = \?$/))) {
        expected = Number(match[1]) * Number(match[2]) / 100;
      } else if ((match = text.match(/^Write ([\d.]+) as a percentage\.$/))) {
        expected = Number(match[1]) * 100;
      } else if ((match = text.match(/^(\d+)% of ___ is (\d+)\.$/))) {
        expected = Number(match[2]) * 100 / Number(match[1]);
      } else if ((match = text.match(/^(\d+):(\d+) = (___|\d+):(___|\d+)$/))) {
        const [first, second, rightFirst, rightSecond] = match.slice(1).map(value =>
          value === '___' ? null : Number(value)
        );
        expected = rightFirst === null
          ? first * rightSecond / second
          : second * rightFirst / first;
      }

      generated.push({
        type: question.type,
        correct: question.correct,
        options: question.options,
        questionText: text,
        isCorrect: expected !== undefined && Math.abs(expected - question.correct) < 1e-9
      });
    }
    return generated;
  });

  for (const question of questions) {
    expect(question.type).toBe('mcq');
    expect(question.options).toHaveLength(4);
    expect(new Set(question.options).size).toBe(4);
    expect(question.options).toContain(question.correct);
    expect(topics.some(topic => topic.prompt.test(question.questionText))).toBe(true);
    expect(question.isCorrect).toBe(true);
  }

  expect(questions.some(question => topics[0].prompt.test(question.questionText))).toBe(true);
  expect(questions.some(question => topics[1].prompt.test(question.questionText))).toBe(true);
  expect(questions.some(question => topics[2].prompt.test(question.questionText))).toBe(true);
});

test('wrong answers in the combined topic mode show worked solutions', async ({ page }) => {
  await page.locator('.mode-btn[data-mode="TOPIC_MIXED"]').click();
  const explanations = await page.evaluate(() => {
    const samples = { decimal: null, percentage: null, ratio: null };
    const game = document.getElementById('game');
    const feedback = document.getElementById('feedback');
    game.classList.remove('hidden');
    feedback.classList.remove('hidden');

    for (let index = 0; index < 500 && Object.values(samples).some(sample => !sample); index += 1) {
      const question = generateQuestion();
      const text = question.questionText;
      const topic = /^[\d.]+ [+\u2212] [\d.]+ = \?$/.test(text)
        ? 'decimal'
        : /%|percentage/i.test(text)
          ? 'percentage'
          : /^\d+:\d+ = /.test(text)
            ? 'ratio'
            : null;

      if (!topic || samples[topic]) continue;

      feedback.querySelectorAll('.next-btn').forEach(button => button.remove());
      const player = {
        name: 'Test',
        questionsDone: 0,
        totalTime: 0,
        score: 0,
        correctStreak: 0,
        points: 0
      };
      handleAnswer(player, question.options.find(option => option !== question.correct), question.correct, 1, question);
      const solution = feedback.querySelector('.solution-box');
      const next = feedback.querySelector('.next-btn');
      const solutionRect = solution.getBoundingClientRect();
      const feedbackRect = feedback.getBoundingClientRect();
      const nextRect = next.getBoundingClientRect();
      samples[topic] = {
        html: feedback.innerHTML,
        solutionFitsFeedback: solutionRect.width > 0
          && solutionRect.left >= feedbackRect.left - 1
          && solutionRect.right <= feedbackRect.right + 1,
        nextFollowsSolution: nextRect.top >= solutionRect.bottom
      };
    }

    return samples;
  });

  expect(explanations.decimal.html).toContain('decimal points');
  expect(explanations.decimal.html).toContain('hundredths');
  expect(explanations.decimal.html).toContain('class="step-num"');
  expect(explanations.percentage.html).toContain('100');
  expect(explanations.percentage.html).toContain('class="step-num"');
  expect(explanations.ratio.html).toContain('same scale factor');
  expect(explanations.ratio.html).toContain('ratio stays equivalent');
  expect(explanations.ratio.html).toContain('class="step-num"');
  for (const explanation of Object.values(explanations)) {
    expect(explanation.solutionFitsFeedback).toBe(true);
    expect(explanation.nextFollowsSolution).toBe(true);
  }
});

test('decimal-to-percentage solution shows two rightward decimal moves', async ({ page }) => {
  await page.locator('.mode-btn[data-mode="TOPIC_MIXED"]').click();
  const visual = await page.evaluate(() => {
    const originalRandom = Math.random;
    let randomCalls = 0;
    Math.random = () => {
      randomCalls += 1;
      return randomCalls === 1 ? 0.5 : randomCalls === 2 ? 0.8 : 0.5;
    };
    const question = generatePercentQuestion();
    Math.random = originalRandom;

    document.getElementById('game').classList.remove('hidden');
    const feedback = document.getElementById('feedback');
    feedback.classList.remove('hidden');
    handleAnswer({
      name: 'Test',
      questionsDone: 0,
      totalTime: 0,
      score: 0,
      correctStreak: 0,
      points: 0
    }, question.correct + 1, question.correct, 1, question);

    const visualEl = feedback.querySelector('.decimal-shift-visual');
    return {
      accessibleLabel: visualEl.getAttribute('aria-label'),
      values: [...visualEl.querySelectorAll('.decimal-shift-value')].map(el => el.textContent),
      arrowCount: visualEl.querySelectorAll('.decimal-shift-arrow > span').length,
      moveLabels: [...visualEl.querySelectorAll('.decimal-shift-arrow small')].map(el => el.textContent),
      cardWidth: visualEl.getBoundingClientRect().width,
      contentWidth: visualEl.parentElement.getBoundingClientRect().width,
      explanation: feedback.querySelector('.solution-box').textContent
    };
  });

  expect(visual.accessibleLabel).toContain('0.8 becomes 8.0, then 80.0');
  expect(visual.values).toEqual(['0.8', '8.0', '80.0']);
  expect(visual.arrowCount).toBe(2);
  expect(visual.moveLabels).toEqual(['1 place right', '1 place right']);
  expect(visual.cardWidth).toBeLessThanOrEqual(visual.contentWidth);
  expect(visual.explanation).toContain('80%');
});

test('finding the whole explains why division reverses the percentage multiplication', async ({ page }) => {
  await page.locator('.mode-btn[data-mode="TOPIC_MIXED"]').click();
  const solution = await page.evaluate(() => {
    const originalRandom = Math.random;
    const values = [0.99, 0.4, 0];
    Math.random = () => values.shift() ?? 0;
    const question = generatePercentQuestion();
    Math.random = originalRandom;

    const feedback = document.getElementById('feedback');
    document.getElementById('game').classList.remove('hidden');
    feedback.classList.remove('hidden');
    handleAnswer({
      name: 'Test',
      questionsDone: 0,
      totalTime: 0,
      score: 0,
      correctStreak: 0,
      points: 0
    }, question.correct + 1, question.correct, 1, question);
    return feedback.querySelector('.solution-box').textContent;
  });

  expect(solution).toContain('Here, “of” means multiply');
  expect(solution).toContain('We want x on its own');
  expect(solution).toContain('undo “multiply by 0.25” by dividing');
  expect(solution).toContain('just as the question says');
});

test('combined topic mode gives each player five shuffled topic questions per round for three rounds', async ({ page }) => {
  test.setTimeout(90000);
  await page.locator('.mode-btn[data-mode="TOPIC_MIXED"]').click();
  await page.locator('#startBtn').click();

  const roundLabel = page.locator('#gameTitle');
  await expect(roundLabel).toHaveText('Round 1/3: Question 1/5');

  async function answerQuestion() {
    const enabledChoice = page.locator('#choices button:not(:disabled)').first();
    await expect(enabledChoice).toBeVisible();
    await enabledChoice.click();

    for (let attempt = 0; attempt < 300; attempt += 1) {
      if (await page.locator('#finishSummary:not(.hidden)').count()) return;
      const manualNext = page.locator('#feedback .next-btn');
      if (await manualNext.count()) {
        await manualNext.click();
        continue;
      }
      if (await page.locator('#choices button:not(:disabled)').count()) return;
      await page.waitForTimeout(100);
    }
    throw new Error('The next topic question or round summary did not appear.');
  }

  async function finishPlayerTurnAndStartNext() {
    const proceed = page.locator('#proceedBtn:not(.hidden)');
    await expect(page.locator('#finishSummary:not(.hidden)')).toBeVisible();
    await proceed.click();
    await expect(page.locator('#currentTurnDisplay:not(.hidden)')).toContainText('Turn');
    await proceed.click();
    await expect(page.locator('#choices button:not(:disabled)').first()).toBeVisible();
  }

  for (let playerIndex = 0; playerIndex < 4; playerIndex += 1) {
    const playerRoundTopics = [];
    for (let questionIndex = 0; questionIndex < 5; questionIndex += 1) {
      await expect(roundLabel).toHaveText(`Round 1/3: Question ${questionIndex + 1}/5`);
      playerRoundTopics.push(await page.locator('#questionText').innerText());
      await answerQuestion();
    }

    expect(playerRoundTopics.some(prompt => /\d+\.\d+ [+\u2212] \d+\.\d+ = \?/.test(prompt))).toBe(true);
    expect(playerRoundTopics.some(prompt => /%|percentage/i.test(prompt))).toBe(true);
    expect(playerRoundTopics.some(prompt => /\d+:\d+ = /.test(prompt))).toBe(true);
    await expect(page.locator('#finishSummary')).toContainText('completed Round 1 of 3');
    if (playerIndex < 3) {
      await finishPlayerTurnAndStartNext();
    } else {
      await page.locator('#proceedBtn:not(.hidden)').click();
      await expect(page.locator('#currentTurnDisplay:not(.hidden)')).toContainText('Round 2');
      await page.locator('#proceedBtn:not(.hidden)').click();
      await expect(roundLabel).toHaveText('Round 2/3: Question 1/5');
    }
  }
});

test('Algebra and integers mode mixes valid MCQs from both topic families', async ({ page }) => {
  await page.locator('.mode-btn[data-mode="ALGEBRA_MIXED"]').click();
  await expect(page.locator('.mode-btn[data-mode="ALGEBRA_MIXED"]'))
    .toHaveText('🔤 Algebra Basics · ➕➖ Integers & Order of Operations');

  const questions = await page.evaluate(() => {
    const generated = [];
    for (let index = 0; index < 300; index += 1) {
      const question = generateQuestion();
      const text = question.questionText;
      let family;
      let category;
      let expected;
      let match;
      const value = number => Number(number.replace('−', '-'));

      if ((match = text.match(/^Solve: x \+ (\d+) = (\d+)$/))) {
        family = 'algebra';
        category = 'algebra-addition';
        expected = Number(match[2]) - Number(match[1]);
      } else if ((match = text.match(/^Solve: x − (\d+) = (\d+)$/))) {
        family = 'algebra';
        category = 'algebra-subtraction';
        expected = Number(match[2]) + Number(match[1]);
      } else if ((match = text.match(/^Solve: (\d+)x = (\d+)$/))) {
        family = 'algebra';
        category = 'algebra-multiplication';
        expected = Number(match[2]) / Number(match[1]);
      } else if ((match = text.match(/^If x = (\d+), find (\d+)x \+ (\d+)\.$/))) {
        family = 'algebra';
        category = 'algebra-substitution';
        expected = Number(match[1]) * Number(match[2]) + Number(match[3]);
      } else if ((match = text.match(/^Calculate: (−?\d+) \+ \((−?\d+)\)$/))) {
        family = 'integers';
        category = 'integer-addition';
        expected = value(match[1]) + value(match[2]);
      } else if ((match = text.match(/^Calculate: (−?\d+) − \((−?\d+)\)$/))) {
        family = 'integers';
        category = 'integer-subtraction';
        expected = value(match[1]) - value(match[2]);
      } else if ((match = text.match(/^Calculate: (−?\d+) \+ (\d+) × (\d+)$/))) {
        family = 'integers';
        category = 'order-multiplication-first';
        expected = value(match[1]) + Number(match[2]) * Number(match[3]);
      } else if ((match = text.match(/^Calculate: \((−?\d+) \+ \((−?\d+)\)\) × (\d+)$/))) {
        family = 'integers';
        category = 'order-brackets-first';
        expected = (value(match[1]) + value(match[2])) * Number(match[3]);
      }

      generated.push({
        family,
        category,
        correct: question.correct,
        options: question.options,
        questionText: text,
        isCorrect: expected !== undefined && expected === question.correct
      });
    }
    return generated;
  });

  for (const question of questions) {
    expect(question.family, question.questionText).toMatch(/^(algebra|integers)$/);
    expect(question.isCorrect).toBe(true);
    expect(question.options).toHaveLength(4);
    expect(new Set(question.options).size).toBe(4);
    expect(question.options).toContain(question.correct);
  }

  expect([...new Set(questions.map(question => question.category))].sort()).toEqual([
    'algebra-addition',
    'algebra-multiplication',
    'algebra-substitution',
    'algebra-subtraction',
    'integer-addition',
    'integer-subtraction',
    'order-brackets-first',
    'order-multiplication-first'
  ]);

  for (let index = 0; index < questions.length; index += 5) {
    const round = questions.slice(index, index + 5);
    expect(round.some(question => question.family === 'algebra')).toBe(true);
    expect(round.some(question => question.family === 'integers')).toBe(true);
  }
});

test('Algebra and integers mode shows conversational worked solutions for wrong answers', async ({ page }) => {
  await page.locator('.mode-btn[data-mode="ALGEBRA_MIXED"]').click();
  const explanations = await page.evaluate(() => {
    const samples = {};
    const feedback = document.getElementById('feedback');
    document.getElementById('game').classList.remove('hidden');
    feedback.classList.remove('hidden');

    const originalRandom = Math.random;
    let questions;
    try {
      Math.random = () => 0;
      questions = [
        ['algebra', generateAlgebraQuestion()],
        ['integers', generateIntegerOrderQuestion()]
      ];
    } finally {
      Math.random = originalRandom;
    }

    for (const [family, question] of questions) {
      feedback.querySelectorAll('.next-btn').forEach(button => button.remove());
      handleAnswer({
        name: 'Test',
        questionsDone: 0,
        totalTime: 0,
        score: 0,
        correctStreak: 0,
        points: 0
      }, question.options.find(option => option !== question.correct), question.correct, 1, question);
      samples[family] = feedback.querySelector('.solution-box').innerHTML;
    }
    return samples;
  });

  expect(explanations.algebra).toContain('We need x on its own');
  expect(explanations.algebra).toContain('<span class="step-num">1</span>');
  expect(explanations.integers).toContain('same sign');
  expect(explanations.integers).toContain('<span class="step-num">1</span>');
});

test('Algebra and integers mode keeps the three-round, five-question player rotation', async ({ page }) => {
  test.setTimeout(45000);
  await page.locator('.mode-btn[data-mode="ALGEBRA_MIXED"]').click();
  await page.locator('#startBtn').click();

  const roundLabel = page.locator('#gameTitle');
  await expect(roundLabel).toHaveText('Round 1/3: Question 1/5');

  async function answerQuestion() {
    await page.locator('#choices button:not(:disabled)').first().click();
    for (let attempt = 0; attempt < 300; attempt += 1) {
      if (await page.locator('#finishSummary:not(.hidden)').count()) return;
      const next = page.locator('#feedback .next-btn');
      if (await next.count()) {
        await next.click();
        continue;
      }
      if (await page.locator('#choices button:not(:disabled)').count()) return;
      await page.waitForTimeout(100);
    }
    throw new Error('The next algebra/integer question or round summary did not appear.');
  }

  for (let questionIndex = 0; questionIndex < 5; questionIndex += 1) {
    await expect(roundLabel).toHaveText(`Round 1/3: Question ${questionIndex + 1}/5`);
    await answerQuestion();
  }

  await expect(page.locator('#finishSummary')).toContainText('completed Round 1 of 3');
  await page.locator('#proceedBtn:not(.hidden)').click();
  await expect(page.locator('#currentTurnDisplay:not(.hidden)')).toContainText('Turn');
  await page.locator('#proceedBtn:not(.hidden)').click();
  await expect(roundLabel).toHaveText('Round 1/3: Question 1/5');
});

test('Mixed mode includes decimals, percentages, and ratio/proportion MCQs', async ({ page }) => {
  await page.locator('.mode-btn[data-mode="MIXED"]').click();
  const prompts = await page.evaluate(() => {
    const generated = [];
    for (let index = 0; index < 300; index += 1) {
      const question = generateQuestion();
      generated.push(question.questionText || '');
    }
    return generated;
  });

  expect(prompts.some(prompt => /\d+\.\d+ [+\u2212] \d+\.\d+ = \?/.test(prompt))).toBe(true);
  expect(prompts.some(prompt => /%|percentage/i.test(prompt))).toBe(true);
  expect(prompts.some(prompt => /\d+:\d+ = /.test(prompt))).toBe(true);
});
