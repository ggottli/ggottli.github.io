/* Backgammon: state, storage, sound and the game itself */
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (x, d) => (x * 100).toFixed(d == null ? 0 : d) + '%';
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const playerID = activePlayer(),
  guestPrefix = playerPrefix(playerID);
const authKey = 'bg.account.auth';
const accountID = (() => {
  try {
    const legacy = guestPrefix + 'auth';
    if (!localStorage.getItem(authKey) && localStorage.getItem(legacy)) {
      localStorage.setItem(authKey, localStorage.getItem(legacy));
      localStorage.removeItem(legacy);
    }
    const id = JSON.parse(localStorage.getItem(authKey))?.user?.id;
    return id && /^[A-Za-z0-9-]+$/.test(id) ? id : null;
  } catch {
    return null;
  }
})();
const prefix = accountID ? 'bg.member.' + accountID + '.' : guestPrefix;
const mem = {};
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(prefix + k);
      return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v);
    } catch (e) {
      return k in mem ? mem[k] : d;
    }
  },
  set(k, v) {
    mem[k] = v;
    try {
      localStorage.setItem(prefix + k, JSON.stringify(v));
      globalThis.bgSync?.(k);
      return true;
    } catch (e) {
      return false;
    }
  },
  del(k) {
    delete mem[k];
    try {
      localStorage.removeItem(prefix + k);
      globalThis.bgSync?.(k);
    } catch (e) {}
  },
};
const DEF = {
  avatar: 0,
  appearance: 'system',
  haptic: false,
  volume: 0.7,
  finishHome: false,
  pieces: 'default',
  dieStyle: 'default',
  theme: 'riviera',
  swap: false,
  dir: 1,
  layout: 'wide',
  numbers: true,
  pips: true,
  odds: false,
  marks: true,
  moveStyle: 'pick',
  autoRoll: false,
  autoForced: true,
  confirm: true,
  autoBear: false,
  speed: 1,
  sound: true,
  tutor: true,
  tutorAt: 0.04,
  tutorCube: true,
  names: ['You', 'Guest'],
  rotate: false,
  depth: 2,
  dice: 'random',
  lastOpp: 2,
  lastLen: 3,
  cubeOn: true,
};
const S = Object.assign({}, DEF, store.get('settings', {}));
const saveS = () => store.set('settings', S);

const OPP = [
  {
    id: 'poppy',
    name: 'Poppy',
    rank: 'Beginner',
    bio: 'Learned last week. Leaves blots everywhere and enjoys it.',
    lvl: { ply: 0, noise: 0.19, style: { blot: 0.02 } },
  },
  {
    id: 'marcel',
    name: 'Marcel',
    rank: 'Casual',
    bio: 'Never met a hit he did not like.',
    lvl: { ply: 0, noise: 0.145, style: { hit: 0.05 } },
  },
  {
    id: 'ines',
    name: 'Ines',
    rank: 'Intermediate',
    bio: 'Careful to a fault. Hates leaving a shot.',
    lvl: { ply: 0, noise: 0.075, style: { blot: -0.012 } },
  },
  {
    id: 'rafi',
    name: 'Rafi',
    rank: 'Advanced',
    bio: 'Builds walls and waits for you to run into them.',
    lvl: { ply: 0, noise: 0.048, style: { point: 0.006 } },
  },
  {
    id: 'odile',
    name: 'Odile',
    rank: 'Expert',
    bio: 'Plays the percentages. Rarely wrong by much.',
    lvl: { ply: 0, noise: 0.02, style: { run: 0.005 } },
  },
  {
    id: 'tabula',
    name: 'The House',
    rank: 'Master',
    bio: 'Reads every reply to every play. Good luck.',
    lvl: { ply: 2, noise: 0 },
  },
];

/* ---------- workers ---------- */
const E = createEngine({ nets: ASSETS.nets, met: ASSETS.met });
function makeWorker() {
  const q = [];
  let busy = null,
    w = null,
    local = null;
  const boot = () => {
    try {
      const src =
        createEngine.toString() +
        '\n' +
        createBrain.toString() +
        '\nlet B;onmessage=e=>{const m=e.data;if(m.assets){B=createBrain(createEngine(m.assets));return}let r,err;try{r=B[m.fn](m.a)}catch(x){err=String(x&&x.stack||x)}postMessage({r,err})}';
      w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.postMessage({ assets: { nets: ASSETS.nets, met: ASSETS.met } });
      w.onmessage = (e) => {
        const b = busy;
        busy = null;
        if (e.data.err) {
          console.error(e.data.err);
          b.no(new Error(e.data.err));
        } else b.ok(e.data.r);
        next();
      };
      w.onerror = (e) => {
        w = null;
        local = createBrain(E);
        if (busy) {
          q.unshift(busy);
          busy = null;
        }
        next();
      };
    } catch (e) {
      local = createBrain(E);
    }
  };
  function next() {
    if (busy || !q.length) return;
    q.sort((a, b) => a.pri - b.pri);
    busy = q.shift();
    if (w) w.postMessage({ fn: busy.fn, a: busy.a });
    else
      setTimeout(() => {
        const b = busy;
        busy = null;
        try {
          b.ok(local[b.fn](b.a));
        } catch (e) {
          b.no(e);
        }
        next();
      }, 20);
  }
  boot();
  return {
    run: (fn, a, pri) =>
      new Promise((ok, no) => {
        q.push({ fn, a, pri: pri || 0, ok, no });
        next();
      }),
    size: () => q.length + (busy ? 1 : 0),
  };
}
const live = makeWorker(),
  back = makeWorker();
