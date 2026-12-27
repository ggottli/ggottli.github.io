const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    for (const [width, height] of [
      [375, 760],
      [320, 670],
      [1200, 900],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        colorScheme: width === 1200 ? 'dark' : 'light',
        serviceWorkers: 'block',
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.setDefaultTimeout(6000);
      await p.goto(process.env.GAME_URL);
      const tap = (a) => p.click('[data-a=' + a + ']:visible');
      assert.equal(await p.locator('.accountBar').count(), 0);
      await tap('profile');
      if (process.env.CAPTURE && width === 375) await p.screenshot({ path: '/tmp/myprofile.png' });
      assert.equal(await p.locator('[data-seg=avatar]').count(), 0);
      await p.click('[data-net=account]');
      await p.waitForSelector('#netEmail');
      await p.click('.netClose');
      await tap('picture');
      await p.click('[data-act=tab-Style]');
      await p.click('[data-act=hat-1]');
      await p.click('[data-act=jewelry-2]');
      await p.click('[data-act=save]');
      assert(await p.evaluate(() => locker.face.hat === 1 && locker.face.jewelry === 2));
      await tap('pback');
      await tap('settings');
      await p.locator('[data-seg=pieces]').first().scrollIntoViewIfNeeded();
      await p.evaluate(() => document.querySelector('.setPicker').scrollIntoView({ block: 'start' }));
      if (process.env.CAPTURE && width === 375) await p.screenshot({ path: '/tmp/mypieces.png' });
      for (const key of ['pieces', 'dieStyle']) {
        const samples = p.locator('[data-seg=' + key + '] canvas');
        assert((await samples.count()) >= 3);
        assert(
          await samples.evaluateAll((list) =>
            list.every((c) => c.width === 780 && c.getContext('2d').getImageData(5, 5, 1, 1).data[3] > 0),
          ),
        );
        await samples.nth(1).click();
        assert.equal(await p.evaluate((k) => S[k], key), 'ocean');
      }
      assert(
        await p.evaluate(
          () => document.querySelector('#pin').scrollWidth <= document.querySelector('#pin').clientWidth,
        ),
      );
      assert.deepEqual(errors, []);
      console.log(width, 'profile, avatar and all samples passed');
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
