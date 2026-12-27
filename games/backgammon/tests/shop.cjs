const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await browser.newPage({ viewport: { width: 375, height: 760 }, hasTouch: true });
  const errors = [];
  p.on('pageerror', (e) => {
    console.error(e.stack);
    errors.push(e.message);
  });
  p.setDefaultTimeout(6000);
  const tap = (selector) =>
    p
      .locator(selector + ':visible')
      .first()
      .click();
  const a = (id) => tap('[data-a="' + id + '"]');
  const act = (id) => tap('[data-act="' + id + '"]');
  const sku = (id) => tap('[data-id="' + id + '"]');
  const balance = () => p.evaluate(() => wallet().balance);
  const shot = async (name) => {
    if (process.env.CAPTURE) {
      await p.waitForTimeout(400);
      await p.screenshot({ path: '/tmp/store-' + name + '.png' });
    }
  };
  try {
    await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8073/');
    await p.waitForSelector('.profilebtn');
    await shot('home');
    assert.equal(await balance(), 50);
    await a('shop');
    await shot('boards');
    await sku('Checkers');
    await shot('checkers');
    await sku('Boards');
    await sku('lagoon');
    assert.ok(await p.isDisabled('[data-act=purchase]'));
    await act('close');
    await sku('Dice');
    await shot('dice');
    await sku('reef');
    await act('purchase');
    assert.equal(await balance(), 0);
    await sku('reef');
    await act('purchase');
    assert.equal(await balance(), 0);
    await sku('reef');
    await act('purchase');
    assert.equal(await balance(), 0);
    await p.reload();
    await p.waitForSelector('.profilebtn');
    assert.equal(await p.evaluate(() => S.dieStyle), 'reef');
    await a('profile');
    await a('picture');
    await act('tab-Hair');
    await act('hair-2');
    await act('cut-2');
    await act('glasses');
    await shot('portrait');
    await act('save');
    assert.ok(await p.evaluate(() => locker.face.glasses));
    await a('picture');
    await p.setInputFiles('#picFile', __dirname + '/../icon-180.png');
    await p.waitForSelector('#portraitPreview img');
    await act('save');
    await p.waitForSelector('.identity img');
    await a('newPlayer');
    await p.fill('#newName', 'Second');
    await act('create');
    await p.waitForFunction('S.names[0]==="Second"');
    assert.equal(await balance(), 50);
    assert.ok(await p.evaluate(() => !locker.photo && !locker.owned.length));
    await a('profile');
    await sku('main');
    await p.waitForSelector('.profilebtn img');
    assert.equal(await balance(), 0);
    console.log('photo, avatar, isolated accounts, insufficient funds and equip toggle passed');
    await p.evaluate(() => {
      const old = JSON.parse(JSON.stringify(backup()));
      delete old.locker;
      old.settings.dieStyle = 'default';
      restoreBackup(old);
      for (let i = 0; i < 20; i++)
        DB.list.push({
          id: 'game' + i,
          t: Date.now(),
          names: ['You', 'Poppy'],
          len: 1,
          score: [1, 0],
          win: 0,
          mode: 'cpu',
          opp: 0,
        });
      DB.list.push({ ...DB.list[0], mode: 'local', id: 'local' });
      DB.list.push({ ...DB.list[0], win: 1, id: 'loss', score: [0, 1] });
      saveDB();
      home();
    });
    const earned = await balance();
    assert.equal(earned, 50 + 20 * 25 + 3 * 25);
    assert.equal(await balance(), earned);
    await a('shop');
    for (const [cat, id, cost] of [
      ['Boards', 'lagoon', 100],
      ['Checkers', 'porcelain', 75],
      ['Frames', 'sun', 50],
    ]) {
      await sku(cat);
      await sku(id);
      await shot(id);
      const before = await balance();
      await act('purchase');
      assert.equal(await balance(), before - cost);
    }
    await sku('Owned');
    assert.equal(await p.locator('.item').count(), 3);
    await p.evaluate(() => {
      const data = JSON.parse(JSON.stringify(backup()));
      const invalid = structuredClone(data);
      invalid.locker.owned.push('sun');
      let rejected = false;
      try {
        restoreBackup(invalid);
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error('accepted duplicate');
      restoreBackup(data);
    });
    await p.reload();
    await p.waitForSelector('.rim-sun');
    assert.equal(await balance(), earned - 225);
    assert.deepEqual(await p.evaluate(() => [S.theme, S.pieces]), ['lagoon', 'porcelain']);
    await a('settings');
    assert.equal(await p.locator('.th').count(), 13);
    assert.equal(await p.locator('[data-seg=dieStyle][data-v*=porcelain]').count(), 0);
    const start = await balance();
    await p.evaluate(() => {
      S.sound = false;
      S.speed = 6;
      S.finishHome = true;
      M = {
        mode: 'cpu',
        opp: 1,
        id: 'coinwin',
        t: Date.now(),
        len: 1,
        score: [0, 0],
        names: ['You', 'Marcel'],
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
    await p.waitForSelector('.prize');
    assert.match(await p.innerText('.prize'), /Beat Marcel/);
    assert.equal(await balance(), start + 50);
    await act('home');
    await p.reload();
    await p.waitForSelector('.profilebtn');
    assert.equal(await balance(), start + 50);
    assert.deepEqual(errors, []);
    console.log(
      'past wins, once-only achievements, four shop categories, backup, reload and ownership checks passed',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