live.run('warm');
back.run('warm');

/* ---------- sound ---------- */
let AC = null;
function audio() {
  if (!S.sound) return null;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
  } catch (e) {}
  return AC;
}
function burst(t, dur, freq, q, vol, type) {
  const c = AC,
    n = Math.ceil(c.sampleRate * dur),
    b = c.createBuffer(1, n, c.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const s = c.createBufferSource();
  s.buffer = b;
  const f = c.createBiquadFilter();
  f.type = type || 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = vol * S.volume;
  s.connect(f);
  f.connect(g);
  g.connect(c.destination);
  s.start(t);
}
function tone(t, f, dur, vol, type) {
  const c = AC,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = type || 'sine';
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol * S.volume, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur);
}
const snd = {
  dice() {
    if (!audio()) return;
    const t = AC.currentTime;
    for (let i = 0; i < 4; i++)
      burst(t + i * 0.032 + Math.random() * 0.03, 0.05, 1500 + Math.random() * 1700, 3, 0.55 * (1 - i / 12));
  },
  put() {
    if (!audio()) return;
    const t = AC.currentTime;
    burst(t, 0.045, 1250 + Math.random() * 300, 2.5, 0.9);
    tone(t, board.theme.style === 'inlay' ? 164 : 210, 0.07, 0.16, 'triangle');
  },
  hit() {
    if (!audio()) return;
    const t = AC.currentTime;
    burst(t, 0.09, 800, 1.5, 1.05);
    burst(t + 0.12, 0.07, 520, 2, 0.38);
    burst(t + 0.05, 0.06, 1800, 3, 0.8);
    tone(t, 130, 0.14, 0.28, 'triangle');
  },
  off() {
    if (!audio()) return;
    const t = AC.currentTime;
    burst(t, 0.05, 2200, 4, 0.6);
    burst(t + 0.04, 0.045, 1190, 2, 0.36);
    tone(t + 0.02, 620, 0.12, 0.07);
  },
  note() {
    if (!audio()) return;
    const t = AC.currentTime;
    tone(t, 392, 0.22, 0.1);
    tone(t + 0.1, 330, 0.3, 0.1);
  },
  good() {
    if (!audio()) return;
    const t = AC.currentTime;
    [523, 659, 784].forEach((f, i) => tone(t + i * 0.08, f, 0.35, 0.09));
  },
  win() {
    if (!audio()) return;
    const t = AC.currentTime;
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.11, f, 0.6, 0.11, 'triangle'));
  },
  lose() {
    if (!audio()) return;
    const t = AC.currentTime;
    [392, 349, 294].forEach((f, i) => tone(t + i * 0.16, f, 0.5, 0.1));
  },
  cube() {
    if (!audio()) return;
    const t = AC.currentTime;
    burst(t, 0.08, 500, 1.2, 1.2);
    tone(t + 0.05, 440, 0.25, 0.1);
  },
};

/* ---------- match state ---------- */
const board = createBoard($('#board'));
let M = null,
  L = null,
  token = 0,
  wait = null,
  U = null,
  mode = 'home';
const DB = { list: store.get('matches', []), deck: store.get('deck', []) };
function saveDB() {
  let tries = 0;
  while (!store.set('matches', DB.list) && tries++ < 60) {
    const o = DB.list.find((m) => m.M && m.id !== (M && M.id));
    if (!o) break;
    delete o.M;
  }
}
const saveDeck = () => store.set('deck', DB.deck.slice(-150));
const saveLive = () => {
  if (!M || M.mode === 'drill') return;
  if (M && L && !M.done && M.mode !== 'drill')
    store.set('live', { M, L: L.phase === 'move' && L.base ? Object.assign({}, L, { pos: L.base }) : L });
  else store.del('live');
};
const die = () => {
  try {
    const b = new Uint8Array(1);
    do crypto.getRandomValues(b);
    while (b[0] >= 252);
    return 1 + (b[0] % 6);
  } catch (e) {
    return 1 + Math.floor(Math.random() * 6);
  }
};
const enc = (pl, pos) => [...pos[pl], ...pos[1 - pl]].map((v) => v.toString(36)).join('');
const dec = (b, pl) => {
  const a = Array.from(b, (c) => parseInt(c, 36)),
    x = a.slice(0, 26),
    y = a.slice(26);
  return pl ? [y, x] : [x, y];
};
const p52 = (pl, pos) => Int8Array.from([...pos[pl], ...pos[1 - pl]]);
const unp = (q, pl) => {
  const a = Array.from(q);
  return pl ? [a.slice(26), a.slice(0, 26)] : [a.slice(0, 26), a.slice(26)];
};
const isCPU = (pl) => M && M.mode === 'cpu' && pl === 1;
const nameOf = (pl) => (M ? M.names[pl] : S.names[pl]);
const lvlOf = () => OPP[M.opp].lvl;
function ctxOf(pl, m, score, craw, cube) {
  m = m || M;
  score = score || M.score;
  craw = craw == null ? M.craw : craw;
  cube = cube || L.cube;
  return {
    me: m.len - score[pl],
    op: m.len - score[1 - pl],
    cube: cube.v,
    owner: cube.o == null ? 0 : cube.o === pl ? 1 : -1,
    crawford: craw === 1,
    post: craw === 2,
    cubeOn: m.cubeOn,
  };
}
const canD = (pl) => E.canDouble(ctxOf(pl));
const game = () => M.games[M.games.length - 1];
const evCtx = (m, g, ev) => ctxOf(ev.p, m, g.start, g.craw, { v: ev.v, o: ev.o });

