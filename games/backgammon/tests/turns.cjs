// Deterministic online turn sequencing, independent of either network transport.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const p = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(6000);
    await p.goto(process.env.GAME_URL);
    await p.evaluate(() => {
      S.speed = 2;
      S.confirm = false;
      window.submissions = [];
      window.presentTest = (rev, pos, dice, replay) =>
        onlineTurns.show({
          id: 'fixture',
          rev,
          pos,
          dice,
          replay,
          title: 'Friendly',
          mine: true,
          announce() {},
          submit: (moves) => submissions.push(moves),
        });
      presentTest(1, unp(E.start(), 0), [3, 3]);
    });
    await p.click('[data-act=roll]');
    await p.waitForFunction(() => !!U);
    assert.equal(await p.evaluate(() => board.dice.length), 4);
    await p.evaluate(async () => {
      while (U.legal.length) await doSteps([U.legal[0]]);
    });
    assert.equal(await p.evaluate(() => submissions.length), 0);
    await p.click('[data-act=done]');
    assert.equal(await p.evaluate(() => submissions[0].length), 4);
    await p.evaluate(() => {
      const pos = unp(E.start(), 0);
      pos[0][24]--;
      pos[0][25]++;
      pos[1][6] -= 4;
      pos[1][1] = 2;
      pos[1][2] = 2;
      presentTest(2, pos, [1, 2]);
    });
    await p.click('[data-act=roll]');
    await p.waitForFunction(() => !!U);
    assert(await p.evaluate(() => !U.legal.length && submissions.length === 1));
    await p.click('[data-act=done]');
    assert.deepEqual(await p.evaluate(() => submissions[1]), []);
    await p.evaluate(() => {
      const pos = unp(E.start(), 0);
      pos[0][24]--;
      pos[0][18] = 1;
      const moves = [
        [8, 7, 1],
        [7, 5, 2],
      ];
      let after = p52(1, pos);
      for (const [from, to] of moves) after = E.applyStep(after, from, to).pos;
      presentTest(3, unp(after, 1), [4, 6], { pos, dice: [1, 2], moves });
    });
    await p.waitForSelector('[data-act=roll]');
    assert(
      await p.evaluate(
        () => !U && board.last.length === 2 && board.pos[0][25] === 1 && board.dice.every((d) => d.used),
      ),
    );
    assert.deepEqual(errors, []);
    console.log('Double, explicit Done, blocked pass, hit replay and reduced motion passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
