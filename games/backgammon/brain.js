/* Work done off the main thread: opponents, analysis, puzzles. */
function createBrain(E) {
  function remainingHints(pos, dice, ctx, depth) {
    const seen = new Set(),
      candidates = [];
    function visit(p, rest, mv) {
      const key = S(p) + '/' + rest.join('');
      if (seen.has(key)) return;
      seen.add(key);
      const steps = E.legalSteps(p, rest);
      if (!steps.length) candidates.push({ mv, pos: p, ...E.scoreMove(pos, p, ctx, 0) });
      for (const s of steps) visit(s.pos, s.rest, [...mv, [s.from, s.to, s.hit]]);
    }
    visit(pos, dice, []);
    const byScore = (a, b) => b.eq - a.eq;
    const top = candidates.sort(byScore).slice(0, 5);
    if (depth) for (const c of top) Object.assign(c, E.scoreMove(pos, c.pos, ctx, depth));
    return { c: top.sort(byScore).map(thin) };
  }
  const P = (s) => {
    const p = new Int8Array(52);
    for (let i = 0; i < 52; i++) p[i] = parseInt(s[i], 36);
    return p;
  };
  const S = (p) => Array.from(p, (v) => v.toString(36)).join('');
  const r4 = (x) => Math.round(x * 1e4) / 1e4,
    thin = (c) => ({ mv: c.mv, pr: Array.from(c.pr, r4), eq: r4(c.eq), mwc: r4(c.mwc), ply: c.ply });
  function apply(p, mv) {
    let q = p;
    for (const m of mv) q = E.applyStep(q, m[0], m[1]).pos;
    return q;
  }
  function cubeErr(q, act) {
    // act: 'n' rolled, 'd' doubled, 't' took, 'p' passed
    const worth = Math.min(q.dt, q.dp);
    if (act === 'n') return q.can ? Math.max(0, worth - q.nd) : 0;
    if (act === 'd') return Math.max(0, q.nd - worth);
    if (act === 't') return Math.max(0, q.dt - q.dp);
    return Math.max(0, q.dp - q.dt);
  }
  const T = {
    warm() {
      E.buildBO();
      return 1;
    },
    cpu(a) {
      const c = E.cpuMove(P(a.b), a.d[0], a.d[1], a.x, a.lvl);
      return { mv: c.mv };
    },
    cpuDouble(a) {
      const q = E.cube(P(a.b), a.x, Math.min(1, a.lvl.ply));
      const n = a.lvl.noise || 0;
      const half = (q.dp - E.mwcAfter(a.x, -a.x.cube)) / 2;
      const gain = (Math.min(q.dt, q.dp) - q.nd) / half;
      return {
        dbl:
          q.can &&
          gain + (n ? (Math.random() - 0.5) * n * 1.5 : 0) > (n ? 0.01 : 0) &&
          !(q.tooGood && n < 0.2),
      };
    },
    cpuTake(a) {
      const q = E.cube(P(a.b), a.x, Math.max(1, Math.min(2, a.lvl.ply)));
      const n = a.lvl.noise || 0,
        half = (q.dp - E.mwcAfter(a.x, -a.x.cube)) / 2;
      return { take: (q.dt - q.dp) / half + (n ? (Math.random() - 0.5) * n * 2.5 : 0) <= 0 };
    },
    cube(a) {
      const q = E.cube(P(a.b), a.x, a.depth == null ? 1 : a.depth);
      return packCube(q, a.x);
    },
    // Everything about one checker play. a: {b, d, mv, x (context), depth, cb: could have doubled}
    an(a) {
      const p = P(a.b),
        L = E.rank(p, a.d[0], a.d[1], a.x, a.depth),
        after = S(apply(p, a.mv));
      let i = L.findIndex((c) => S(c.pos) === after);
      if (i > 0 && L[i].eq > L[0].eq - 1e-9) {
        L.unshift(L.splice(i, 1)[0]);
        i = 0;
      }
      const best = L[0];
      let pl = i < 0 ? null : L[i];
      if (pl && i > 0 && pl.ply < best.ply) {
        const s = E.scoreMove(p, pl.pos, a.x, best.ply);
        pl.pr = s.pr;
        pl.mwc = Math.min(s.mwc, best.mwc);
        pl.eq = Math.min(s.eq, best.eq);
        pl.ply = s.ply;
      }
      const c = L.slice(0, 4).map(thin);
      if (i > 3) c.push(thin(pl));
      if (i > 3) i = 4;
      if (i < 0) i = 0;
      const lk = E.luck(p, a.d[0], a.d[1], a.x),
        out = {
          c,
          i,
          n: L.length,
          err: r4(best.eq - (pl || best).eq),
          em: r4(best.mwc - (pl || best).mwc),
          lk: r4(lk.eq),
          lm: r4(lk.mwc),
          pr: c[i].pr,
          mwc: c[i].mwc,
        };
      if (a.cb) {
        const q = E.cube(p, a.x, Math.min(1, a.depth));
        out.q = packCube(q, a.x);
        out.q.err = r4(cubeErr(q, 'n') / half(a.x));
        out.q.em = r4(cubeErr(q, 'n'));
      }
      return out;
    },
    anCube(a) {
      const p = P(a.b),
        q = E.cube(p, a.x, Math.min(2, a.depth)),
        o = packCube(q, a.x),
        h = half(a.x);
      o.de = r4(cubeErr(q, 'd') / h);
      o.dm = r4(cubeErr(q, 'd'));
      o.te = r4(cubeErr(q, a.r) / h);
      o.tm = r4(cubeErr(q, a.r));
      return o;
    },
    hint(a) {
      if (a.remaining) return remainingHints(P(a.b), a.remaining, a.x, a.depth);
      return { c: E.rank(P(a.b), a.d[0], a.d[1], a.x, a.depth).slice(0, 5).map(thin) };
    },
    odds(a) {
      const o = E.nply(P(a.b), a.depth == null ? 1 : a.depth, a.x);
      return { pr: Array.from(o, r4) };
    },
    replies(a) {
      // how each of the 36 replies turns out for the player who just moved
      const z = E.flip(P(a.b)),
        each = [],
        fx = E.flipCtx(a.x);
      E.nply(z, 1, fx, 0, each);
      const l = E.lin(a.x);
      return { r: each.map((e) => [e.a, e.b, r4(E.toEq(l, E.dead(l, E.inv(e.pr))))]) };
    },
    rollout(a) {
      const r = E.rollout(P(a.b), a.x, a.n, Math.random);
      return { pr: r.pr.map(r4), eq: r4(r.eq), mwc: r4(r.mwc), se: r4(r.se), n: r.n };
    },
    daily(a) {
      const old = Math.random;
      let s = a.seed;
      Math.random = () => {
        s = (s * 48271) % 2147483647;
        return s / 2147483647;
      };
      try {
        return T.puzzle(a);
      } finally {
        Math.random = old;
      }
    },
    puzzle(a) {
      // an instructive position: clear best play that a quick look tends to miss
      const x = { me: 5, op: 5, cube: 1, owner: 0, cubeOn: true, crawford: false, post: false },
        R = () => 1 + Math.floor(Math.random() * 6);
      for (let tries = 0; tries < 400; tries++) {
        let p = E.start();
        const n = 3 + Math.floor(Math.random() * (a.kind === 'late' ? 45 : 24));
        for (let i = 0; i < n; i++) {
          const c = E.cpuMove(p, R(), R(), x, { ply: 0, noise: 0.05 });
          p = E.flip(c.pos);
          if (E.cls(p) < 2) break;
        }
        if (E.cls(p) !== 3) continue;
        const d = [R(), R()],
          q = E.rank(p, d[0], d[1], x, 0);
        if (q.length < 6) continue;
        const g = q[0].eq - q[1].eq,
          bl = E.cube(p, x, 0).pr[0];
        if (g < 0.05 || g > 0.35 || bl < 0.2 || bl > 0.82) continue;
        const L = E.rank(p, d[0], d[1], x, 2);
        const gap = L[0].eq - L[1].eq;
        if (gap < 0.045) continue;
        return { b: S(p), d, x, c: L.slice(0, 4).map(thin) };
      }
      return null;
    },
  };
  const half = (x) => Math.max(1e-6, (E.mwcAfter(x, x.cube) - E.mwcAfter(x, -x.cube)) / 2);
  function packCube(q) {
    return {
      pr: q.pr.map(r4),
      nd: r4(q.eq.nd),
      dt: r4(q.eq.dt),
      dp: 1,
      mnd: r4(q.nd),
      mdt: r4(q.dt),
      mdp: r4(q.dp),
      can: q.can,
      take: q.take,
      dbl: q.dbl,
      tg: q.tooGood,
    };
  }
  return T;
}
