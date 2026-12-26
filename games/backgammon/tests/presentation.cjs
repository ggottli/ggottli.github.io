const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 790 }, hasTouch: true, colorScheme: 'dark' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8073/');
    await p.waitForSelector('.profilebtn');
    assert.equal(await p.evaluate(() => document.documentElement.style.colorScheme), 'dark');
    await p.emulateMedia({ colorScheme: 'light' });
    await p.waitForFunction('document.documentElement.style.colorScheme==="light"');
    await p.locator('[data-a=settings]').click();
    await p.waitForTimeout(450);
    assert.equal(await p.locator('.th canvas').count(), 12);
    assert.ok(
      await p.evaluate(() =>
        $$('.th canvas').every((c) => c.getContext('2d').getImageData(10, 10, 1, 1).data[3] === 255),
      ),
    );
    await p.evaluate(() => {
      const strings = new Set();
      for (const [key] of paletteOptions) {
        S.pieces = key;
        applyTheme();
        strings.add(faces[0]);
      }
      if (strings.size !== paletteOptions.length) throw Error('checker material missing');
      const vib = [];
      Object.defineProperty(navigator, 'vibrate', { value: (t) => vib.push(t) });
      let starts = 0;
      const orig = AC.createBufferSource.bind(AC);
      AC.createBufferSource = () => {
        starts++;
        return orig();
      };
      Object.assign(S, { sound: true, haptic: true });
      snd.dice();
      board.onLand(false, false);
      board.onLand(true, false);
      board.onLand(false, true);
      if (vib.length !== 3 || starts < 8) throw Error('feedback missing');
      const before = starts;
      S.sound = false;
      S.haptic = false;
      board.onLand(true, false);
      if (vib.length !== 3 || starts !== before) throw Error('mute');
      for (let i = 0; i < 6; i++)
        if (!portrait(i, 2).includes('mood2') || voices[i].length !== 4) throw Error('avatar');
      S.theme = 'bosphorus';
      S.pieces = 'shell';
      S.speed = 1;
      home();
      playLetter(1, unp(E.start(), 0), [3, 1]);
    });
    await p.waitForTimeout(400);
    if (process.env.CAPTURE) await p.screenshot({ path: '/tmp/club-wood.png' });
    await p.evaluate(async () => {
      for (const vals of [
        [5, 2],
        [3, 3, 3, 3],
      ]) {
        const frames = [];
        const roll = board.rollDice(vals, 0);
        let running = true;
        roll.then(() => (running = false));
        while (running) {
          await new Promise(requestAnimationFrame);
          frames.push(board.dice.map((d) => [d.x, d.y, d.lift]));
        }
        if (
          !frames.some((f) => f[0][2] > 0.2) ||
          board.dice.some((d, i) => d.lift || d.v !== vals[i] || d.x !== undefined)
        )
          throw Error('tumble');
        if (frames[0].length !== 2 || board.dice.length !== vals.length) throw Error('wrong dice count');
        if (vals.length === 4) {
          const firstFour = frames.findIndex((f) => f.length === 4);
          if (
            firstFour < 1 ||
            frames[firstFour - 1].some((d) => d[2]) ||
            !frames.slice(0, firstFour).some((f) => f[0][0] === undefined) ||
            !frames.some((f) => f.length === 4 && typeof f[0][0] === 'number')
          )
            throw Error('doubles must land as two, then split');
        }
      }
    });
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.evaluate(async () => {
      for (const [k, n] of [
        ['single', 18],
        ['gammon', 30],
        ['backgammon', 42],
      ]) {
        const anim = board.rain(0, k);
        if (board.fly.length !== n) throw Error('victory count');
        await anim;
        if (board.fly.length) throw Error('victory reset');
      }
    });
    assert.deepEqual(errors, []);
    console.log(
      'system appearance, all board and checker renders, audio nodes, haptic calls, avatars, both dice counts, three victory effects passed',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
