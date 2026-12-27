const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await browser.newPage({ viewport: { width: 375, height: 780 }, hasTouch: true });
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  p.setDefaultTimeout(12000);
  const click = (sel) =>
    p
      .locator(sel + ':visible')
      .first()
      .click();
  const tap = (a) => click('[data-a="' + a + '"]');
  const act = (a) => click('[data-act="' + a + '"]');
  const snap = async (label) => {
    if (process.env.CAPTURE) await p.screenshot({ path: '/tmp/club-' + label + '.png' });
  };
  try {
    await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8073/');
    await p.waitForSelector('.profilebtn');
    await snap('home');
    await tap('profile');
    await p.fill('#nickname', 'River');
    assert.equal(await p.locator('[data-seg=avatar]').count(), 0);
    await tap('saveProfile');
    await tap('picture');
    await act('eyes-2');
    await act('save');
    await snap('profile');
    await tap('newPlayer');
    await p.fill('#newName', 'Guest two');
    await act('create');
    await p.waitForFunction('S.names[0]==="Guest two"');
    assert.equal(await p.evaluate(() => DB.list.length), 0);
    await tap('profile');
    await click('[data-id=main]');
    await p.waitForFunction('S.names[0]==="River"');
    assert.equal(await p.evaluate(() => locker.face.eyes), 2);
    console.log('isolated profiles and avatars');
    await tap('career');
    await snap('career');
    await tap('tour');
    await p.waitForFunction('M?.career==="tour" && board.theme.name==="Walnut"');
    await p.evaluate(() => {
      home();
      store.del('live');
      Object.assign(S, { speed: 6, sound: false, tutor: false, autoForced: false });
    });
    await tap('settings');
    await click('[data-seg=appearance][data-v*=dark]');
    await snap('settings');
    assert.equal(await p.evaluate(() => document.documentElement.style.colorScheme), 'dark');
    await tap('pback');
    await p.evaluate(() => {
      const orig = DB.list;
      DB.list = Array.from({ length: 20 }, (_, i) => ({ career: 'league', win: 0, opp: i % 5 }));
      if (season().crowns !== 1) throw Error('promotion');
      DB.list.push(...Array.from({ length: 5 }, () => ({ career: 'league', win: 1, opp: 2 })));
      if (season().tier !== 2) throw Error('relegation');
      DB.list.push(...cities.map((_, opp) => ({ career: 'tour', win: 0, opp })));
      if (season().city !== 6 || !rewards()[0][3]) throw Error('tour');
      DB.list = orig;
      for (let i = 0; i < problems.length; i++) {
        const q = positionCard(i);
        if (!validPosition(dec(q.b, 0))) throw Error('invalid board ' + i);
        const g = E.makeGen();
        g.gen(p52(0, dec(q.b, 0)), ...q.d);
        if (!Array.from({ length: g.n }, (_, j) => g.moves(j)).some((mv) => achieved(q, mv)))
          throw Error('impossible challenge ' + i);
      }
    });
    console.log('league, tour, dark mode and all challenge goals');
    await tap('practice');
    await snap('practice');
    await click('[data-k=mission]');
    await act('play');
    await p.evaluate(async () => {
      const q = drill.cur,
        g = E.makeGen();
      g.gen(p52(0, L.pos), ...q.d);
      const mv = Array.from({ length: g.n }, (_, j) => g.moves(j)).find((m) => achieved(q, m));
      for (const [from, to] of mv) await doSteps([U.legal.find((s) => s.from === from && s.to === to)]);
      commitPlay();
    });
    await act('finished');
    assert.ok(await p.evaluate(() => training().won));
    await click('[data-k=routine]');
    for (let i = 0; i < 5; i++) {
      await p.waitForFunction('U && U.legal.length>0');
      await p.evaluate(async () => {
        while (U.legal.length) await doSteps([U.legal[0]]);
        commitPlay();
      });
      await act(i === 4 ? 'finished' : 'dnext');
    }
    assert.equal(await p.evaluate(() => training().sets), 1);
    await p.evaluate(() => restoreBackup(JSON.parse(JSON.stringify(backup()))));
    await tap('pback');
    await tap('profile');
    await click('[data-key=ruby]');
    assert.equal(await p.evaluate(() => S.pieces), 'ruby');
    await tap('pback');
    await tap('learn');
    await tap('openings');
    await act('reply');
    await p.waitForSelector('#reply h3');
    await act('roll20');
    await p.waitForSelector('#reply h3');
    await snap('reply');
    await act('back');
    console.log('daily mission, five drills, rewards, opening explorer');
    await p.evaluate(() => {
      home();
      M = {
        mode: 'cpu',
        opp: 1,
        id: 'demo',
        t: Date.now(),
        len: 1,
        score: [0, 0],
        names: ['River', 'Marcel'],
        games: [],
        cubeOn: false,
        craw: 0,
      };
      newGame();
      const b = enc(0, L.pos);
      const mv = [
        [8, 5, 0],
        [6, 5, 0],
      ];
      game().ev.push({ k: 'm', p: 1, v: 1, o: null, d: [3, 1], b, mv });
      L.pos = dec(afterOf(b, { mv }), 1);
      L.dice = [3, 2];
      L.phase = 'move';
      openGame();
      loop();
    });
    await p.waitForFunction('U && U.legal.length');
    await p.evaluate(async () => {
      await doSteps([U.legal[0]]);
      select(U.legal[0].from);
      playControls();
    });
    const state = () => p.evaluate(() => JSON.stringify([L.pos, U.rest, U.stack]));
    const saved = await state();
    await snap('game');
    await tap('tools');
    await act('ask');
    await snap('ask');
    await act('try');
    await p.waitForTimeout(350);
    const coords = await p.evaluate(() => {
      const el = $('#study'),
        c = el.studyBoard,
        r = el.getBoundingClientRect();
      const s = E.legalSteps(p52(U.p, U.base), U.d)[0];
      return [c.xy(U.p, s.from), c.landing(U.p, s.to)].map(([x, y]) => [
        r.left + (x * r.width) / c.w,
        r.top + (y * r.height) / c.h,
      ]);
    });
    await p.touchscreen.tap(...coords[0]);
    await p.touchscreen.tap(...coords[1]);
    await act('move0');
    await p.waitForSelector('#verdict h2');
    await snap('try');
    await act('reset');
    await act('exit');
    assert.equal(await state(), saved);
    await tap('tools');
    await act('last');
    await p.waitForTimeout(2300);
    await act('exit');
    assert.equal(await state(), saved);
    await tap('gmenu');
    await act('focus');
    await p.waitForSelector('#game.immersive');
    await tap('gmenu');
    await act('focus');
    await p.evaluate(async () => {
      await board.rollDice([4, 4, 4, 4], 0);
      if (board.dice.some((d) => d.v !== 4 || d.lift)) throw Error('dice');
    });
    console.log('coach, variations, replay, fullscreen and dice');
    await p.evaluate(() => {
      home();
      Object.assign(S, { autoForced: false, finishHome: true });
      M = {
        mode: 'cpu',
        opp: 0,
        id: 'test',
        t: Date.now(),
        len: 1,
        score: [0, 0],
        names: ['River', 'Poppy'],
        games: [],
        cubeOn: false,
        craw: 0,
      };
      newGame();
      L.pos = [
        { 0: 13, 3: 1, 2: 1 },
        { 0: 10, 6: 5 },
      ].map((x) => Object.assign(Array(26).fill(0), x));
      L.phase = 'move';
      L.dice = [3, 2];
      openGame();
      loop();
    });
    await act('review');
    await p.waitForSelector('.report');
    await snap('report');
    assert.deepEqual(errors, []);
    console.log('automatic bear-off and match report');
  } catch (err) {
    console.error(
      await p
        .locator('body')
        .innerText()
        .then((s) => s.slice(0, 380)),
    );
    throw err;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