function newMatch(o) {
  M = {
    career: o.career || null,
    id: Date.now().toString(36),
    t: Date.now(),
    mode: o.mode,
    len: o.len,
    opp: o.opp,
    names: o.mode === 'cpu' ? [S.names[0], OPP[o.opp].name] : o.names || S.names.slice(),
    cubeOn: o.cubeOn && o.len > 1,
    score: [0, 0],
    craw: 0,
    games: [],
    done: false,
    tutor: S.tutor,
  };
  newGame();
  openGame();
  loop();
}
function newGame() {
  M.games.push({ start: M.score.slice(), craw: M.craw, ev: [] });
  L = { pos: unp(E.start(), 0), turn: 0, phase: 'open', dice: null, cube: { v: 1, o: null }, base: null };
  saveLive();
}
function resume() {
  const s = store.get('live', null);
  if (!s) return;
  M = s.M;
  L = s.L;
  openGame();
  loop();
  ensureAn(M);
}

/* ---------- waiting for a person ---------- */
function ask(kind) {
  return new Promise((r) => {
    wait = { kind, r };
  });
}
function answer(v) {
  const w = wait;
  wait = null;
  if (w) w.r(v);
}

/* ---------- main loop ---------- */
async function loop() {
  const tk = ++token,
    ok = () => tk === token;
  mode = 'play';
  wait = null;
  U = null;
  board.clear();
  board.dice = [];
  board.speed = S.speed;
  showPos();
  paintAll();
  while (ok() && M && !M.done) {
    if (L.phase === 'over') {
      await gameOver();
      if (!ok()) return;
      newGame();
      showPos();
      paintAll();
      continue;
    }
    if (L.phase === 'open') {
      acts([]);
      say('Opening roll');
      await sleep(350 / S.speed);
      if (!ok()) return;
      let a, b;
      do {
        a = die();
        b = die();
        snd.dice();
        board.dice = [];
        board.setDice([a], 0);
        const d0 = board.dice[0];
        board.setDice([b], 1);
        board.dice.unshift(d0);
        await openingRoll(a, b);
        if (!ok()) return;
        if (a === b) {
          say('Same number. Roll again.');
          await sleep(700 / S.speed);
        }
      } while (a === b && ok());
      if (!ok()) return;
      L.turn = a > b ? 0 : 1;
      L.dice = [Math.max(a, b), Math.min(a, b)];
      L.phase = 'move';
      L.first = true;
      say(`${nameOf(L.turn)} ${nameOf(L.turn) === 'You' ? 'start' : 'starts'} with ${L.dice.join('-')}`);
      saveLive();
      await sleep(800 / S.speed);
      if (!ok()) return;
      seat();
    }
    const p = L.turn;
    if (L.phase === 'turn') {
      seat();
      board.clear();
      board.dice = [];
      board.dirty();
      paintAll();
      let dbl = false;
      const could = canD(p);
      if (isCPU(p)) {
        if (could) {
          const r = await live.run('cpuDouble', { b: enc(p, L.pos), x: ctxOf(p), lvl: lvlOf() });
          if (!ok()) return;
          dbl = r.dbl;
        }
      } else {
        const pre =
          could && tutorOn(p) && S.tutorCube
            ? live.run('cube', { b: enc(p, L.pos), x: ctxOf(p), depth: Math.min(1, S.depth) })
            : null;
        while (true) {
          let a = 'roll';
          if (
            could ||
            (!S.autoRoll && !(S.finishHome && E.maxPt(p52(p, L.pos), 0) <= 6 && !E.hasContact(p52(p, L.pos))))
          ) {
            acts([
              { id: 'double', label: `Double to ${L.cube.v * 2}`, hide: !could },
              { id: 'roll', label: 'Roll', pri: 1 },
            ]);
            say((L.could = `${turnWords(p)}`));
            a = await ask('roll');
            if (!ok()) return;
          }
          dbl = a === 'double';
          if (pre) {
            const q = await pre;
            if (!ok()) return;
            const worth = Math.min(q.dt, 1),
              err = dbl ? Math.max(0, q.nd - worth) : Math.max(0, worth - q.nd);
            if (err >= S.tutorAt) {
              const c = await tutorCube(q, dbl ? 'd' : 'n', err);
              if (!ok()) return;
              if (c === 'back') continue;
              if (c === 'best') dbl = !dbl;
            }
          }
          break;
        }
      }
      if (dbl) {
        const v = L.cube.v,
          o = L.cube.o,
          t = 1 - p,
          ev = { k: 'c', p, b: enc(p, L.pos), v, o };
        snd.cube();
        board.cube = { v: v * 2, owner: null, offer: t };
        board.dirty();
        acts([]);
        say(`${nameOf(p)} ${nameOf(p) === 'You' ? 'double' : 'doubles'} to ${v * 2}`);
        let take;
        if (isCPU(t)) {
          const r = await live.run('cpuTake', { b: enc(p, L.pos), x: ctxOf(p), lvl: lvlOf() });
          await sleep(900 / S.speed);
          if (!ok()) return;
          take = r.take;
        } else {
          const pre =
            tutorOn(t) && S.tutorCube
              ? live.run('cube', { b: enc(p, L.pos), x: ctxOf(p), depth: Math.min(1, S.depth) })
              : null;
          if (S.rotate && M.mode === 'local') {
            board.view = t;
            board.dirty();
          }
          while (true) {
            acts([
              { id: 'pass', label: `Pass, lose ${v}` },
              { id: 'take', label: `Take at ${v * 2}`, pri: 1 },
            ]);
            const a = await ask('take');
            if (!ok()) return;
            take = a === 'take';
            if (pre) {
              const q = await pre;
              if (!ok()) return;
              const err = take ? Math.max(0, q.dt - 1) : Math.max(0, 1 - q.dt);
              if (err >= S.tutorAt) {
                const c = await tutorCube(q, take ? 't' : 'p', err);
                if (!ok()) return;
                if (c === 'back') continue;
                if (c === 'best') take = !take;
              }
            }
            break;
          }
        }
        say(`${nameOf(t)} ${nameOf(t) === 'You' ? (take ? 'take' : 'pass') : take ? 'takes' : 'passes'}`);
        snd.cube();
        await sleep(700 / S.speed);
        if (!ok()) return;
        ev.r = take ? 't' : 'p';
        game().ev.push(ev);
        queueAn(M, game(), ev);
        if (!take) {
          finish(p, v, 'pass');
          continue;
        }
        L.cube = { v: v * 2, o: t };
        board.cube = { v: v * 2, owner: t };
        board.dirty();
        saveLive();
      }
      const d = [die(), die()].sort((x, y) => y - x);
      if ((S.dice === 'manual' && !isCPU(p)) || S.dice === 'manual') {
        const m = await askDice(p);
        if (!ok()) return;
        d[0] = m[0];
        d[1] = m[1];
      }
      L.base = null;
      delete L.partial;
      L.dice = d;
      L.could = could && !dbl;
      L.phase = 'move';
      saveLive();
      acts([]);
      say(turnWords(p));
      snd.dice();
      await board.rollDice(d, p);
      if (!ok()) return;
    }
    if (L.phase === 'move') {
      L.base = L.pos.map((x) => x.slice());
      const d = L.dice,
        b0 = enc(p, L.pos);
      if (!board.dice.length || L.first) board.setDice(d[0] === d[1] ? [d[0], d[0], d[0], d[0]] : d, p);
      L.first = false;
      const ev = { k: 'm', p, d, b: b0, v: L.cube.v, o: L.cube.o };
      if (L.could) ev.cb = 1;
      const g = E.makeGen();
      g.gen(p52(p, L.pos), d[0], d[1]);
      const none = !g.best;
      if (none) {
        ev.mv = [];
        say(L.pos[p][25] ? `${turnShort(p)} cannot enter` : `${turnShort(p)} cannot move`);
        paintAll();
        acts([]);
        board.dice.forEach((x) => (x.used = true));
        board.dirty();
        await sleep(1100 / S.speed);
        if (!ok()) return;
      } else if (isCPU(p)) {
        const t0 = performance.now(),
          r = await live.run('cpu', { b: b0, d, x: ctxOf(p), lvl: lvlOf() });
        await sleep(Math.max(0, 380 / S.speed - (performance.now() - t0)));
        if (!ok()) return;
        await playMoves(p, r.mv, d);
        if (!ok()) return;
        ev.mv = r.mv;
      } else {
        const contact = E.hasContact(p52(p, L.pos));
        let auto = null;
        if (g.n === 1 && S.autoForced) auto = g.moves(0);
        else if (
          (S.autoBear || (S.finishHome && E.maxPt(p52(p, L.pos), 0) <= 6)) &&
          !contact &&
          !L.partial?.length
        ) {
          const r = await live.run('hint', {
            b: b0,
            d,
            x: ctxOf(p),
            depth: E.maxPt(p52(p, L.pos), 0) <= 6 ? 1 : 0,
          });
          if (!ok()) return;
          auto = r.c[0].mv;
        }
        if (auto) {
          say(g.n === 1 ? 'Only one play' : 'Playing it out');
          acts([]);
          await sleep(350 / S.speed);
          if (!ok()) return;
          await playMoves(p, auto, d);
          if (!ok()) return;
          ev.mv = auto;
          await sleep(200 / S.speed);
          if (!ok()) return;
        } else {
          const base = L.pos.map((x) => x.slice());
          if (tutorOn(p)) live.run('hint', { b: b0, d, x: ctxOf(p), depth: 0 }, 1).catch(() => {});
          while (true) {
            const mv = await humanPlay(p, base, d);
            if (!ok()) return;
            ev.mv = mv;
            if (tutorOn(p)) {
              acts([{ id: 'x', label: 'Checking your play', off: 1 }]);
              const A = await live.run('an', anArg(ev, evCtx(M, game(), ev)));
              if (!ok()) return;
              if (A.err >= S.tutorAt) {
                addDeck(ev, A, evCtx(M, game(), ev));
                const c = await tutorMove(ev, A, base);
                if (!ok()) return;
                if (c !== 'keep' && !ev.f) ev.f = A.err;
                if (c === 'back') {
                  ev.rt = 1;
                  L.pos = base.map((x) => x.slice());
                  showPos();
                  continue;
                }
                if (c === 'best') {
                  ev.rt = 1;
                  board.arrows = [];
                  L.pos = base.map((x) => x.slice());
                  showPos();
                  await playMoves(p, A.c[0].mv, d);
                  if (!ok()) return;
                  ev.mv = A.c[0].mv;
                  break;
                }
              }
              ev.A = A;
            }
            break;
          }
        }
      }
      game().ev.push(ev);
      if (!ev.A) queueAn(M, game(), ev);
      else odds(ev);
      if (L.pos[p][0] === 15) {
        const o = L.pos[1 - p],
          g2 = o[0] === 0,
          bg = g2 && (o[25] || o.slice(19, 25).some((x) => x));
        finish(p, L.cube.v * (bg ? 3 : g2 ? 2 : 1), bg ? 'backgammon' : g2 ? 'gammon' : 'single');
        continue;
      }
      L.turn = 1 - p;
      L.phase = 'turn';
      L.dice = null;
      saveLive();
      if (S.speed < 5) await sleep((isCPU(p) ? 420 : 120) / S.speed);
      if (!ok()) return;
    }
  }
}
const anArg = (ev, x) => ({ b: ev.b, d: ev.d, mv: ev.mv, x, depth: S.depth, cb: ev.cb });
const tutorOn = (p) => S.tutor && !isCPU(p);
const turnShort = (p) => nameOf(p);
const turnWords = (p) => (nameOf(p) === 'You' ? 'Your turn' : `${nameOf(p)} to play`);
function seat() {
  const v = M.mode === 'local' && S.rotate ? L.turn : 0;
  if (board.view !== v) {
    board.view = v;
    board.refresh();
  }
}
async function openingRoll(a, b) {
  // one die each, from opposite sides
  const G = board.G();
  const at = [
    [G.W * 0.74, G.mid],
    [G.W * 0.24, G.mid],
  ];
  if (board.dir < 0) at.reverse();
  await board.tumble(at, true);
  snd.put();
  await sleep(500 / S.speed);
}
function showPos() {
  board.pos = L.pos.map((x) => x.slice());
  board.cube = M.cubeOn && M.craw !== 1 ? { v: L.cube.v, owner: L.cube.o } : null;
  board.dirty();
}
async function playMoves(p, mv, d) {
  const tk = token;
  const last = [];
  board.last = [];
  for (const m of mv) {
    if (tk !== token) return;
    const q = E.applyStep(p52(p, L.pos), m[0], m[1]),
      after = unp(q.pos, p);
    markDie(mode === 'online' ? m[2] : m[0] - m[1], m[1] === 0);
    await board.step(p, m[0], m[1], q.hit, after);
    if (tk !== token) return;
    L.pos = after;
    last.push({ pl: p, p: m[1] });
    paintPlates();
    if (S.speed < 5) await sleep(70 / S.speed);
  }
  if (tk !== token) return;
  board.last = isCPU(p) || M.mode === 'local' || mode === 'online' ? last : [];
  board.dice.forEach((x) => (x.used = true));
  board.dirty();
}
function markDie(n, off) {
  const ds = board.dice;
  let i = ds.findIndex((x) => !x.used && x.v === n);
  if (i < 0 && off) {
    const c = ds
      .map((x, k) => [x, k])
      .filter(([x]) => !x.used && x.v >= n)
      .sort((a, b) => a[0].v - b[0].v)[0];
    i = c ? c[1] : -1;
  }
  if (i >= 0) ds[i].used = true;
  return i;
}
board.onBounce = (impact) => {
  if (!audio()) return;
  const t = AC.currentTime;
  burst(t, 0.035, 900 + Math.random() * 800, 3, Math.min(0.65, impact * 0.09));
  tone(t, board.theme.style === 'timber' ? 145 : 216, 0.052, 0.06, 'triangle');
};
board.onLand = (hit, off) => {
  if (S.haptic && navigator.vibrate)
    try {
      navigator.vibrate(hit ? [18, 25, 15] : off ? 14 : 7);
    } catch (e) {}
  if (hit) snd.hit();
  else if (off) snd.off();
  else snd.put();
};

