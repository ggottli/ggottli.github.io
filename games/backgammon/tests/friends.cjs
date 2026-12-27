const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const a = await browser.newPage({ viewport: { width: 375, height: 760 } }),
      b = await browser.newPage({ viewport: { width: 1100, height: 800 } });
    for (const p of [a, b]) {
      p.setDefaultTimeout(12000);
      p.on('pageerror', (err) => console.error(err.message));
      p.on('websocket', (ws) => ws.on('socketerror', (e) => console.log('Websocket failed', e)));
    }
    await a.goto(process.env.GAME_URL);
    await a.click('[data-a=profile]');
    await a.click('[data-net=account]');
    await a.waitForTimeout(360);
    await a.screenshot({ path: '/tmp/bga.png' });
    await a.click('.netClose');
    await a.click('[data-a=pback]');
    await a.click('[data-a=online]');
    await a.screenshot({ path: '/tmp/bgc.png' });
    await a.click('[data-net=friendly]');
    const link = await a.inputValue('#inviteURL');
    await b.goto(link);
    await Promise.all([a, b].map((p) => p.waitForSelector('#game.on')));
    const [p, q] = (await a.evaluate(() => wait?.kind === 'onlineRoll')) ? [a, b] : [b, a];
    for (const page of [p, q]) assert.equal(await page.evaluate(() => board.dice.length), 0);
    await p.click('[data-act=roll]');
    await p.waitForFunction(() => !!U);
    await q.waitForFunction(() => board.dice.length > 0);
    await q.evaluate(() => {
      window.stepsSeen = 0;
      const step = board.step;
      board.step = (...args) => {
        stepsSeen++;
        return step(...args);
      };
    });
    await p.evaluate(async () => {
      while (U.legal.length) await doSteps([U.legal[0]]);
    });
    await p.click('[data-act=done]');
    await q.waitForSelector('[data-act=roll]');
    assert(
      await q.evaluate(() => !U && stepsSeen === store.get('friend').game.moves.length && stepsSeen > 0),
    );
    await q.click('[data-act=roll]');
    await q.waitForFunction(() => !!U);
    assert.deepEqual(
      await p.evaluate(() => store.get('friend').game),
      await q.evaluate(() => store.get('friend').game),
    );
    if (q === a) {
      await q.reload();
      await q.click('[data-a=online]');
      await q.click('[data-net=resumeFriend]');
    } else await q.reload();
    await q.waitForFunction(() => !!U);
    console.log('Guest game connected, moved and resumed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
