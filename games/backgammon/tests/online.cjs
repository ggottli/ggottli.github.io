// Browser integration with isolated Supabase transport fixtures. Never touches production.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const { opening, advance } = await import('../supabase/functions/backgammon/turn.js');
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const saves = {},
      errors = [];
    let game, relation;
    const [a, b] = await Promise.all(
      ['alice', 'bob'].map(async (id) => {
        const page = await browser.newPage({
          serviceWorkers: 'block',
          viewport: { width: 390, height: 844 },
        });
        page.setDefaultTimeout(5500);
        await page.addInitScript(() => {
          const real = window.setInterval;
          window.setInterval = (fn, ms, ...args) => real(fn, ms === 12000 ? 850 : ms, ...args);
        });
        page.on('pageerror', (e) => {
          console.log(e.message);
          errors.push(e);
        });
        await page.route('**/cloud-config.js', (r) =>
          r.fulfill({
            contentType: 'application/javascript',
            body: "const bgCloudConfig={url:'https://club.invalid',key:'test'}",
          }),
        );
        await page.route('https://club.invalid/**', async (r) => {
          const req = r.request(),
            u = new URL(req.url()),
            p = u.pathname.split('/').pop(),
            body = req.postDataJSON();
          let json;
          if (p === 'broadcast') json = {};
          if (p === 'logout') json = {};
          if (p === 'token' || p === 'signup')
            json = {
              access_token: 'test',
              refresh_token: 'mock',
              expires_in: 3600,
              user: { id, email: id + '@example.test' },
            };
          if (p === 'bg_saves')
            json =
              u.searchParams.get('select') === 'rev' ? { rev: saves[id].rev } : saves[id] ? [saves[id]] : [];
          if (p === 'bg_save') {
            assert.equal(body.expected, saves[id]?.rev || 0);
            json = body.expected + 1;
            saves[id] = { rev: json, data: body.payload, changed: new Date() };
          }
          if (p === 'bg_profiles') {
            const profile = { id, nickname: id, rating: 1200, wins: 0, losses: 0 };
            const other = id === 'alice' ? 'bob' : 'alice';
            const filter = u.searchParams.get('id') || '';
            json = filter.startsWith('eq.') ? profile : [{ ...profile, id: other, nickname: other }];
          }
          if (p === 'bg_friends') json = relation ? [relation] : [];
          if (p === 'bg_friend_card') json = { badges: 3, face: { cut: 1 } };
          if (p === 'bg_friend') {
            if (body.operation === 'request')
              relation = { sender: id, recipient: body.peer, accepted: false };
            if (body.operation === 'accept') relation.accepted = true;
            if (body.operation === 'invite') {
              game = { id: crypto.randomUUID(), host: id, rev: 0 };
              relation.invitation = game.id;
            }
            json = relation.invitation || true;
          }
          if (p === 'bg_rewards') json = [];
          if (p === 'bg_games') json = u.searchParams.has('id') ? game : game ? [game] : [];
          if (p === 'bg_games' && u.searchParams.get('id')?.startsWith('in.'))
            json = game.host === id ? [{ id: game.id }] : [];
          if (p === 'backgammon') {
            if (body.action === 'invite') game = { host: id, id: crypto.randomUUID(), rev: 0 };
            if (body.action === 'join') {
              if (relation) relation.invitation = null;
              const state = opening();
              Object.assign(game, { state, rev: 1, guest: id, turn_id: state.first ? id : game.host });
            }
            if (body.action === 'move') {
              const state = advance(game, id, body.expected, body.moves);
              Object.assign(game, { state, rev: game.rev + 1, turn_id: id === 'alice' ? 'bob' : 'alice' });
            }
            json = game;
          }
          if (!json) throw Error(p);
          await r.fulfill({ json, headers: { 'access-control-allow-origin': '*' } });
        });
        await page.goto(process.env.GAME_URL);
        page.net = (key) => page.click('[data-net="' + key + '"]');
        await page.evaluate(() => {
          S.names[0] = 'Local player';
          saveS();
        });
        await page.click('[data-a=profile]');
        await page.net('account');
        if (id === 'alice') await page.net('signup');
        await page.fill('#netEmail', id + '@example.test');

        await page.fill('#netPassword', 'mock-only-password');
        await page.net(id === 'alice' ? 'register' : 'password');
        await page.waitForFunction(() => typeof accountID !== 'undefined' && accountID && store.get('elo'));
        await page.click('[data-a=online]');
        await page.waitForSelector('[data-net=invite]');
        return page;
      }),
    );
    if (process.env.SOCIAL) {
      await a.click('[data-a=pback]');
      await a.click('[data-a=profile]');
      await a.click('[data-social=find]');
      await a.fill('#friendSearch input', 'bob');
      await a.click('#friendSearch button');
      await a.click('[data-social=request]');
      await a.waitForSelector('[data-social=remove]');
      await b.evaluate(() => onlineClub.updateFriends());
      await b.click('[data-social=accept]');
      await b.waitForSelector('[data-social=invite]');
      await a.evaluate(() => onlineClub.updateFriends());
      await a.waitForSelector('[data-social=invite]');
      await a.click('[data-social=view]');
      await a.waitForSelector('#peerPortrait svg');
      await a.click('#sheet [data-social=invite]');
      await a.waitForSelector('[data-net=cancel]');
      await b.evaluate(() => onlineClub.updateFriends());
      await b.click('[data-social=join]');
      console.log('Friend search, request, acceptance, profile and invitation passed');
    } else {
      await a.net('invite');
      const link = await a.inputValue('#inviteURL');
      await b.click('summary:visible');
      await b.fill('#joinCode', link);
      await b.net('join');
    }
    await b.waitForSelector('#game.on');
    await a.waitForSelector('#game.on', { timeout: 16000 });
    const [p, q] = game.turn_id === 'alice' ? [a, b] : [b, a];
    await p.waitForSelector('[data-act=roll]');
    assert.equal(await p.evaluate(() => board.dice.length), 0);
    await p.click('[data-act=roll]');
    await p.waitForFunction(() => !!U);
    assert.equal(await p.locator('[data-act=hint]').count(), 0);
    await p.evaluate(async () => {
      while (U.legal.length) await doSteps([U.legal[0]]);
    });
    await p.click('[data-act=done]');
    await q.waitForSelector('[data-act=roll]', { timeout: 18000 });
    assert.equal(await q.evaluate(() => !!U), false);
    assert(await q.evaluate(() => board.dice.every((d) => d.used) && board.last.length > 0));
    await q.click('[data-act=roll]');
    await q.waitForFunction(() => !!U);
    assert.equal(game.rev, 2);
    await q.reload();
    await q.waitForFunction(() => typeof accountID !== 'undefined' && accountID && store.get('elo'));
    await q.click('[data-a=online]');
    await q.net('open-' + game.id);
    await q.waitForFunction(() => !!U);
    await a.evaluate(() => home());
    await a.evaluate(() => store.set('dirty', true));
    saves.alice.rev++;
    await a.click('[data-a=profile]');
    await a.net('account');
    await a.net('sync');
    await a.waitForSelector('[data-net=load]');
    saves.alice.data.settings.names[0] = 'Cloud Player';
    a.once('dialog', (d) => d.accept());
    await a.net('load');
    await a.waitForFunction(() => typeof S !== 'undefined' && S.names[0] === 'Cloud Player');
    await a.waitForFunction(() => typeof accountID !== 'undefined' && accountID && store.get('elo'));
    await a.click('[data-a=profile]');
    await a.fill('#nickname', 'Account player');
    await a.click('[data-a=saveProfile]');
    assert.equal(await a.evaluate(() => S.names[0]), 'Account player');
    await a.net('account');
    await a.net('logout');
    await a.waitForFunction(() => typeof S !== 'undefined' && !accountID && S.names[0] === 'Local player');
    assert.equal(saves.alice.data.settings.names[0], 'Account player');
    await a.evaluate(() => {
      for (const k of Object.keys(localStorage)) if (k.startsWith('bg.member.')) localStorage.removeItem(k);
    });
    await a.click('[data-a=profile]');
    await a.net('account');
    await a.fill('#netEmail', 'alice@example.test');
    await a.fill('#netPassword', 'mock-only-password');
    await a.net('password');
    await a.waitForFunction(
      () => typeof S !== 'undefined' && S.names[0] === 'Account player' && store.get('elo'),
    );
    assert.deepEqual(errors, []);
    console.log('Two clients, invite, server move, opponent refresh, reconnect and save conflict passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