/* ---------- human play ---------- */
function humanPlay(p, base, d) {
  return new Promise((res) => {
    U = {
      p,
      base,
      d,
      stack: [],
      rest: d[0] === d[1] ? [d[0], d[0], d[0], d[0]] : d.slice(),
      res,
      busy: false,
    };
    board.setDice(U.rest, p);
    board.last = board.last || [];
    if (mode === 'play' && L.partial) {
      for (const [from, to, die] of L.partial) {
        const s = E.legalSteps(p52(p, L.pos), U.rest).find(
          (s) => s.from === from && s.to === to && s.die === die,
        );
        if (!s) break;
        U.stack.push({ before: L.pos, rest: U.rest, m: [from, to, s.hit], die });
        L.pos = unp(s.pos, p);
        U.rest = s.rest;
      }
      showPos();
    }
    refreshPlay();
  });
}
function refreshPlay() {
  if (!U) return;
  const cur = p52(U.p, L.pos);
  U.legal = E.legalSteps(cur, U.rest);
  U.cursor = null;
  if (mode === 'lesson') guideStep();
  board.selPl = U.p;
  board.sel = null;
  board.dests = [];
  board.movable = S.marks || mode === 'lesson' ? [...new Set(U.legal.map((s) => s.from))] : [];
  const vals = board.dice,
    left = U.rest.slice();
  vals.forEach((x) => {
    const i = left.indexOf(x.v);
    x.used = i < 0;
    if (i >= 0) left.splice(i, 1);
  });
  board.dirty();
  paintPlates();
  if (mode === 'play') {
    L.partial = U.stack.map((s) => [s.m[0], s.m[1], s.die]);
    saveLive();
  }
  const done = !U.legal.length;
  if (done && !S.confirm && mode !== 'lesson' && mode !== 'postal' && mode !== 'online') {
    return commitPlay();
  }
  playControls();
}
function playControls() {
  const done = !U.legal.length;
  acts([
    board.sel ? { id: 'cancelPick', label: 'Cancel' } : { id: 'undo', label: 'Undo', off: !U.stack.length },
    {
      id: 'hint',
      label: 'Hint',
      hide: mode === 'online' || mode === 'drill' || mode === 'lesson',
      off: done,
    },
    { id: 'done', label: 'Done', pri: 1, off: !done },
  ]);
  if (board.sel && mode !== 'lesson') return say('Ring to move · Checker to switch');
  say(
    mode === 'lesson'
      ? guidePrompt()
      : done
        ? mode === 'online' && !U.stack.length
          ? 'No legal moves · Tap Done to pass'
          : 'Tap Done to finish'
        : mode === 'drill'
          ? 'Find the best play'
          : `${turnWords(U.p)}: ${U.d[0]}-${U.d[1]}`,
  );
}
function commitPlay() {
  if (!U || U.busy || U.legal.length) return;
  const u = U;
  delete L.partial;
  U = null;
  board.sel = null;
  board.dests = [];
  board.movable = [];
  board.arrows = [];
  closePanel();
  board.dirty();
  u.res(u.stack.map((s) => (mode === 'online' ? [s.m[0], s.m[1], s.die] : s.m)));
}
function chains(from) {
  // every square one checker can reach, with the steps to get there
  const out = new Map();
  const go = (pos, rest, at, path) => {
    for (const s of mode === 'lesson' ? (path.length ? [] : U.legal) : E.legalSteps(pos, rest))
      if (s.from === at) {
        const np = path.concat([s]);
        const old = out.get(s.to);
        if (
          !old ||
          old.length > np.length ||
          (old.length === np.length && np.filter((x) => x.hit).length > old.filter((x) => x.hit).length)
        )
          out.set(s.to, np);
        if (s.to > 0) go(s.pos, s.rest, s.to, np);
      }
  };
  go(p52(U.p, L.pos), U.rest, from, []);
  return out;
}
function select(from) {
  U.ch = chains(from);
  if (!U.ch.size) return false;
  board.sel = { pl: U.p, p: from };
  board.dests = [...U.ch.keys()].map((to) => ({ to }));
  board.arrows = [];
  board.dirty();
  return true;
}
function unselect() {
  board.sel = null;
  board.dests = [];
  board.arrows = [];
  if (U && !U.busy) {
    U.cursor = null;
    U.ch = null;
    if (mode === 'lesson') guideStep();
    playControls();
  }
  board.dirty();
}
async function doSteps(path, xy) {
  if (!U || U.busy) return;
  closePanel();
  U.busy = true;
  const u = U,
    tk = token;
  board.sel = null;
  board.dests = [];
  board.movable = [];
  board.arrows = [];
  board.last = [];
  const sp = board.speed;
  board.speed = Math.max(sp, 1.5);
  for (const s of path) {
    const before = L.pos,
      rest = U.rest,
      after = unp(s.pos, U.p);
    await board.step(U.p, s.from, s.to, s.hit, after, xy);
    xy = null;
    if (tk !== token || U !== u) return;
    L.pos = after;
    U.stack.push({ m: [s.from, s.to, s.hit], die: s.die, before, rest });
    U.rest = s.rest;
  }
  board.speed = sp;
  U.busy = false;
  refreshPlay();
}
function undo() {
  if (!U || U.busy || !U.stack.length) return;
  closePanel();
  board.arrows = [];
  const s = U.stack.pop();
  L.pos = s.before;
  U.rest = s.rest;
  board.pos = L.pos.map((x) => x.slice());
  snd.put();
  refreshPlay();
}

