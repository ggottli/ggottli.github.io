/* ---------- plain-language coaching ---------- */
const CONCEPTS = {
  hit: [
    'Hitting for tempo',
    'A hit sends a checker back to the start and makes your opponent spend half a roll coming in. Even a loose hit can be right when it stops them making a point or escaping.',
  ],
  safe: [
    'Counting shots',
    'Before leaving a blot, count the rolls out of 36 that hit it. Direct shots (6 pips or fewer away) are hit 11 to 17 times in 36. Beyond 6 pips it drops to 1 to 6. Risk is cheap early, and expensive when they own a strong home board.',
  ],
  point: [
    'Making points that matter',
    'Your 5-point, 4-point and bar-point (7) are worth the most. They block sixes and make entering from the bar hard. Points behind your opponent block nothing.',
  ],
  prime: [
    'Building a prime',
    'Points in a row form a wall. A checker behind six in a row cannot escape at all, and four or five in a row is already hard to pass. Aim for points that touch each other, without gaps.',
  ],
  anchor: [
    'Holding an anchor',
    'Two checkers together in their home board give you a safe place to land. You can never be shut out, so you can take more risks elsewhere. Their 5-point (your 20) is the best one.',
  ],
  escape: [
    'Getting the back checkers moving',
    'Your two back checkers are the hardest to bring home. Move them while the wall in front is still short, since it only gets harder.',
  ],
  race: [
    'Knowing when to race',
    'Ahead in pips, simplify: break contact and run. Behind in pips, keep contact and wait for a shot. The pip count tells you which game you are playing.',
  ],
  stack: [
    'Spreading your checkers',
    "Six checkers on one point do one checker's work. Spread them as builders six pips or fewer from the points you want next.",
  ],
  gammon: [
    'Playing for the gammon',
    'A gammon counts double. When their checkers are scattered and your board is strong, attacking can be worth more than playing safe.',
  ],
  board: [
    'Keeping your home board',
    'A strong home board makes every hit hurt. Breaking it early gives your opponent easy entry, so spend spare pips elsewhere first.',
  ],
  bear: [
    'Bearing off cleanly',
    'With no contact left, take checkers off whenever you can. If you cannot, fill empty points so that no pips are wasted later.',
  ],
  bearin: [
    'Clearing from the back',
    'With contact left in the bear-in, clear your farthest point first and keep an even number on the points that remain. Gaps and odd checkers leave shots.',
  ],
  cube: [
    'Using the doubling cube',
    'Double when you are winning clearly but they can still take. Take when you would win about one game in four, or a bit more if you may lose a gammon.',
  ],
};
function pointName(n) {
  return n === 25
    ? 'the bar'
    : n === 0
      ? 'off'
      : n === 7
        ? 'your bar-point'
        : n === 13
          ? 'your midpoint'
          : n === 18
            ? 'their bar-point'
            : n > 18
              ? `their ${25 - n}-point`
              : `your ${n}-point`;
}
function facts(E, p0, q) {
  // p0 before, q after, both from the mover's side
  const z = E.flip(q),
    f = { q };
  let occ = 0,
    blk = 0,
    bl = 0;
  for (let i = 1; i < 26; i++) if (z[i]) occ |= 1 << i;
  for (let i = 1; i < 25; i++) {
    if (q[i] > 1) blk |= 1 << i;
    if (q[i] === 1) bl |= 1 << i;
  }
  const o = [0, 0, 0, 0];
  f.list = [];
  E.shots(occ, z[25], E.rev(blk), E.rev(bl), o, f.list);
  f.shots = Math.round(o[0] * 36);
  f.dance = Math.round(o[3] * 36);
  f.contact = E.hasContact(q);
  if (!f.contact) f.shots = 0;
  f.hits = q[51] - p0[51];
  f.bar = q[51];
  f.made = [];
  f.broke = [];
  f.home = 0;
  f.stack = 0;
  f.blots = [];
  f.back = 0;
  f.deep = q[1] + q[2];
  f.off = q[0];
  for (let i = 1; i < 25; i++) {
    if (q[i] > 1 && p0[i] < 2) f.made.push(i);
    if (q[i] < 2 && p0[i] > 1) f.broke.push(i);
    if (i < 7 && q[i] > 1) f.home++;
    if (q[i] > 4) f.stack += q[i] - 4;
    if (q[i] === 1) f.blots.push(i);
  }
  for (let i = 19; i < 26; i++) f.back += q[i];
  f.anchor = 0;
  for (let i = 19; i < 25; i++) if (q[i] > 1) f.anchor = i;
  let run = 0;
  f.prime = 0;
  for (let i = 1; i < 25; i++) {
    run = q[i] > 1 ? run + 1 : 0;
    if (run > f.prime) f.prime = run;
  }
  f.pips = E.pips(q, 0);
  f.opips = E.pips(q, 26);
  f.rear = E.maxPt(q, 0);
  f.gaps = 0;
  for (let i = 1; i < 7; i++) if (!q[i]) f.gaps++;
  f.hblot = f.blots.filter((i) => i < 7).length;
  return f;
}
function plan(E, p) {
  // what kind of game this is, for the side on roll
  const f = facts(E, p, p),
    a = f.pips,
    b = f.opips;
  if (!f.contact)
    return p[0] || f.rear <= 6
      ? ['Bear-off', 'No contact left. Get checkers off quickly and waste nothing.']
      : [
          'Race',
          a <= b
            ? `You lead by ${b - a}. Bring everyone home by the shortest route.`
            : `You trail by ${a - b}. You need the bigger rolls now.`,
        ];
  let anc = 0;
  for (let i = 19; i < 25; i++) if (p[i] > 1) anc++;
  const zf = facts(E, E.flip(p), E.flip(p));
  if (p[25]) return ['On the bar', 'Enter first. Then look for a return shot or an anchor.'];
  if (anc > 1 && a > b + 30)
    return [
      'Back game',
      'You hold two points in their board. Keep your own board intact and wait for the late shot.',
    ];
  if (p[51] || (zf.hblot === 0 && zf.back - (zf.anchor ? 2 : 0) > 0 && f.home >= 3 && !zf.anchor))
    return [
      'Attack',
      'They have loose checkers in your board. Hit, cover and close points before they settle.',
    ];
  if (f.prime >= 4 && zf.back)
    return ['Priming', 'You have a wall. Extend it, keep their checkers behind it and bring spares up.'];
  if (f.anchor && f.back <= 3 && a > b + 8)
    return ['Holding game', 'You trail but own an anchor. Sit tight, keep your board and wait for a shot.'];
  if (f.back === 0) return ['Coming home', 'Your back checkers are out. Get past the last contact safely.'];
  if (a < b - 15)
    return ['Leading the race', 'You are ahead. Escape, avoid needless shots and break contact.'];
  return ['Development', 'Make your best points, bring builders down and free your back checkers.'];
}
function explain(E, b0, best, mine) {
  // why the best play beats the one made
  const p0 = Int8Array.from(b0, (c) => parseInt(c, 36)),
    A = facts(
      E,
      p0,
      Int8Array.from(best.b, (c) => parseInt(c, 36)),
    ),
    B = facts(
      E,
      p0,
      Int8Array.from(mine.b, (c) => parseInt(c, 36)),
    ),
    out = [];
  const add = (w, id, t) => out.push({ w, id, t });
  const s = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const gA = best.pr[1],
    gB = mine.pr[1],
    lA = best.pr[3],
    lB = mine.pr[3];
  if (!A.contact && !B.contact) {
    if (A.off > B.off)
      add(
        9,
        'bear',
        `The best play takes ${s(A.off, 'checker')} off in total, against ${B.off} with yours. In a pure race, checkers off come first.`,
      );
    else if (A.gaps < B.gaps)
      add(
        7,
        'bear',
        'The best play fills an empty point in your home board, so fewer pips are wasted on later rolls.',
      );
    else if (A.stack + A.deep < B.stack + B.deep)
      add(
        6,
        'bear',
        'The best play spreads your checkers more evenly. Yours stacks them low, which wastes pips later.',
      );
    else
      add(
        5,
        'race',
        'Both plays use the same pips, but the best one leaves a smoother spread, so more of your next rolls work fully.',
      );
  } else {
    if (A.hits > B.hits)
      add(
        9,
        'hit',
        `The best play hits${A.hits > 1 ? ' two checkers' : ''} and yours does not. They lose ${B.opips !== A.opips ? A.opips - B.opips + ' pips and ' : ''}half their next roll coming in${A.dance ? `, and ${A.dance} of 36 rolls stay out completely` : ''}.`,
      );
    if (A.hits < B.hits)
      add(
        8,
        'safe',
        `Your hit is tempting, but it leaves ${s(B.shots, 'return shot')} out of 36 against ${A.shots}. A hit back costs you more than you gained.`,
      );
    const d = B.shots - A.shots;
    if (d >= 3 && A.shots <= B.shots * 0.8 && !(A.hits < B.hits))
      add(
        4 + d / 5 + B.home * 0.1,
        'safe',
        `Your play can be hit by ${B.shots} of 36 rolls. The best play cuts that to ${A.shots || 'none'}.`,
      );
    if (d <= -3)
      add(
        3.2,
        'safe',
        `The best play does leave ${s(A.shots, 'shot')} (yours leaves ${B.shots}). The risk is worth it here for what it builds.`,
      );
    const good = A.made.filter((x) => !B.made.includes(x));
    for (const n of good) {
      if (n >= 19)
        add(
          6.5,
          'anchor',
          `It makes an anchor on ${pointName(n)}. You always have a safe landing spot there and cannot be shut out.`,
        );
      else
        add(
          n >= 4 && n <= 7 ? 8 : n === 18 ? 6 : n < 4 ? 5 : 4.2,
          'point',
          `It makes ${pointName(n)}${n >= 4 && n <= 7 ? ', one of the most valuable points on the board' : n < 4 ? ', which adds to your home board' : ', a useful block and landing spot'}.`,
        );
    }
    const bad = B.broke.filter((x) => !A.broke.includes(x));
    for (const n of bad)
      add(
        n >= 19 ? 6 : n <= 7 && n > 3 ? 7 : 4,
        n >= 19 ? 'anchor' : 'board',
        `Your play gives up ${pointName(n)}${n >= 19 ? ', your safe spot in their board' : n < 7 ? ', which weakens your home board' : ''}. The best play keeps it.`,
      );
    if (A.prime > B.prime && A.prime >= 4)
      add(
        6,
        'prime',
        `It leaves you with ${A.prime} points in a row instead of ${B.prime}. That wall is much harder to escape.`,
      );
    if (A.back < B.back)
      add(
        5,
        'escape',
        `It moves a back checker out of their home board. Yours leaves ${s(B.back, 'checker')} behind.`,
      );
    if (A.dance - B.dance >= 4 && A.hits === B.hits)
      add(5, 'board', `They stay on the bar with ${A.dance} of 36 rolls, up from ${B.dance}.`);
    if (B.stack - A.stack >= 2)
      add(
        3,
        'stack',
        'Your play leaves a tall stack. The best play puts those checkers to work as builders.',
      );
    if (B.deep - A.deep >= 1 && B.contact)
      add(3.4, 'board', 'Your play buries a checker deep in your board, where it no longer blocks anything.');
    if (A.hblot > B.hblot && !good.length && A.hits <= B.hits)
      add(
        3.6,
        'point',
        `It places a builder on ${pointName(A.blots.filter((i) => i < 7 && !B.blots.includes(i))[0] || 5)} to cover next turn. If they miss, you own a key point.`,
      );
    if (!A.contact && B.contact && A.pips < A.opips)
      add(
        6,
        'race',
        `It breaks contact while you lead the race by ${A.opips - A.pips}. Nothing can go wrong but the dice.`,
      );
    if (gA - gB > 0.03)
      add(4.5, 'gammon', `It wins more gammons: ${Math.round(gA * 100)}% against ${Math.round(gB * 100)}%.`);
    if (lB - lA > 0.03)
      add(4.4, 'safe', `It loses fewer gammons: ${Math.round(lA * 100)}% against ${Math.round(lB * 100)}%.`);
    if (!out.length) {
      if (A.blots.length > B.blots.length)
        add(
          2,
          'stack',
          'It keeps your checkers more flexible, so more of your next rolls make a good point.',
        );
      else
        add(
          2,
          'safe',
          'The two plays look alike. The best one leaves you with better follow-up rolls and gives them fewer good ones.',
        );
    }
  }
  out.sort((x, y) => y.w - x.w);
  return { why: out.slice(0, 3), A, B, concept: out[0].id };
}
function cubeWhy(q, act) {
  // act: n rolled, d doubled, t took, p passed
  const w = Math.round(q.pr[0] * 100),
    g = Math.round(q.pr[1] * 100),
    lw = 100 - w,
    gt = g >= 15 ? ` and ${g}% of games are gammons` : '';
  if (act === 'n')
    return q.take
      ? `You win ${w}% of games from here${gt}. That is enough to double, and they still have to take. Waiting risks losing your market: one good roll and they can simply pass.`
      : `You win ${w}% of games from here${gt}. They should pass, so doubling wins the point right now.`;
  if (act === 'd')
    return q.tg
      ? `You win ${w}%${gt}. You are too good to double: playing on for a gammon is worth more than the single point.`
      : `You win ${w}% of games from here. That is not enough yet. Doubling hands them the cube, and only they can use it next.`;
  if (act === 't')
    return `They win ${w}% of games${gt}, so you win only ${lw}%. You need roughly 25% to take${g >= 15 ? ', and more when gammons are likely' : ''}.`;
  return `You still win ${lw}% of games from here. That is enough to take: passing loses the point every time, while playing on loses less on average.`;
}
if (typeof module !== 'undefined') module.exports = { createBrain, explain, plan, facts, cubeWhy, CONCEPTS };
