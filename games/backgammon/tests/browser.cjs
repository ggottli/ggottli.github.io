const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const url = process.env.GAME_URL || 'http://127.0.0.1:8073/';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const errors = [];
    const open = async (link = url, width = 375, height = 760) => {
      const p = await b.newPage({ viewport: { width, height } });
      p.setDefaultTimeout(6000);
      p.on('pageerror', (e) => {
        console.error(e.stack);
        errors.push(e.message);
      });
      await p.goto(link);
      await p.waitForFunction('typeof U!=="undefined" && document.querySelector(".screen.on")!==null');
      await p.evaluate(() => {
        S.speed = 6;
        S.sound = false;
        S.depth = 0;
      });
      return p;
    };
    const p = await open();
    const click = (a, page = p) =>
      page
        .locator('.screen.on [data-a="' + a + '"]')
        .first()
        .click();
    const act = (a, page = p) =>
      page
        .locator('[data-act="' + a + '"]:visible')
        .last()
        .click();
    const step = async (page = p) => {
      await page.focus('#board');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page.waitForFunction('U && !U.busy');
    };
    const finish = async (page = p) => {
      for (let i = 0; i < 4 && (await page.evaluate(() => !!U.legal.length)); i++) await step(page);
      await act('done', page);
    };
    console.log('home', await p.locator('body').innerText());
    await click('learn');
    await click('lesson');
    for (let i = 0; i < 4; i++) {
      await finish();
      await act('next');
    }
    console.log('lessons');
    await click('pback');
    await click('postal');
    await click('deal');
    await step();
    await act('hint');
    await p.waitForSelector('[data-act=hplay0]');
    assert.equal(await p.evaluate(() => U.stack.length), 1);
    await act('hplay0');
    await p.waitForFunction('U && !U.busy && !U.legal.length');
    await act('done');
    const link = await p.inputValue('#turnLink');
    const q = await open(link, 1280, 800);
    assert.deepEqual(await p.evaluate(() => L.pos.slice().reverse()), await q.evaluate(() => L.pos));
    await finish(q);
    const reply = await q.inputValue('#turnLink');
    await p.goto(reply);
    await p.waitForFunction('document.querySelector("#mid").textContent.includes("Turn 3")');
    assert.deepEqual(await q.evaluate(() => L.pos.slice().reverse()), await p.evaluate(() => L.pos));
    console.log('two browsers and hint');
    const endLink = await q.evaluate(() => {
      const pos = [
        Object.assign(Array(26).fill(0), { 0: 14, 2: 1 }),
        Object.assign(Array(26).fill(0), { 6: 15 }),
      ];
      return location.href.split('#')[0] + '#turn=90-' + enc(0, pos) + '-32';
    });
    await q.goto(endLink);
    await q.waitForFunction('U && L.pos[0][0]===14');
    await finish(q);
    await q.waitForSelector('#turnLink');
    assert.match(await q.innerText('#sheet'), /You won/);
    const w = await open(await q.inputValue('#turnLink'));
    assert.match(await w.innerText('#say'), /friend won/);
    await w.close();
    await click('leave');
    await click('settings');
    await p.locator('[data-seg=theme]').last().click();
    await p.locator('[data-seg=pieces]').nth(1).click();
    await p.locator('[data-seg=dieStyle]').last().click();
    await click('pback');
    await click('career');
    await p.locator('[data-a=challenge][data-i="0"]').click();
    await p.waitForFunction('M && M.career==="ladder" && L.phase!=="open"');
    await p.evaluate(() => {
      saveLive();
      home();
      const d = JSON.parse(JSON.stringify(backup()));
      restoreBackup(d);
    });
    await click('resume');
    await p.waitForFunction('M && M.career==="ladder"');
    console.log('career resume');
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForSelector('[data-a=resume]');
    assert.equal(await p.evaluate(() => S.pieces), 'ocean');
    const r = await open(url, 1100, 780);
    await r.evaluate(() => {
      S.tutor = false;
      S.autoForced = false;
      S.autoRoll = true;
      newMatch({ mode: 'local', len: 1, cubeOn: false });
    });
    await r.waitForFunction('U && U.legal.length');
    await step(r);
    const partial = await r.evaluate(() => ({ pos: L.pos, rest: U.rest }));
    await r.evaluate(() => {
      home();
      const data = JSON.stringify(backup());
      const invalid = JSON.parse(data);
      invalid.live.L.partial[0][0] = 0;
      try {
        restoreBackup(invalid);
        throw Error('accepted invalid');
      } catch (e) {
        if (e.message !== 'invalid') throw e;
      }
      if (data !== JSON.stringify(backup())) throw Error('invalid restore mutated save');
      store.del('live');
      restoreBackup(JSON.parse(data));
      resume();
    });
    await r.waitForFunction('U && U.stack.length===1');
    assert.deepEqual(await r.evaluate(() => ({ pos: L.pos, rest: U.rest })), partial);
    await act('undo', r);
    assert.equal(await r.evaluate(() => U.stack.length), 0);
    console.log('partial turn, undo and invalid imports');
    await r.evaluate(() => {
      home();
      store.del('live');
      for (const [i, career] of [
        [0, 'ladder'],
        [1, 'ladder'],
        [0, 'cup'],
        [1, 'cup'],
        [2, 'cup'],
      ]) {
        const id = 'demo' + DB.list.length;
        const m = {
          id,
          t: Date.now(),
          names: ['You', OPP[i].name],
          mode: 'cpu',
          opp: i,
          career,
          len: 1,
          score: [1, 0],
          win: 0,
          done: true,
          craw: 0,
          cubeOn: false,
          games: [],
        };
        const g = { start: [0, 0], craw: 0, ev: [], res: { pts: 3, w: 0, kind: 'backgammon' } };
        m.games.push(g);
        const x = ctxOf(0, m, g.start, 0, { v: 1, o: null });
        const brain = createBrain(E);
        for (const d of [
          [3, 1],
          [6, 5],
        ]) {
          const b = enc(0, unp(E.start(), 0));
          const mv = E.rank(E.start(), ...d, x, 0).at(-1).mv;
          g.ev.push({ p: 0, k: 'm', v: 1, o: null, d, b, mv, A: brain.an({ b, d, x, mv, depth: 0 }) });
        }
        M = m;
        archive();
      }
      M = null;
      restoreBackup(JSON.parse(JSON.stringify(backup())));
      career();
    });
    assert.equal(await r.evaluate(() => careerState().titles), 1);
    assert.equal(await r.evaluate(() => careerState().unlocked), 2);
    assert.ok(
      await r.evaluate(
        () =>
          careerState().rating > 1000 &&
          milestones().some(([label, earned]) => label === 'Win a backgammon' && earned),
      ),
    );
    await r.locator('[data-a=challenge][data-i="-1"]').click();
    await r.waitForFunction('M && M.career==="cup" && M.opp===0');
    await r.evaluate(() => {
      home();
      store.del('live');
      career();
    });
    await click('pback', r);
    await click('stats', r);
    await r.locator('.heat button:enabled').first().click();
    await r.waitForFunction('U && drill.kind==="heat"');
    await r.evaluate(() => {
      token++;
      U = null;
      M = null;
      stats();
    });
    await click('open', r);
    await r.waitForSelector('[data-graph]');
    await click('swing', r);
    await r.waitForFunction('mode==="review"');
    await r.evaluate(() => {
      home();
      practice();
    });
    await r.locator('[data-k=focus]').click();
    await r.waitForFunction('U && U.legal.length');
    await finish(r);
    await r.waitForSelector('[data-act=dnext]');
    console.log('career, achievements, graph, targeted practice');
    const t = await open();
    await t.evaluate(() => {
      Object.assign(S, { autoRoll: true, autoForced: true, tutor: false, autoBear: true, confirm: false });
      newMatch({ mode: 'cpu', opp: 0, len: 1, cubeOn: false });
    });
    await t.waitForFunction(
      `(()=>{
   if(M.done)return true;
   if(U && !U.busy && U.legal.length)doSteps([U.legal[0]]);
   return false;
 })()`,
      null,
      { timeout: 100000, polling: 20 },
    );
    await t.waitForFunction('!pend.get(M.id)');
    await t.evaluate(() => validateBackup(JSON.parse(JSON.stringify(backup()))));
    console.log('completed CPU game', await t.evaluate(() => game().ev.length), 'decisions');
    assert.deepEqual(errors, []);
    console.log('offline passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