/* ---------- pointer input ---------- */
let down = null;
const cv = $('#board');
const own = (z) => {
  if (!U) return -1;
  if (z.zone === 'point') return U.p === board.view ? z.n : 25 - z.n;
  if (z.zone === 'bar' || z.zone === 'cube') return L.pos[U.p][25] ? 25 : -1;
  if (z.zone === 'off') return 0;
  return -1;
};
const xyOf = (e) => {
  const r = cv.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};
function movable(n) {
  return n > 0 && U.legal.some((s) => s.from === n);
}
cv.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0 || down || U?.busy) return;
  audio();
  const [x, y] = xyOf(e),
    n = own(board.at(x, y));
  down = {
    id: e.pointerId,
    x,
    y,
    turn: U,
    token,
    touch: e.pointerType === 'touch',
    src: U && movable(n) ? n : null,
  };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  if (down?.id !== e.pointerId || !down.src || down.token !== token || U !== down.turn || U.busy) return;
  const [x, y] = xyOf(e);
  if (!board.drag) {
    if (Math.hypot(x - down.x, y - down.y) < (down.touch ? 11 : 6)) return;
    if (!select(down.src)) return;
    board.hide = [{ pl: U.p, p: down.src }];
  }
  board.drag = { pl: U.p, x, y, touch: down.touch };
  board.dirty();
});
function cancelPointer(e) {
  if (down?.id !== e.pointerId) return;
  down = null;
  if (board.drag) {
    board.drag = null;
    board.hide = [];
    unselect();
  }
}
cv.addEventListener('pointercancel', cancelPointer);
cv.addEventListener('lostpointercapture', cancelPointer);
cv.addEventListener('pointerup', (e) => {
  if (down?.id !== e.pointerId) return;
  const dn = down;
  down = null;
  if (dn.token !== token || U !== dn.turn || U?.busy) return;
  const [x, y] = xyOf(e);
  if (board.drag) {
    const lift = board.drag.touch ? board.u * 0.7 : 0;
    board.drag = null;
    board.hide = [];
    const path = U.ch.get(own(board.at(x, y - lift))) || U.ch.get(own(board.at(x, y)));
    return path ? doSteps(path, [x, y - lift]) : unselect();
  }
  // A tap belongs to the point where contact started, even if a finger drifts.
  if (Math.hypot(x - dn.x, y - dn.y) > (dn.touch ? 11 : 6)) return;
  const z = board.at(dn.x, dn.y);
  if (mode === 'edit') return editTap(z);
  if (!U) {
    if ((wait?.kind === 'roll' || wait?.kind === 'onlineRoll') && z.mid) answer('roll');
    else if (wait?.kind === 'roll' && z.zone === 'cube' && canD(L.turn)) answer('double');
    return;
  }
  U.cursor = null;
  const n = own(z);
  const path = board.sel && U.ch?.get(n);
  const stack = movable(n) && board.onStack(dn.x, dn.y, U.p, n);
  if (path && n > 0) {
    const [rx, ry] = board.landing(U.p, n);
    const [cx, cy] = board.xy(U.p, n);
    const distance = Math.hypot(rx - dn.x, ry - dn.y);
    if (distance < board.u * 0.45 && (!stack || distance < Math.hypot(cx - dn.x, cy - dn.y)))
      return doSteps(path);
  }
  if (z.mid && !stack) {
    if (board.sel) return unselect();
    if (!U.legal.length) return commitPlay();
    if (mode !== 'lesson' && board.onDice(dn.x, dn.y) && U.d[0] !== U.d[1] && !U.stack.length) {
      U.d = [U.d[1], U.d[0]];
      U.rest = U.d.slice();
      board.setDice(U.rest, U.p);
      refreshPlay();
    }
    return;
  }
  if (board.sel) {
    if (board.sel.p === n) return unselect();
    if (path && !stack) return doSteps(path);
    if (!movable(n)) return unselect();
  }
  if (!movable(n)) return;
  if (S.moveStyle === 'tap' && !board.sel) {
    const opts = U.legal.filter((s) => s.from === n);
    return doSteps([opts.find((s) => s.die === U.rest[0]) || opts[0]]);
  }
  if (select(n)) {
    closePanel();
    playControls();
  }
});
document.addEventListener('pointerdown', (e) => {
  if (
    e.isPrimary &&
    U &&
    board.sel &&
    !board.drag &&
    !U.busy &&
    !e.target.closest('#board,button,#panel,#shade')
  )
    unselect();
});

