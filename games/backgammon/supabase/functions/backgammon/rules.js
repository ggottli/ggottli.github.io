// Generated from engine.js by node tools/rules.mjs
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
  function dest(p, s, die, m) {
    if (!p[s]) return -1;
    if (p[25] && s !== 25) return -1;
    const t = s - die;
    if (t > 0) return p[26 + 25 - t] < 2 ? t : -1;
    if (m > 6) return -1;
    if (t < 0 && s !== m) return -1;
    return 0;
  }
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
  const maxPt = (p, o) => {
    for (let i = 25; i > 0; i--) if (p[o + i]) return i;
    return 0;
  };

export {start,flip,legalSteps};
