function validPosition(pos) {
  return (
    Array.isArray(pos) &&
    pos.length === 2 &&
    pos.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 26 &&
        row.every((x) => Number.isInteger(x) && x >= 0) &&
        row.reduce((a, b) => a + b, 0) === 15,
    ) &&
    pos[0].every((n, i) => !n || !i || i === 25 || !pos[1][25 - i])
  );
}
function backup() {
  return {
    tabula: 2,
    locker,
    settings: S,
    matches: DB.list,
    deck: DB.deck,
    live: store.get('live', null),
    daily: store.get('daily', null),
    training: store.get('training', null),
    drill: store.get('drill', null),
  };
}
function validateBackup(d) {
  const check = (ok) => {
    if (!ok) throw Error('invalid');
  };
  const pair = (v, test) => Array.isArray(v) && v.length === 2 && v.every(test);
  const count = (x) => Number.isSafeInteger(x) && x >= 0;
  const dice = (v) => pair(v, (x) => count(x) && x >= 1 && x <= 6);
  const boardCode = (b) => typeof b === 'string' && /^[0-9a-f]{52}$/.test(b) && validPosition(dec(b, 0));
  const names = (v) => pair(v, (x) => typeof x === 'string');
  const player = (x) => x === 0 || x === 1;
  const probability = (x) => Number.isFinite(x) && x >= 0 && x <= 1;
  const probabilities = (pr) => Array.isArray(pr) && pr.length === 5 && pr.every(probability);
  const validCube = (v) => [1, 2, 4, 8, 16, 32, 64].includes(v);
  const moves = (mv) =>
    Array.isArray(mv) &&
    mv.length <= 4 &&
    mv.every((m) => Array.isArray(m) && count(m[0]) && m[0] <= 25 && count(m[1]) && m[1] < m[0]);
  function match(m, full) {
    check(
      typeof m.id === 'string' &&
        /^[a-z0-9]+$/.test(m.id) &&
        count(m.t) &&
        names(m.names) &&
        ['cpu', 'local'].includes(m.mode) &&
        (m.mode === 'local' || (count(m.opp) && m.opp < 6)) &&
        [1, 3, 5, 7, 9, 13].includes(m.len) &&
        pair(m.score, (x) => count(x) && x <= m.len) &&
        (m.career == null || (m.mode === 'cpu' && ['ladder', 'cup', 'league', 'tour'].includes(m.career))),
    );
    if (!full) return;
    check(Array.isArray(m.games) && m.games.length);
    for (const g of m.games) {
      check(pair(g.start, count) && Array.isArray(g.ev));
      if (g.res)
        check(
          player(g.res.w) &&
            count(g.res.pts) &&
            ['pass', 'resign', 'single', 'gammon', 'backgammon'].includes(g.res.kind),
        );
      for (const e of g.ev) {
        check(player(e.p) && boardCode(e.b) && validCube(e.v));
        if (e.k === 'm') {
          check(dice(e.d) && moves(e.mv));
          if (e.A) {
            check(
              probabilities(e.A.pr) &&
                probability(e.A.mwc) &&
                Number.isFinite(e.A.err) &&
                Array.isArray(e.A.c) &&
                count(e.A.i) &&
                e.A.c[e.A.i] &&
                e.A.c.every((c) => moves(c.mv) && probabilities(c.pr) && Number.isFinite(c.eq)),
            );
            delete e.A.cc;
          }
        } else check(e.k === 'c' && ['p', 't'].includes(e.r));
        delete e.q;
      }
    }
  }
  check(d && typeof d === 'object' && (d.tabula === 1 || Object.hasOwn(d, 'live')));
  check([1, 2].includes(d.tabula) && Array.isArray(d.matches) && Array.isArray(d.deck));
  const s = d.settings;
  if (d.locker != null) {
    check(validLocker(d.locker));
    check(d.locker.rankedCoins == null || count(d.locker.rankedCoins));
    const total =
      gift +
      (d.locker.rankedCoins || 0) +
      winCount(d.matches) * winValue +
      d.locker.awards.length * badgeValue;
    check(d.locker.owned.reduce((cost, id) => cost + byID(id).price, 0) <= total);
  }
  for (const [key, group] of Object.entries({ theme: 'Boards', pieces: 'Checkers', dieStyle: 'Dice' })) {
    const item = byID(s[key]);
    if (item) check(item.group === group && d.locker?.owned.includes(item.id));
  }
  check(
    s &&
      ['random', 'manual'].includes(s.dice) &&
      ['wide', 'tall'].includes(s.layout) &&
      ['pick', 'tap'].includes(s.moveStyle) &&
      [1, 3, 5, 7, 9, 13].includes(s.lastLen) &&
      names(s.names) &&
      Object.hasOwn(THEMES, s.theme) &&
      count(s.lastOpp) &&
      s.lastOpp < 6,
  );
  for (const key of Object.keys(s)) check(Object.hasOwn(DEF, key) && typeof s[key] === typeof DEF[key]);
  for (const key of Object.keys(DEF))
    if (!['pieces', 'dieStyle', 'avatar', 'appearance', 'volume', 'haptic', 'finishHome'].includes(key))
      check(Object.hasOwn(s, key));
  check([0.7, 1, 2, 6].includes(s.speed) && [0, 1, 2].includes(s.depth) && [1, -1].includes(s.dir));
  for (const key of ['pieces', 'dieStyle'])
    check(s[key] == null || paletteOptions.some(([k]) => k === s[key]));
  for (const rec of d.matches) {
    match(rec, false);
    check(player(rec.win));
    if (rec.M) {
      match(rec.M, true);
      check(rec.M.done && rec.M.id === rec.id);
      rec.sum = summarize(rec.M);
    } else if (rec.sum)
      check(
        pair(rec.sum.P, (p) => count(p.n) && Array.isArray(p.g) && p.ph) &&
          pair(rec.sum.dice, (row) => Array.isArray(row) && row.length === 6 && row.every(count)),
      );
  }
  for (const q of d.deck)
    check(
      boardCode(q.b) &&
        dice(q.d) &&
        count(q.box) &&
        count(q.due) &&
        q.x &&
        validCube(q.x.cube) &&
        count(q.x.me) &&
        count(q.x.op),
    );
  for (const [key, fields] of [
    ['drill', ['seen', 'right', 'streak', 'best']],
    ['daily', ['last', 'run', 'best']],
  ])
    if (d[key] != null) check(fields.every((f) => count(d[key][f])));
  if (s.avatar != null) check(count(s.avatar) && s.avatar < symbols.length);
  if (s.appearance != null) check(['system', 'light', 'dark'].includes(s.appearance));
  if (s.volume != null) check([0.35, 0.7, 1].includes(s.volume));
  if (d.training != null) {
    const t = d.training;
    check(
      count(t.day) &&
        count(t.sets) &&
        count(t.solved) &&
        count(t.index) &&
        t.index <= 5 &&
        count(t.right) &&
        t.right <= t.index &&
        typeof t.won === 'boolean',
    );
    if (t.cards)
      check(
        Array.isArray(t.cards) &&
          t.cards.length === 5 &&
          t.cards.every(
            (q) =>
              boardCode(q.b) && dice(q.d) && q.x && validCube(q.x.cube) && count(q.x.me) && count(q.x.op),
          ),
      );
  }
  if (d.live) {
    const { M: m, L: l } = d.live;
    match(m, true);
    check(
      !m.done &&
        validPosition(l.pos) &&
        player(l.turn) &&
        validCube(l.cube.v) &&
        ['open', 'move', 'turn', 'over'].includes(l.phase),
    );
    if (l.phase === 'move') {
      check(dice(l.dice));
      if (l.partial != null) {
        check(moves(l.partial));
        let pos = p52(l.turn, l.pos);
        let rest = l.dice[0] === l.dice[1] ? Array(4).fill(l.dice[0]) : l.dice;
        for (const [from, to, die] of l.partial) {
          const step = E.legalSteps(pos, rest).find((s) => s.from === from && s.to === to && s.die === die);
          check(step);
          pos = step.pos;
          rest = step.rest;
        }
      }
    }
    if (l.phase === 'over') check(l.last && player(l.last.w) && count(l.last.pts));
  }
}
// Stage all checks before replacing any saves. Roll back on storage quota errors.
function restoreBackup(d) {
  validateBackup(d);
  const values = {
    locker: d.locker || emptyLocker(),
    settings: { ...DEF, ...d.settings },
    matches: d.matches,
    deck: d.deck,
    drill: d.drill,
    daily: d.daily,
    training: d.training,
    live: d.tabula === 1 ? store.get('live', null) : d.live,
  };
  const keys = Object.keys(values);
  const before = keys.map((k) => localStorage.getItem(prefix + k));
  try {
    for (const k of keys) {
      if (values[k] == null) localStorage.removeItem(prefix + k);
      else localStorage.setItem(prefix + k, JSON.stringify(values[k]));
    }
  } catch {
    for (const k of keys) localStorage.removeItem(prefix + k);
    before.forEach((v, i) => {
      if (v != null) localStorage.setItem(prefix + keys[i], v);
    });
    throw Error('storage');
  }
  keys.forEach((k) => delete mem[k]);
  locker = values.locker;
  Object.assign(S, values.settings);
  DB.list = d.matches;
  DB.deck = d.deck;
  globalThis.bgSync?.('matches');
}