/* ---------- finishing ---------- */
function finish(w, pts, kind) {
  const g = game();
  g.res = { w, pts, kind };
  M.score[w] = Math.min(M.len, M.score[w] + pts);
  L.phase = 'over';
  L.last = { w, pts, kind };
  const over = M.score[w] >= M.len;
  M.craw = nextCrawford(M.craw, M.len, M.score[w]);
  if (over) {
    M.done = true;
    M.win = w;
    archive();
    store.del('live');
    token++;
    showResult(true);
  } else saveLive();
  paintAll();
}
function gameOver() {
  return new Promise(async (r) => {
    showResult(false);
    await ask('next');
    closeSheet();
    r();
  });
}
function archive() {
  if (!DB.list.some((x) => x.id === M.id))
    DB.list.push({
      id: M.id,
      t: M.t,
      mode: M.mode,
      opp: M.opp,
      names: M.names,
      len: M.len,
      score: M.score,
      win: M.win,
      tutor: M.tutor,
      career: M.career,
      sum: summarize(M),
      M,
    });
  saveDB();
}
function addDeck(ev, A, x) {
  if (A.err < 0.04 || DB.deck.some((d) => d.b === ev.b && d.d.join() === ev.d.join())) return;
  DB.deck.push({ b: ev.b, d: ev.d, x, c: A.c, mine: A.c[A.i].mv, t: Date.now(), box: 0, due: 0 });
  saveDeck();
}

