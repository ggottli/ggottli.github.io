/* Backgammon engine: rules, neural evaluation, search, cube and match equity.
   A position is an Int8Array(52): [0..25] side on roll, [26..51] opponent,
   each counted from its own side: 1..24 points, 25 bar, 0 borne off. */
function createEngine(assets) {
  const NF = 248;
  const ROLLS = [];
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= a; b++) ROLLS.push([a, b, a === b ? 1 : 2]);

  function start() {
    const p = new Int8Array(52);
    for (const o of [0, 26]) {
      p[o + 24] = 2;
      p[o + 13] = 5;
      p[o + 8] = 3;
      p[o + 6] = 5;
    }
    return p;
  }
  function flip(p, q) {
    q = q || new Int8Array(52);
    for (let i = 0; i < 26; i++) {
      const t = p[i];
      q[i] = p[26 + i];
      q[26 + i] = t;
    }
    return q;
  }
  const maxPt = (p, o) => {
    for (let i = 25; i > 0; i--) if (p[o + i]) return i;
    return 0;
  };
  const pips = (p, o) => {
    let s = 0;
    for (let i = 1; i < 26; i++) s += i * p[o + i];
    return s;
  };
  const hasContact = (p) => maxPt(p, 0) + maxPt(p, 26) >= 25;
  function cls(p) {
    if (p[0] >= 15 || p[26] >= 15) return 0;
    const a = maxPt(p, 0),
      b = maxPt(p, 26);
    return a + b >= 25 ? 3 : a <= 6 && b <= 6 ? 1 : 2;
  }

  /* ---------- move generation ---------- */
  // One checker step. Returns destination or -1.
  function dest(p, s, die, m) {
    if (!p[s]) return -1;
    if (p[25] && s !== 25) return -1;
    const t = s - die;
    if (t > 0) return p[26 + 25 - t] < 2 ? t : -1;
    if (m > 6) return -1;
    if (t < 0 && s !== m) return -1;
    return 0;
  }
  function makeGen() {
    const MAX = 4096,
      buf = new Int8Array(52 * MAX),
      mv = new Int8Array(12 * MAX),
      nm = new Int8Array(MAX);
    const h1 = new Int32Array(MAX),
      path = new Int8Array(12),
      dice = new Int8Array(4);
    const g = { buf, mv, nm, n: 0, best: 0 };
    let dbl = false;
    const p = new Int8Array(52);
    function emit(used) {
      if (used > g.best) {
        g.best = used;
        g.n = 0;
      }
      if (used !== g.best || g.n >= MAX) return;
      let h = 7;
      for (let i = 0; i < 52; i++) h = Math.imul(h ^ (p[i] + 3), 0x01000193) ^ (h >>> 13);
      outer: for (let k = 0; k < g.n; k++)
        if (h1[k] === h) {
          for (let i = 0, o = k * 52; i < 52; i++) if (buf[o + i] !== p[i]) continue outer;
          return;
        }
      const k = g.n++;
      h1[k] = h;
      buf.set(p, k * 52);
      nm[k] = used;
      for (let i = 0; i < used * 3; i++) mv[k * 12 + i] = path[i];
    }
    function rec(i, n, used, from) {
      let moved = false;
      if (i < n) {
        const die = dice[i],
          m = maxPt(p, 0);
        if (p[25]) {
          const t = 25 - die;
          if (p[51 - t] < 2) {
            moved = true;
            step(25, t, i, n, used);
          }
        } else
          for (let s = Math.min(m, from); s > 0; s--) {
            const t = dest(p, s, die, m);
            if (t < 0) continue;
            moved = true;
            step(s, t, i, n, used);
          }
      }
      if (!moved) emit(used);
    }
    function step(s, t, i, n, used) {
      p[s]--;
      p[t]++;
      let hit = 0;
      if (t && p[51 - t] === 1) {
        hit = 1;
        p[51 - t] = 0;
        p[51]++;
      }
      const k = used * 3;
      path[k] = s;
      path[k + 1] = t;
      path[k + 2] = hit;
      rec(i + 1, n, used + 1, dbl && s !== 25 ? s : 25);
      if (hit) {
        p[51 - t] = 1;
        p[51]--;
      }
      p[t]--;
      p[s]++;
    }
    g.gen = function (p0, a, b) {
      for (let i = 0; i < 52; i++) p[i] = p0[i];
      g.n = 0;
      g.best = 0;
      dbl = a === b;
      if (dbl) {
        dice.fill(a);
        rec(0, 4, 0, 25);
      } else {
        const hi = Math.max(a, b),
          lo = Math.min(a, b);
        dice[0] = hi;
        dice[1] = lo;
        rec(0, 2, 0, 25);
        const b1 = g.best;
        dice[0] = lo;
        dice[1] = hi;
        rec(0, 2, 0, 25);
        if (g.best === 1 && b1 === 1) {
          g.n = 0;
          g.best = 0;
          dice[0] = hi;
          rec(0, 1, 0, 25);
        }
      }
      return g.n;
    };
    g.pos = (k) => buf.slice(k * 52, k * 52 + 52);
    g.moves = (k) => {
      const r = [];
      for (let i = 0; i < nm[k]; i++)
        r.push([mv[k * 12 + i * 3], mv[k * 12 + i * 3 + 1], mv[k * 12 + i * 3 + 2]]);
      return r;
    };
    return g;
  }
  const gens = [makeGen(), makeGen(), makeGen(), makeGen()];

  function applyStep(p, s, t) {
    const q = p.slice();
    q[s]--;
    q[t]++;
    let hit = 0;
    if (t && q[51 - t] === 1) {
      q[51 - t] = 0;
      q[51]++;
      hit = 1;
    }
    return { pos: q, hit };
  }
  // Most dice that can still be played from here (dice: array of remaining dice)
  function maxUse(p, dice) {
    if (!dice.length) return 0;
    let best = 0;
    const m = maxPt(p, 0),
      seen = new Set();
    for (let i = 0; i < dice.length; i++) {
      if (seen.has(dice[i])) continue;
      seen.add(dice[i]);
      const rest = dice.slice(0, i).concat(dice.slice(i + 1));
      for (let s = p[25] ? 25 : m; s > 0; s--) {
        const t = dest(p, s, dice[i], m);
        if (t < 0) {
          if (p[25]) break;
          continue;
        }
        const u = 1 + maxUse(applyStep(p, s, t).pos, rest);
        if (u > best) best = u;
        if (best === dice.length) return best;
        if (p[25]) break;
      }
    }
    return best;
  }
  // Legal single steps, honouring "use both dice" and "use the larger die"
  function legalSteps(p, dice) {
    const need = maxUse(p, dice),
      out = [],
      m = maxPt(p, 0),
      seen = new Set();
    if (!need) return out;
    for (let i = 0; i < dice.length; i++) {
      if (seen.has(dice[i])) continue;
      seen.add(dice[i]);
      const rest = dice.slice(0, i).concat(dice.slice(i + 1));
      for (let s = m; s > 0; s--) {
        const t = dest(p, s, dice[i], m);
        if (t < 0) continue;
        const a = applyStep(p, s, t);
        if (1 + maxUse(a.pos, rest) === need)
          out.push({ from: s, to: t, die: dice[i], hit: a.hit, pos: a.pos, rest });
      }
    }
    if (need === 1 && dice.length === 2 && dice[0] !== dice[1]) {
      const hi = Math.max(dice[0], dice[1]);
      if (out.some((x) => x.die === hi)) return out.filter((x) => x.die === hi);
    }
    return out;
  }

  /* ---------- network ---------- */
  let nets = null,
    W2;
  function decode(b64) {
    const s = atob(b64),
      n = s.length,
      u = new Uint8Array(n);
    for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }
  function loadNets(a) {
    const load = (o) => {
      const H = o.H,
        q = new Int16Array(decode(o.w)),
        n1 = NF * H,
        w1 = new Float32Array(n1),
        b1 = new Float32Array(H),
        w2 = new Float32Array(5 * H),
        b2 = new Float32Array(5);
      let k = 0;
      for (let i = 0; i < n1; i++) w1[i] = q[k++] * o.s1;
      for (let i = 0; i < H; i++) b1[i] = q[k++] * o.s1;
      for (let i = 0; i < 5 * H; i++) w2[i] = q[k++] * o.s2;
      for (let i = 0; i < 5; i++) b2[i] = q[k++] * o.s2;
      return { H, w1, b1, w2, b2, h: new Float32Array(H) };
    };
    nets = { c: load(a.contact), r: load(a.race) };
  }
  if (assets && assets.nets) loadNets(assets.nets);

  /* ---------- exact bear-off table (built on first use) ---------- */
  const BT = 24,
    BN = 54264;
  let bo = null;
  const C = [];
  for (let n = 0; n < 24; n++) {
    C.push(new Int32Array(8));
    C[n][0] = 1;
    for (let k = 1; k < 8; k++) C[n][k] = n ? C[n - 1][k - 1] + C[n - 1][k] : 0;
  }
  function boIdx(p, o) {
    let idx = 0,
      s = 0;
    for (let i = 1; i <= 6; i++) {
      s += p[o + i];
      idx += C[s + i - 1][i];
    }
    return idx;
  }
  function buildBO() {
    if (bo) return;
    bo = new Float32Array(BN * BT);
    const mean = new Float32Array(BN),
      pip = new Int16Array(BN),
      order = new Int32Array(BN),
      all = new Int8Array(BN * 7);
    const a = new Int8Array(7);
    for (let i = 0; i < BN; i++) {
      let idx = i,
        prev = -1;
      const s = [0, 0, 0, 0, 0, 0, 0];
      for (let j = 6; j >= 1; j--) {
        let k = j - 1;
        while (k + 1 < 24 && C[k + 1][j] <= idx) k++;
        idx -= C[k][j];
        s[j] = k - j + 1;
      }
      let pp = 0;
      for (let j = 1; j <= 6; j++) {
        const c = s[j] - s[j - 1];
        all[i * 7 + j] = c;
        pp += j * c;
      }
      pip[i] = pp;
    }
    const cnt = new Int32Array(92);
    for (let i = 0; i < BN; i++) cnt[pip[i] + 1]++;
    for (let i = 1; i < 92; i++) cnt[i] += cnt[i - 1];
    for (let i = 0; i < BN; i++) order[cnt[pip[i]]++] = i;
    bo[order[0] * BT] = 1;
    const d = [0, 0, 0, 0];
    let bi, bm;
    const rec = (k, n) => {
      let m = 6;
      while (m && !a[m]) m--;
      if (k === n || !m) {
        const x = boIdx(a, 0);
        if (mean[x] < bm) {
          bm = mean[x];
          bi = x;
        }
        return;
      }
      let mv = false;
      for (let s = m; s; s--)
        if (a[s]) {
          let t = s - d[k];
          if (t < 0) {
            if (s !== m) continue;
            t = 0;
          }
          mv = true;
          a[s]--;
          if (t) a[t]++;
          rec(k + 1, n);
          a[s]++;
          if (t) a[t]--;
        }
      if (!mv) rec(k + 1, n);
    };
    for (let q = 1; q < BN; q++) {
      const i = order[q],
        D = i * BT;
      for (let j = 1; j <= 6; j++) a[j] = all[i * 7 + j];
      for (const [x, y, w] of ROLLS) {
        bm = 1e9;
        bi = -1;
        if (x === y) {
          d.fill(x);
          rec(0, 4);
        } else {
          d[0] = x;
          d[1] = y;
          rec(0, 2);
          d[0] = y;
          d[1] = x;
          rec(0, 2);
        }
        const S = bi * BT,
          ww = w / 36;
        for (let t = 0; t + 1 < BT; t++) bo[D + t + 1] += ww * bo[S + t];
      }
      let m = 0;
      for (let t = 0; t < BT; t++) m += t * bo[D + t];
      mean[i] = m;
    }
  }

  /* ---------- features (must match the trainer exactly) ---------- */
  let nf = 0;
  const fi = new Int16Array(NF + 8),
    fv = new Float32Array(NF + 8);
  const add = (i, x) => {
    if (x !== 0) {
      fi[nf] = i;
      fv[nf++] = x;
    }
  };
  const FULL = 0x1fffffe,
    so = new Float32Array(4),
    pc = new Int32Array(2),
    occ = new Int32Array(2),
    pts = new Int32Array(2);
  function rev(x) {
    let r = 0;
    for (let i = 1; i < 25; i++) if ((x >> i) & 1) r |= 1 << (25 - i);
    return r;
  }
  // Rolls (of 36) with which A hits B; everything in A's coordinates
  function shots(oc, bar, blk, blots, o, list) {
    let hit = 0,
      hit2 = 0,
      pip = 0,
      dance = 0;
    const body = oc & FULL,
      open = ~blk & FULL;
    for (let k = 0; k < 21; k++) {
      const r = ROLLS[k],
        a = r[0],
        b = r[1],
        w = r[2];
      let H = 0,
        dn = false;
      if (a !== b) {
        if (!bar) {
          const x = (body >> a) & open,
            y = (body >> b) & open;
          H = x | y | (((x >> b) | (y >> a)) & open);
        } else {
          const e1 = (1 << (25 - a)) & open,
            e2 = (1 << (25 - b)) & open;
          if (!(e1 | e2)) {
            dance += w;
            dn = true;
          } else {
            H = e1 | e2;
            if (bar === 1) {
              if (e1) H |= ((body | e1) >> b) & open;
              if (e2) H |= ((body | e2) >> a) & open;
            }
          }
        }
      } else {
        let n = 4,
          S = body;
        if (bar) {
          const e = (1 << (25 - a)) & open;
          if (!e) {
            dance += w;
            dn = true;
          } else {
            H = e;
            n = Math.max(0, 4 - bar);
            S |= e;
          }
        }
        if (!dn) {
          let c = S;
          for (let j = 0; j < n; j++) {
            c = (c >> a) & open;
            H |= c;
          }
        }
      }
      H &= blots;
      if (list) list.push(dn ? 'dance' : H ? 'hit' : '');
      if (H) {
        hit += w;
        if (H & (H - 1)) hit2 += w;
        pip += w * (31 - Math.clz32(H));
      }
    }
    o[0] = hit / 36;
    o[1] = hit2 / 36;
    o[2] = pip / (36 * 12);
    o[3] = dance / 36;
  }
  let e0 = 0,
    e1 = 0;
  function escape(r, blk) {
    let mv = 0,
      big = 0;
    const ok = (x) => x <= 0 || !((blk >> x) & 1);
    for (let k = 0; k < 21; k++) {
      const a = ROLLS[k][0],
        b = ROLLS[k][1],
        w = ROLLS[k][2];
      let m = 0;
      if (a !== b) {
        if (ok(r - a)) {
          m = a;
          if (ok(r - a - b)) m = a + b;
        }
        if (ok(r - b)) {
          if (b > m) m = b;
          if (ok(r - a - b)) m = a + b;
        }
      } else for (let j = 1; j <= 4 && ok(r - a * j); j++) m = a * j;
      mv += w * m;
      if (m > 6) big += w;
    }
    e0 = mv / (36 * 8.17);
    e1 = big / 17;
  }
  function features(p) {
    nf = 0;
    let mx0 = 0,
      mx1 = 0;
    for (let s = 0; s < 2; s++) {
      const o = s * 26,
        b = s * 96;
      let pp = 0,
        oc = 0,
        pt = 0;
      for (let i = 1; i < 25; i++) {
        const c = p[o + i];
        if (!c) continue;
        const k = b + (i - 1) * 4;
        oc |= 1 << i;
        if (c === 1) add(k, 1);
        else {
          pt |= 1 << i;
          add(k + 1, 1);
          if (c > 2) add(k + 2, 1);
          if (c > 3) add(k + 3, (c - 3) * 0.5);
        }
        pp += i * c;
        if (s) mx1 = i;
        else mx0 = i;
      }
      const bar = p[o + 25];
      if (bar) {
        pp += 25 * bar;
        oc |= 1 << 25;
        if (s) mx1 = 25;
        else mx0 = 25;
      }
      pc[s] = pp;
      occ[s] = oc;
      pts[s] = pt;
    }
    const con = mx0 + mx1 >= 25;
    for (let s = 0; s < 2; s++) {
      const a = s * 26,
        z = 26 - a,
        k = 192 + s * 28,
        bar = p[a + 25],
        off = p[a];
      if (bar) {
        add(k, 1);
        if (bar > 1) add(k + 1, (bar - 1) * 0.5);
      }
      add(k + 2, Math.min(off, 5) / 5);
      if (off > 5) add(k + 3, Math.min(off - 5, 5) / 5);
      if (off > 10) add(k + 4, (off - 10) / 5);
      add(k + 5, pc[s] / 100);
      add(k + 6, Math.max(-1.5, Math.min(1.5, (pc[1 - s] - pc[s]) / 40)));
      const mx = s ? mx1 : mx0,
        mz = s ? mx0 : mx1;
      add(k + 7, mx / 12);
      let home = 0,
        hp = 0,
        back = 0;
      for (let i = 1; i <= 6; i++) {
        home += p[a + i];
        if (p[a + i] > 1) hp++;
      }
      for (let i = 19; i <= 25; i++) back += p[a + i];
      add(k + 8, (home + off) / 15);
      add(k + 9, hp / 3);
      if (!con) continue;
      add(k + 10, back / 4);
      const zblk = rev(pts[1 - s]),
        zbl = rev(occ[1 - s] & ~pts[1 - s] & FULL);
      shots(occ[s], bar, zblk, zbl, so);
      add(k + 11, so[0]);
      add(k + 12, so[1]);
      add(k + 13, so[2]);
      add(k + 14, so[3]);
      escape(mx, zblk);
      add(k + 15, e0);
      add(k + 16, e1);
      let run = 0,
        br = 0,
        bp = 0;
      for (let i = 1; i < 25; i++) {
        if (p[a + i] > 1) {
          run++;
          if (run >= br) {
            br = run;
            bp = i;
          }
        } else run = 0;
      }
      if (br >= 4) add(k + 17, (br - 3) / 3);
      if (br >= 3) {
        let zb = 0;
        for (let i = 25 - bp + br; i <= 25; i++) if (i > 0) zb += p[z + i];
        add(k + 18, ((zb / 3) * (br - 2)) / 3);
      }
      let tim = 0;
      for (let i = 7; i < 25; i++) tim += p[a + i] * (i - 6);
      if (mx > 18) tim -= p[a + mx] * (mx - 6);
      add(k + 19, Math.max(0, tim) / 50);
      let an = 0,
        be = 0;
      for (let i = 19; i <= 24; i++)
        if (p[a + i] > 1) {
          an++;
          be = Math.max(be, 25 - i);
        }
      add(k + 20, an / 2);
      add(k + 21, be / 5);
      let bl = 0,
        bh = 0,
        st = 0;
      for (let i = 1; i < 25; i++) {
        if (p[a + i] === 1) {
          bl++;
          bh += 25 - i;
        }
        if (p[a + i] > 4) st += p[a + i] - 4;
      }
      add(k + 22, bl / 4);
      add(k + 23, bh / 40);
      add(k + 24, st / 4);
      add(k + 25, (p[a + 1] + p[a + 2]) / 4);
      const zr = 25 - mz;
      let bk = 0;
      for (let i = zr + 1; i <= zr + 6 && i < 25; i++) if (i > 0 && p[a + i] > 1) bk++;
      add(k + 26, bk / 4);
      add(k + 27, ((p[z + 25] ? 1 : 0) * hp) / 4);
    }
  }
  function forward(N, o) {
    const H = N.H,
      h = N.h,
      w1 = N.w1,
      w2 = N.w2;
    h.set(N.b1);
    let k = 0;
    for (; k + 3 < nf; k += 4) {
      const a = fi[k] * H,
        b = fi[k + 1] * H,
        c = fi[k + 2] * H,
        d = fi[k + 3] * H,
        va = fv[k],
        vb = fv[k + 1],
        vc = fv[k + 2],
        vd = fv[k + 3];
      for (let j = 0; j < H; j++) h[j] += va * w1[a + j] + vb * w1[b + j] + vc * w1[c + j] + vd * w1[d + j];
    }
    for (; k < nf; k++) {
      const a = fi[k] * H,
        v = fv[k];
      for (let j = 0; j < H; j++) h[j] += v * w1[a + j];
    }
    let s0 = N.b2[0],
      s1 = N.b2[1],
      s2 = N.b2[2],
      s3 = N.b2[3],
      s4 = N.b2[4];
    const H2 = 2 * H,
      H3 = 3 * H,
      H4 = 4 * H;
    for (let j = 0; j < H; j++) {
      const x = h[j],
        y = x / (1 + (x < 0 ? -x : x));
      s0 += w2[j] * y;
      s1 += w2[H + j] * y;
      s2 += w2[H2 + j] * y;
      s3 += w2[H3 + j] * y;
      s4 += w2[H4 + j] * y;
    }
    o[0] = 1 / (1 + Math.exp(-s0));
    o[1] = 1 / (1 + Math.exp(-s1));
    o[2] = 1 / (1 + Math.exp(-s2));
    o[3] = 1 / (1 + Math.exp(-s3));
    o[4] = 1 / (1 + Math.exp(-s4));
  }
  // Outcome probabilities for the side on roll: [win, win gammon, win backgammon, lose gammon, lose backgammon]
  function evalPos(p, o) {
    const c = cls(p);
    if (c === 0) {
      const w = p[0] >= 15,
        l = w ? 26 : 0,
        g = p[l] === 0;
      let b = false;
      if (g) for (let i = 19; i <= 25; i++) if (p[l + i]) b = true;
      o[0] = w ? 1 : 0;
      o[1] = w && g ? 1 : 0;
      o[2] = w && b ? 1 : 0;
      o[3] = !w && g ? 1 : 0;
      o[4] = !w && b ? 1 : 0;
      return 0;
    }
    if (c === 1) {
      if (!bo) buildBO();
      const A = boIdx(p, 0) * BT,
        B = boIdx(p, 26) * BT;
      let w = 0,
        cb = 1;
      for (let t = 0; t < BT; t++) {
        w += bo[A + t] * cb;
        cb -= bo[B + t];
      }
      o[0] = Math.min(1, w);
      o[1] = p[26] ? 0 : bo[A + 1];
      o[2] = o[3] = o[4] = 0;
      return 1;
    }
    features(p);
    forward(c === 3 ? nets.c : nets.r, o);
    if (p[26]) o[1] = o[2] = 0;
    if (p[0]) o[3] = o[4] = 0;
    if (c === 2) {
      if (maxPt(p, 26) < 19) o[2] = 0;
      if (maxPt(p, 0) < 19) o[4] = 0;
    }
    if (o[1] > o[0]) o[1] = o[0];
    if (o[2] > o[1]) o[2] = o[1];
    const l = 1 - o[0];
    if (o[3] > l) o[3] = l;
    if (o[4] > o[3]) o[4] = o[3];
    return c;
  }
  const inv = (o) => [1 - o[0], o[3], o[4], o[1], o[2]];

  /* ---------- match equity ---------- */
  const MET = assets && assets.met;
  // ctx: {me, op: points still needed, cube, owner: 0 centred | 1 me | -1 opponent, crawford, post, cubeOn}
  function mwcAfter(ctx, pts) {
    // pts > 0: I win that many
    const a = ctx.me - Math.max(0, pts),
      b = ctx.op - Math.max(0, -pts);
    if (a <= 0) return 1;
    if (b <= 0) return 0;
    if (ctx.crawford || ctx.post) {
      if (b === 1 && a >= 1) return MET.post[a - 1];
      if (a === 1) return 1 - MET.post[b - 1];
    }
    return MET.pre[a - 1][b - 1];
  }
  const flipCtx = (c) => Object.assign({}, c, { me: c.op, op: c.me, owner: -c.owner });
  function lin(ctx) {
    // dead-cube match winning chance as a linear function of the outcome probabilities
    const c = ctx.cube,
      W1 = mwcAfter(ctx, c),
      W2 = mwcAfter(ctx, 2 * c),
      W3 = mwcAfter(ctx, 3 * c),
      L1 = mwcAfter(ctx, -c),
      L2 = mwcAfter(ctx, -2 * c),
      L3 = mwcAfter(ctx, -3 * c);
    return [L1, W1 - L1, W2 - W1, W3 - W2, L2 - L1, L3 - L2, (W1 + L1) / 2, Math.max(1e-6, (W1 - L1) / 2)];
  }
  const dead = (l, o) => l[0] + o[0] * l[1] + o[1] * l[2] + o[2] * l[3] + o[3] * l[4] + o[4] * l[5];
  const toEq = (l, m) => (m - l[6]) / l[7];
  function cubeModel(ctx, o) {
    const w = Math.max(1e-6, o[0]),
      l = Math.max(1e-6, 1 - o[0]),
      g1 = o[1] / w,
      g2 = o[2] / w,
      h1 = o[3] / l,
      h2 = o[4] / l;
    const M = (n) => mwcAfter(ctx, n);
    const W = (c) => (1 - g1) * M(c) + (g1 - g2) * M(2 * c) + g2 * M(3 * c),
      L = (c) => (1 - h1) * M(-c) + (h1 - h2) * M(-2 * c) + h2 * M(-3 * c);
    // my winning chance at which the other side should just pass
    function cash(me, c) {
      if ((me ? ctx.me : ctx.op) <= c || c >= 64) return null;
      const d = 2 * c,
        r = cash(!me, d);
      if (me) {
        const x0 = r === null ? 0 : r,
          y0 = r === null ? L(d) : M(-d),
          y1 = W(d),
          t = M(c);
        if (y1 - y0 < 1e-9) return 1;
        return Math.min(1, Math.max(0, x0 + ((t - y0) / (y1 - y0)) * (1 - x0)));
      }
      const x1 = r === null ? 1 : r,
        y1 = r === null ? W(d) : M(d),
        y0 = L(d),
        t = M(-c);
      if (y1 - y0 < 1e-9) return 0;
      return Math.min(1, Math.max(0, ((t - y0) / (y1 - y0)) * x1));
    }
    return function value(c, owner, x) {
      const p = o[0],
        dv = p * W(c) + (1 - p) * L(c);
      if (ctx.crawford || !ctx.cubeOn) return dv;
      if (owner !== 1 && ctx.me <= c && ctx.op > c) return Math.max(M(-c), p * W(2 * c) + (1 - p) * L(2 * c)); // they redouble for free
      const lo = owner === 1 ? null : cash(false, c),
        hi = owner === -1 ? null : cash(true, c);
      const X = [0],
        Y = [L(c)];
      if (lo !== null && lo > 0) {
        X.push(lo);
        Y.push(M(-c));
      }
      if (hi !== null && hi < 1 && hi > X[X.length - 1]) {
        X.push(hi);
        Y.push(M(c));
      }
      X.push(1);
      Y.push(W(c));
      let i = 1;
      while (i < X.length - 1 && p > X[i]) i++;
      const lv = Y[i - 1] + ((Y[i] - Y[i - 1]) * (p - X[i - 1])) / Math.max(1e-9, X[i] - X[i - 1]);
      return (1 - x) * dv + x * lv;
    };
  }
  const effic = (p, c) => (c === 3 ? 0.68 : Math.min(0.7, Math.max(0.6, 0.55 + 0.00125 * pips(p, 0))));
  // cubeful match winning chance for side with probabilities o
  function cubeful(p, ctx, o) {
    const c = cls(p);
    if (c === 0) return dead(lin(ctx), o);
    return cubeModel(ctx, o)(ctx.cube, ctx.owner, effic(p, c));
  }

  /* ---------- search ---------- */
  const tq = new Float64Array(5);
  function best0(g, p, a, b, l, o) {
    // l: linear weights for the mover; fills o with mover-view probabilities
    const n = g.gen(p, a, b),
      z = z0;
    let be = -9,
      bi = 0;
    for (let k = 0; k < n; k++) {
      const q = k * 52,
        B = g.buf;
      for (let i = 0; i < 26; i++) {
        z[i] = B[q + 26 + i];
        z[26 + i] = B[q + i];
      }
      evalPos(z, tq);
      const a0 = 1 - tq[0],
        e = a0 * l[1] + tq[3] * l[2] + tq[4] * l[3] + tq[1] * l[4] + tq[2] * l[5];
      if (e > be) {
        be = e;
        bi = k;
        o[0] = a0;
        o[1] = tq[3];
        o[2] = tq[4];
        o[3] = tq[1];
        o[4] = tq[2];
      }
    }
    return bi;
  }
  const z0 = new Int8Array(52);
  function nply(p, d, ctx, lv, each) {
    // averaged probabilities for the side on roll
    const o = new Float64Array(5);
    if (d === 0 || cls(p) === 0) {
      evalPos(p, o);
      return o;
    }
    const l = lin(ctx),
      g = gens[lv || 0],
      q = new Float64Array(5);
    for (const [a, b, w] of ROLLS) {
      const k = best0(g, p, a, b, l, q);
      let r = q;
      if (d > 1) {
        const z = flip(g.pos(k));
        r = inv(nply(z, d - 1, flipCtx(ctx), (lv || 0) + 1));
      }
      if (each) each.push({ a, b, w, pr: Array.from(r) });
      for (let i = 0; i < 5; i++) o[i] += (r[i] * w) / 36;
    }
    return o;
  }
  // Rank candidate plays. depth 0..2, returns best first with match winning chance and normalised equity
  function rank(p, a, b, ctx, depth, keep) {
    const g = makeGenLazy();
    g.gen(p, a, b);
    const l = lin(ctx),
      list = [],
      fc = flipCtx(ctx);
    const score = (c, d) => {
      const z = flip(c.pos),
        o = inv(nply(z, d, fc, 1));
      c.pr = o;
      c.mwc = 1 - cubeful(z, fc, inv(o));
      c.eq = toEq(l, c.mwc);
      c.ply = d;
    };
    for (let k = 0; k < g.n; k++) {
      const c = { mv: g.moves(k), pos: g.pos(k) };
      score(c, 0);
      list.push(c);
    }
    const by = (x, y) => y.ply - x.ply || y.eq - x.eq;
    list.sort(by);
    const forced = list.length < 2;
    if (depth >= 1) {
      const n = forced ? 1 : Math.min(list.length, 10);
      for (let i = 0; i < n; i++) if (i < 4 || list[0].eq - list[i].eq < 0.3) score(list[i], 1);
      list.sort(by);
    }
    if (depth >= 2 && !forced && list[1].eq > list[0].eq - 0.1) {
      for (let i = 0; i < Math.min(4, list.length); i++)
        if (list[i].ply === 1 && list[i].eq > list[0].eq - 0.1) list[i].t = 1;
      for (const c of list)
        if (c.t) {
          score(c, 2);
          delete c.t;
        }
      list.sort(by);
    }
    // Make lower-depth entries comparable with the entries searched deeper
    for (let i = 1; i < list.length; i++)
      if (list[i].eq > list[i - 1].eq) {
        list[i].eq = list[i - 1].eq;
        list[i].mwc = list[i - 1].mwc;
      }
    return keep ? list.slice(0, keep) : list;
  }
  let lazy;
  const makeGenLazy = () => lazy || (lazy = makeGen());
  // Score one particular resulting position at the same depth as the leaders
  function scoreMove(p, posAfter, ctx, depth) {
    const l = lin(ctx),
      fc = flipCtx(ctx),
      z = flip(posAfter),
      o = inv(nply(z, depth, fc, 1)),
      m = 1 - cubeful(z, fc, inv(o));
    return { pr: o, mwc: m, eq: toEq(l, m), ply: depth };
  }
  function canDouble(ctx) {
    return ctx.cubeOn && !ctx.crawford && ctx.owner !== -1 && ctx.me > ctx.cube && ctx.cube < 64;
  }
  function cube(p, ctx, depth) {
    // decision for side on roll, before rolling
    const o = Array.from(nply(p, depth, ctx, 0)),
      l = lin(ctx),
      v = cubeModel(ctx, o),
      x = effic(p, cls(p));
    const nd = v(ctx.cube, ctx.owner, x),
      dt = v(2 * ctx.cube, -1, x),
      dp = mwcAfter(ctx, ctx.cube);
    const can = canDouble(ctx),
      take = dt <= dp + 1e-9,
      dbl = can && Math.min(dt, dp) > nd + 1e-9;
    return {
      pr: o,
      nd,
      dt,
      dp,
      eq: { nd: toEq(l, nd), dt: toEq(l, dt), dp: 1 },
      can,
      take,
      dbl,
      tooGood: can && !dbl && nd > dp && dt > dp,
    };
  }
  function luck(p, a, b, ctx) {
    // equity gained by this roll compared with the average roll
    const l = lin(ctx),
      q = new Float64Array(5);
    let avg = 0,
      got = 0;
    const all = [];
    for (const [x, y, w] of ROLLS) {
      best0(gens[0], p, x, y, l, q);
      const m = dead(l, q);
      avg += (m * w) / 36;
      all.push([x, y, m]);
      if (x === Math.max(a, b) && y === Math.min(a, b)) got = m;
    }
    return { mwc: got - avg, eq: (got - avg) / l[7], all: all.map((r) => [r[0], r[1], r[2] - avg]) };
  }
  // Full-game rollouts from the position after a play. Returns mover-view probabilities.
  function rollout(posAfter, ctx, n, rnd) {
    const s = [0, 0, 0, 0, 0],
      fc = flipCtx(ctx),
      q = new Float64Array(5),
      l1 = lin(ctx),
      l2 = lin(fc);
    let s2 = 0;
    for (let i = 0; i < n; i++) {
      let p = flip(posAfter),
        side = 1,
        first = true,
        o;
      for (let t = 0; t < 400; t++) {
        const c = cls(p);
        if (c <= 1) {
          o = new Float64Array(5);
          evalPos(p, o);
          break;
        }
        let a, b;
        if (first) {
          const k = (i * 7) % 36;
          a = 1 + Math.floor(k / 6);
          b = 1 + (k % 6);
          first = false;
        } else {
          a = 1 + Math.floor(rnd() * 6);
          b = 1 + Math.floor(rnd() * 6);
        }
        const k = best0(gens[0], p, a, b, side ? l2 : l1, q);
        p = flip(gens[0].pos(k));
        side ^= 1;
      }
      if (side) o = inv(o);
      for (let k = 0; k < 5; k++) s[k] += o[k];
      const m = dead(l1, o);
      s2 += m * m;
    }
    const pr = s.map((x) => x / n),
      m = dead(l1, pr);
    return { pr, mwc: m, eq: toEq(l1, m), se: Math.sqrt(Math.max(0, s2 / n - m * m) / n) / l1[7], n };
  }

  /* ---------- opponents ---------- */
  function gauss() {
    let u = 0;
    while (!u) u = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * Math.random());
  }
  function cpuMove(p, a, b, ctx, lvl) {
    const L = rank(p, a, b, ctx, lvl.ply);
    if (L.length === 1) return L[0];
    if (!lvl.noise && !lvl.style) return L[0];
    const base = pips(p, 26);
    let be = -99,
      r = L[0];
    for (const c of L) {
      let e = c.eq + gauss() * lvl.noise;
      const s = lvl.style || {};
      if (s.hit) e += s.hit * c.mv.reduce((n, m) => n + m[2], 0);
      if (s.blot) {
        let k = 0;
        for (let i = 1; i < 25; i++) if (c.pos[i] === 1) k++;
        e += s.blot * k;
      }
      if (s.run) {
        let k = 0;
        for (let i = 19; i <= 25; i++) k += c.pos[i];
        e -= s.run * k;
      }
      if (s.point) {
        let k = 0;
        for (let i = 4; i <= 8; i++) if (c.pos[i] > 1) k++;
        e += s.point * k;
      }
      if (e > be) {
        be = e;
        r = c;
      }
    }
    return r;
  }

  return {
    start,
    flip,
    pips,
    maxPt,
    cls,
    hasContact,
    dest,
    applyStep,
    maxUse,
    legalSteps,
    makeGen,
    evalPos,
    inv,
    features: (p) => {
      features(p);
      return [Array.from(fi.slice(0, nf)), Array.from(fv.slice(0, nf))];
    },
    nply,
    rank,
    scoreMove,
    canDouble,
    cube,
    cubeful,
    luck,
    rollout,
    lin,
    dead,
    toEq,
    mwcAfter,
    flipCtx,
    cpuMove,
    buildBO,
    shots,
    rev,
    ROLLS,
    FULL,
  };
}
if (typeof module !== 'undefined') module.exports = createEngine;

function nextCrawford(state, length, score) {
  if (state === 1) return 2;
  return !state && length > 1 && score === length - 1 ? 1 : state;
}
