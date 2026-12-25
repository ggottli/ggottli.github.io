const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 760 },
      hasTouch: true,
      isMobile: true,
    });
    page.setDefaultTimeout(6000);
    page.on('pageerror', (err) => console.error(err));
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8073/');
    await page.evaluate(() => {
      Object.assign(S, { tutor: false, sound: false, autoForced: false, confirm: true });
      M = { id: 'demo', mode: 'local', len: 1, score: [0, 0], names: ['You', 'Guest'], games: [] };
      newGame();
      L.phase = 'turn';
      openGame();
      loop();
    });
    await page.waitForSelector('[data-act=roll]');
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      window.framesLog = [];
      const sample = () => {
        const r = cv.getBoundingClientRect();
        framesLog.push([r.top, r.height, cv.getContext('2d').getImageData(10, 10, 1, 1).data[3]]);
        window.sampleID = requestAnimationFrame(sample);
      };
      sample();
    });
    await page.tap('[data-act=roll]');
    await page.waitForFunction('U && !U.busy');
    await page.waitForTimeout(200);
    const frames = await page.evaluate(() => {
      cancelAnimationFrame(sampleID);
      return framesLog;
    });
    console.log('roll frames', frames.length, 'unique board positions, heights and opacity', [
      ...new Set(frames.map(JSON.stringify)),
    ]);
    assert.equal(new Set(frames.map(JSON.stringify)).size, 1);
    assert.equal(frames[0][2], 255);
    const coords = (p, ring = false) =>
      page.evaluate(
        ([n, ring]) => {
          const r = cv.getBoundingClientRect();
          const [x, y] = ring ? board.landing(0, n) : board.xy(0, n);
          return [x + r.x, y + r.y];
        },
        [p, ring],
      );
    const tap = async (p, ring) => page.touchscreen.tap(...(await coords(p, ring)));
    const check = async (selected, count = 0) =>
      assert.deepEqual(await page.evaluate(() => [board.sel?.p ?? null, U.stack.length]), [selected, count]);
    for (const [width, height, layout, dir] of [
      [375, 760, 'wide', 1],
      [360, 670, 'tall', -1],
      [1250, 810, 'wide', 1],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        ([layout, dir]) => {
          Object.assign(S, { layout, dir, speed: 6, moveStyle: 'pick' });
          playLetter(1, unp(E.start(), 0), [2, 1]);
        },
        [layout, dir],
      );
      await page.waitForTimeout(180);
      await tap(8);
      await check(8);
      const [mx, my] = await page.evaluate(() => {
        const r = cv.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      });
      await page.touchscreen.tap(mx, my);
      await check(null);
      await tap(8);
      await check(8);
      await tap(8);
      await check(null);
      await tap(8);
      await tap(6);
      await check(6);
      await page.tap('[data-act=cancelPick]');
      await check(null);
      await tap(13);
      await tap(8);
      await check(8);
      await page.keyboard.press('Escape');
      await check(null);
      await tap(8);
      await page.tap('#say');
      await check(null);
      await tap(8);
      await tap(6, true);
      await page.waitForFunction('!U.busy && U.stack.length===1');
      assert.deepEqual(await page.evaluate(() => U.stack[0].m.slice(0, 2)), [8, 6]);
      await tap(13);
      await tap(13);
      await check(null, 1);
      await page.tap('[data-act=undo]');
      await check(null);
      await tap(8);
      const [x, y] = await coords(6);
      const [x2, y2] = await coords(5, true);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x2, y2, { steps: 6 });
      await page.mouse.up();
      await page.waitForFunction('!U.busy && U.stack.length===1');
      assert.deepEqual(await page.evaluate(() => U.stack[0].m.slice(0, 2)), [6, 5]);
      await page.tap('[data-act=undo]');
      await page.evaluate(() => {
        S.moveStyle = 'tap';
      });
      await tap(8);
      await page.waitForFunction('!U.busy && U.stack.length===1');
      assert.deepEqual(await page.evaluate(() => U.stack[0].m.slice(0, 2)), [8, 6]);
      console.log('select, switch, cancel, occupied destination, drag, quick tap passed', width, layout);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