/* ---------- background analysis ---------- */
const pend = new Map();
function queueAn(m, g, ev) {
  if (ev.A || ev.q) return;
  ev.q = 1;
  const x = evCtx(m, g, ev);
  pend.set(m.id, (pend.get(m.id) || 0) + 1);
  const job =
    ev.k === 'm'
      ? ev.mv.length
        ? back.run('an', anArg(ev, x))
        : back.run('an', Object.assign(anArg(ev, x), { mv: [] }))
      : back.run('anCube', { b: ev.b, x, r: ev.r, depth: S.depth });
  job
    .then((A) => {
      ev.A = A;
      delete ev.q;
      if (ev.k === 'm' && !(m.mode === 'cpu' && ev.p === 1)) addDeck(ev, A, x);
      if (m === M) odds(ev);
    })
    .catch(() => {
      delete ev.q;
    })
    .then(() => {
      const n = pend.get(m.id) - 1;
      pend.set(m.id, n);
      if (!n) {
        const rec = DB.list.find((r) => r.id === m.id);
        if (rec && m.done) {
          rec.sum = summarize(m);
          saveDB();
        } else if (m === M) saveLive();
      }
      onAnalysed(m, n);
    });
}
function ensureAn(m) {
  for (const g of m.games)
    for (const ev of g.ev) {
      if (ev.q && !pend.get(m.id)) delete ev.q;
      if (!ev.A) queueAn(m, g, ev);
    }
}
const p0 = (ev, v) => (ev.p === 0 ? v : 1 - v);
function odds(ev) {
  if (!M || !ev.A) return;
  if (ev.k === 'm' && game().ev.length && game().ev[game().ev.length - 1] === ev) {
    L.odds = [p0(ev, ev.A.pr[0]), p0(ev, ev.A.mwc)];
    paintOdds();
  }
}

/* ---------- summary of a match ---------- */
const grade = (e) => (e >= 0.08 ? 3 : e >= 0.04 ? 2 : e >= 0.02 ? 1 : 0);
const GR = ['Good', 'Slip', 'Error', 'Blunder'];
const LEVELS = [
  [2.5, 'World champion'],
  [5, 'World class'],
  [7.5, 'Expert'],
  [12.5, 'Advanced'],
  [17.5, 'Intermediate'],
  [22.5, 'Casual'],
  [30, 'Beginner'],
  [1e9, 'Novice'],
];
const levelOf = (pr) => LEVELS.find((l) => pr < l[0])[1];
function phaseOf(ev, i) {
  const p = Int8Array.from(ev.b, (c) => parseInt(c, 36));
  return !E.hasContact(p) ? (E.maxPt(p, 0) <= 6 ? 'Bear-off' : 'Race') : i < 8 ? 'Opening' : 'Middle game';
}
function summarize(m) {
  const mk = () => ({
      n: 0,
      best: 0,
      err: 0,
      em: 0,
      g: [0, 0, 0, 0],
      ck: 0,
      cb: 0,
      ncb: 0,
      cbN: 0,
      raw: 0,
      fix: 0,
      luck: 0,
      lm: 0,
      rolls: 0,
      dbl: 0,
      pips: 0,
      hits: 0,
      dance: 0,
      ph: {},
      worst: null,
      lucky: null,
      unlucky: null,
      cubes: 0,
    }),
    P = [mk(), mk()],
    dice = [
      [0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0],
    ];
  let left = 0;
  const keys = [];
  m.games.forEach((g, gi) =>
    g.ev.forEach((ev, i) => {
      const s = P[ev.p],
        A = ev.A;
      if (!A) {
        left++;
      }
      if (ev.k === 'm') {
        s.rolls++;
        if (ev.d[0] === ev.d[1]) s.dbl++;
        s.pips += ev.d[0] === ev.d[1] ? ev.d[0] * 4 : ev.d[0] + ev.d[1];
        ev.d.forEach((v) => dice[ev.p][v - 1]++);
        if (!ev.mv.length) s.dance++;
        s.hits += ev.mv.filter((x) => x[2]).length;
        if (!A) return;
        s.luck += A.lk;
        s.lm += A.lm;
        if (!s.lucky || A.lm > s.lucky.v) s.lucky = { v: A.lm, gi, i, d: ev.d };
        if (!s.unlucky || A.lm < s.unlucky.v) s.unlucky = { v: A.lm, gi, i, d: ev.d };
        if (A.n > 1) {
          s.n++;
          s.err += A.err;
          s.em += A.em;
          s.ck += A.err;
          s.raw += Math.max(A.err, ev.f || 0);
          if (ev.f) s.fix++;
          s.g[grade(A.err)]++;
          if (A.err < 0.001) s.best++;
          const ph = phaseOf(ev, i),
            q = (s.ph[ph] = s.ph[ph] || [0, 0]);
          q[0]++;
          q[1] += A.err;
          if (A.err >= 0.02) keys.push({ gi, i, p: ev.p, e: A.err, em: A.em, k: 'm' });
          if (!s.worst || A.em > s.worst.v) s.worst = { v: A.em, gi, i };
        }
        if (A.q && (A.q.err > 0 || Math.abs(A.q.nd - Math.min(A.q.dt, 1)) < 0.15)) {
          s.n++;
          s.cbN++;
          s.err += A.q.err;
          s.em += A.q.em;
          s.cb += A.q.err;
          if (A.q.err >= 0.02) {
            s.g[grade(A.q.err)]++;
            s.ncb++;
            keys.push({ gi, i, p: ev.p, e: A.q.err, em: A.q.em, k: 'n' });
          }
        }
      } else {
        s.cubes++;
        if (!A) return;
        const t = P[1 - ev.p];
        for (const [q, e, em, k] of [
          [s, A.de, A.dm, 'd'],
          [t, A.te, A.tm, ev.r],
        ]) {
          q.n++;
          q.cbN++;
          q.err += e;
          q.em += em;
          q.cb += e;
          if (e >= 0.02) {
            q.g[grade(e)]++;
            q.ncb++;
            keys.push({ gi, i, p: q === s ? ev.p : 1 - ev.p, e, em, k });
          }
        }
      }
    }),
  );
  P.forEach((s) => {
    s.pr = s.n ? (s.err / s.n) * 500 : 0;
    s.rawpr = s.n ? ((s.raw + s.cb) / s.n) * 500 : 0;
  });
  keys.sort((a, b) => b.em - a.em);
  return { P, dice, left, keys: keys.slice(0, 40) };
}
function note(mv) {
  // standard notation, e.g. 13/7*/5 6/4(2)
  if (!mv.length) return 'No move';
  const n = (x) => (x === 25 ? 'bar' : x === 0 ? 'off' : x);
  let c = mv.map((m) => ({ a: m[0], path: [[m[1], m[2]]] }));
  c.sort((x, y) => y.a - x.a);
  for (let go = true; go; ) {
    go = false;
    for (let i = 0; i < c.length && !go; i++)
      for (let j = 0; j < c.length; j++)
        if (i !== j) {
          const e = c[i].path[c[i].path.length - 1];
          if (e[0] === c[j].a && e[0] !== 0) {
            c[i].path.push(...c[j].path);
            c.splice(j, 1);
            go = true;
            break;
          }
        }
  }
  const out = new Map();
  for (const x of c) {
    let s = '' + n(x.a);
    x.path.forEach(([t, h], i) => {
      if (h || i === x.path.length - 1) s += '/' + n(t) + (h ? '*' : '');
    });
    out.set(s, (out.get(s) || 0) + 1);
  }
  return [...out].map(([s, k]) => (k > 1 ? `${s}(${k})` : s)).join(' ');
}

/* ---------- screens ---------- */
