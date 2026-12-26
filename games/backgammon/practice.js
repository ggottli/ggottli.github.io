const drill = { cur: null, kind: '', right: 0, seen: 0 };
const dayKey = (d) => {
  d = d || new Date();
  return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate();
};
const yday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
};
const daily = () => {
  const d = store.get('daily', { last: 0, run: 0, best: 0 });
  if (d.last !== dayKey() && d.last !== yday()) d.run = 0;
  return d;
};
function practice() {
  const due = DB.deck.filter((d) => d.due <= Date.now()),
    tot = store.get('drill', { seen: 0, right: 0, streak: 0, best: 0 });
  page(
    `<h1>Practice</h1>${trainingMenu()}${focusButton()}<div class="menu"><button class="btn wide" data-a="dr" data-k="daily">Position of the day<small>${daily().last === dayKey() ? 'Done today' : daily().run ? daily().run + ' day streak' : 'One a day'}</small></button><button class="btn ${due.length ? 'pri' : ''} wide" data-a="dr" data-k="mine" ${DB.deck.length ? '' : 'disabled'}>Your own mistakes<small>${due.length ? plural(due.length, 'position') + ' ready' : DB.deck.length ? 'All done for now' : 'None yet'}</small></button><button class="btn ${due.length ? '' : 'pri'} wide" data-a="dr" data-k="new">Find the best play<small>Fresh positions</small></button><button class="btn wide" data-a="dr" data-k="pips">Count the pips<small>Beat the clock</small></button><button class="btn wide" data-a="openings">Opening explorer<small>All 15, with reasons</small></button><button class="btn wide" data-a="editor">Set up a position<small>Ask for the best play</small></button></div><p class="soft" style="margin-top:14px">Errors from your matches come back here until you get each one right three times, with longer gaps each time.</p><div class="big"><div><b>${tot.seen}</b><span>positions tried</span></div><div><b>${tot.seen ? pct(tot.right / tot.seen) : '–'}</b><span>solved</span></div><div><b>${tot.best}</b><span>longest streak</span></div></div>`,
    '',
    home,
  );
}
async function drillNext(kind) {
  drill.kind = kind;
  const tk = ++token;
  M = null;
  show('game');
  mode = 'drill';
  applyTheme();
  board.view = 0;
  board.clear();
  fit.k = '';
  $('#odds').innerHTML = '';
  $('#log').innerHTML = '';
  $('#tut').hidden = true;
  panel('');
  acts([]);
  fit();
  if (kind === 'pips') return pipDrill(tk);
  let q;
  if (kind === 'heat') q = drill.heat[drill.at++ % drill.heat.length];
  else if (kind === 'routine' || kind === 'mission' || kind.startsWith('goal')) {
    q = trainingCard(kind);
    if (!q) return practice();
  } else if (kind === 'focus') {
    say('Finding a position');
    q = await focusPuzzle(tk);
    if (tk !== token) return;
    if (!q) return practice();
  } else if (kind === 'mine') {
    const l = DB.deck.filter((d) => d.due <= Date.now()).sort((a, b) => a.due - b.due);
    if (!l.length) {
      toast('No more of your mistakes are due. Well done.');
      return practice();
    }
    q = l[0];
    q = Object.assign({ card: q }, q);
  } else {
    $('#mid').textContent = 'Find the best play';
    say('Setting up a position');
    q = kind === 'daily' ? await live.run('daily', { seed: dayKey() }) : await live.run('puzzle', {});
    if (tk !== token) return;
    if (!q) return practice();
  }
  drill.cur = q;
  const T = store.get('drill', { seen: 0, right: 0, streak: 0, best: 0 });
  $('#mid').innerHTML =
    `${kind === 'focus' ? CONCEPTS[q.topic][0] : kind === 'mine' ? 'Your own mistakes' : kind === 'daily' ? 'Position of the day' : 'Find the best play'}<small>${kind === 'daily' ? new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : 'Streak ' + T.streak}</small>`;
  if (q.title) $('#mid').textContent = q.title;
  if (kind === 'heat') $('#mid').textContent = 'Try the position again';
  if (kind === 'routine') $('#mid').textContent = 'Daily training · ' + (training().index + 1) + '/5';
  M = { mode: 'drill', names: ['You', 'Opponent'], cubeOn: false, craw: 0, score: [0, 0], len: 1, games: [] };
  L = { pos: dec(q.b, 0), turn: 0, cube: { v: q.x.cube, o: null } };
  const base = L.pos.map((x) => x.slice());
  const pl = plan(
    E,
    Int8Array.from(q.b, (c) => parseInt(c, 36)),
  );
  showPos();
  plates(M.names, L.pos, null, 0, [pl[0], null]);
  const turn = humanPlay(0, base, q.d);
  if (q.goal)
    sheet(
      `<h2>${q.title}</h2><p>${q.goal}</p><button class="btn pri wide" data-act="play">Play position</button>`,
      closeSheet,
      true,
    );
  const mv = await turn;
  if (tk !== token) return;
  acts([{ id: 'x', label: 'Checking', off: 1 }]);
  const A = await live.run('an', { b: q.b, d: q.d, mv, x: q.x, depth: 2 });
  if (tk !== token) return;
  const good = q.objective ? achieved(q, mv) : A.err < 0.02;
  scoreTraining(kind, good);
  T.seen++;
  if (good) {
    T.right++;
    T.streak++;
    T.best = Math.max(T.best, T.streak);
    snd.good();
  } else {
    T.streak = 0;
    snd.note();
  }
  store.set('drill', T);
  if (q.card) {
    const c = q.card;
    if (good) {
      c.box++;
      c.due = Date.now() + [0, 864e5, 3 * 864e5][Math.min(2, c.box)];
      if (c.box >= 3) DB.deck.splice(DB.deck.indexOf(c), 1);
    } else {
      c.box = 0;
      c.due = Date.now() + 6e5;
    }
    saveDeck();
  }
  if (kind === 'daily') {
    const y = daily();
    if (y.last !== dayKey()) {
      y.run++;
      y.last = dayKey();
      y.best = Math.max(y.best, y.run);
      store.set('daily', y);
    }
    drill.kind = 'new';
  }
  const earned = wallet().awards;
  if (earned.length) toast('+' + earned.length * badgeValue + ' coins · ' + earned.join(' · '));
  drill.A = A;
  drill.sel = 0;
  drill.why = !good;
  drill.good = good;
  drillPaint();
}
function drillPaint() {
  const A = drill.A,
    q = drill.cur,
    exact = A.i === 0;
  const t = $('#panel .panel'),
    st = t ? t.scrollTop : 0;
  panel(
    `${q.objective ? `<p class="eyebrow">${drill.good ? 'Goal complete' : 'Goal missed'}</p>` : ''}${drill.kind === 'routine' ? `<p class="eyebrow">Daily set · ${training().right}/${training().index} accurate</p>` : ''}<div class="ph"><div><h2>${exact ? 'That is the best play' : A.err < 0.02 ? 'Good enough' : 'There is better'}</h2><p class="soft">${exact ? 'Next best: ' + (A.c[1] ? note(A.c[1].mv) + ', ' + (A.c[0].eq - A.c[1].eq).toFixed(3) + ' behind.' : 'none.') : `Yours is ${A.err.toFixed(3)} behind.`}</p></div></div>${exact && A.c[1] ? rowsHTML({ c: [A.c[0], A.c[1]], i: 1 }, drill.sel).replace('Yours', 'Next') : rowsHTML(A, drill.sel)}${
      exact
        ? A.c[1]
          ? whyHTML(q.b, A.c[0], A.c[1])
              .replace(/Your play/g, 'The other play')
              .replace(/Yours/g, 'The other')
              .replace(/yours/g, 'the other')
          : ''
        : whyHTML(q.b, A.c[0], A.c[A.i])
    }`,
  );
  preview(0, q.b, A.c[drill.sel ? (exact ? 1 : A.i) : 0], drill.sel ? MINE : BEST);
  say('');
  acts([
    { id: 'dstop', label: 'Stop' },
    (drill.kind === 'routine' && training().index === 5) || (q.objective && drill.good)
      ? { id: 'finished', label: 'Finish', pri: 1 }
      : { id: 'dnext', label: q.objective ? 'Try again' : 'Next position', pri: 1 },
  ]);
  if ($('#panel .panel')) $('#panel .panel').scrollTop = st;
}
async function pipDrill(tk) {
  $('#mid').innerHTML = 'Count the pips<small>Your own count</small>';
  say('Setting up a position');
  const q = await live.run('puzzle', { kind: 'late' });
  if (tk !== token || !q) return;
  const pos = dec(q.b, 0);
  M = { mode: 'drill', names: ['You', 'Opponent'], cubeOn: false, craw: 0 };
  L = { pos, turn: 0, cube: { v: 1, o: null } };
  showPos();
  board.dice = [];
  const old = S.pips;
  S.pips = false;
  plates(M.names, pos, null, 0);
  S.pips = old;
  const ans = E.pips(p52(0, pos), 0),
    t0 = Date.now();
  const o = new Set([ans]);
  while (o.size < 4) {
    const v = ans + Math.round((Math.random() * 2 - 1) * 14);
    if (v > 0) o.add(v);
  }
  acts([...o].sort((a, b) => a - b).map((v) => ({ id: 'pp' + v, label: v })));
  say('How many pips do you have left?');
  const a = await ask('pips');
  if (tk !== token) return;
  const s = ((Date.now() - t0) / 1000).toFixed(1),
    ok = a === 'pp' + ans;
  ok ? snd.good() : snd.note();
  const rows = [];
  for (let i = 25; i; i--) if (pos[0][i]) rows.push([i, pos[0][i]]);
  panel(
    `<h2>${ok ? `Right, in ${s} seconds` : `It is ${ans}`}</h2><p style="margin:8px 0">${rows.map(([i, n]) => `${n}×${i}`).join(' + ')} = ${ans}</p><div class="lesson"><b>Count faster</b>Group first. Five checkers on your 6-point are 30, a pair on the midpoint is 26, and a full opening position is 167. Or compare with your opponent and count only the difference.</div>`,
  );
  say('');
  acts([
    { id: 'dstop', label: 'Stop' },
    { id: 'dnext', label: 'Next position', pri: 1 },
  ]);
}
const OPEN_NOTE = {
  '3-1': 'Makes the 5-point at once. The best opening roll.',
  '4-2': 'Makes the 4-point, a strong home-board point.',
  '6-1': 'Makes the bar-point and a three-point block with the 6 and 8.',
  '5-3': 'Makes the 3-point. Deeper than ideal, but it builds the board.',
  '6-5': "Known as lover's leap. Runs one back checker all the way to safety.",
  '2-1': 'Bring a builder down, and either slot the 5-point or split the back checkers.',
  '4-1': 'A builder from the midpoint plus a small split.',
  '5-1': 'A builder and a small split. Quiet, but nothing better exists.',
  '3-2': 'A builder with a split, or two builders from the midpoint.',
  '4-3': 'Two builders, or one builder with a split to their 5-point or bar area.',
  '5-2': 'A builder with a small split.',
  '5-4': 'A builder, with a split to their 5-point or a second builder.',
  '6-2': 'Run part way and bring a builder down.',
  '6-3': 'Run a back checker, or split to their bar-point.',
  '6-4': 'Three sound choices: run, split, or make the 2-point.',
};
function openings(r) {
  r = r || openings.r || '3-1';
  openings.r = r;
  M = null;
  show('game');
  mode = 'openings';
  applyTheme();
  board.view = 0;
  board.clear();
  fit.k = '';
  $('#odds').innerHTML = '';
  $('#log').innerHTML = '';
  $('#tut').hidden = true;
  $('#mid').innerHTML = 'Opening rolls';
  board.pos = unp(E.start(), 0);
  board.cube = null;
  const d = r.split('-').map(Number);
  board.setDice(d, 0);
  plates(['You', 'Opponent'], board.pos, null, 0);
  say('');
  acts([]);
  const tk = ++token;
  const list = [];
  for (let a = 6; a > 1; a--) for (let b = a - 1; b > 0; b--) list.push(a + '-' + b);
  const paint = (c) => {
    panel(
      `<div class="openg">${list.map((x) => `<button class="${x === r ? 'on' : ''}" data-act="o${x}">${x}</button>`).join('')}</div><p style="margin:12px 0 4px">${esc(OPEN_NOTE[r] || '')}</p>${
        c
          ? `<div class="cmp">${c
              .slice(0, 3)
              .map(
                (x, i) =>
                  `<button class="mvr ${i === openings.k ? 'on' : ''}" data-act="k${i}"><span class="tag">${i ? '−' + (c[0].eq - x.eq).toFixed(3) : 'Best'}</span><b>${note(x.mv)}</b><span>${pct(x.pr[0], 1)}</span></button>`,
              )
              .join('')}</div>`
          : '<p><span class="spin"></span></p>'
      }`,
    );
    if (c) acts([{ id: 'reply', label: 'Explore replies', pri: 1 }]);
    if (c) preview(0, enc(0, unp(E.start(), 0)), c[openings.k], openings.k ? MINE : BEST);
  };
  openings.k = 0;
  openings.c = null;
  openings.paint = paint;
  paint();
  live
    .run('hint', {
      b: enc(0, unp(E.start(), 0)),
      d,
      x: { me: 7, op: 7, cube: 1, owner: 0, cubeOn: true, crawford: false, post: false },
      depth: 2,
    })
    .then((q) => {
      if (tk === token) {
        openings.c = q.c;
        paint(q.c);
      }
    });
}

/* ---------- set up any position ---------- */
const ED = { pos: null, brush: 0, d: [3, 1], out: '' };
const EX = { me: 7, op: 7, cube: 1, owner: 0, cubeOn: true, crawford: false, post: false };
function editor() {
  token++;
  M = null;
  show('game');
  mode = 'edit';
  applyTheme();
  board.view = 0;
  board.clear();
  board.cube = null;
  fit.k = '';
  $('#odds').innerHTML = '';
  $('#log').innerHTML = '';
  $('#tut').hidden = true;
  $('#mid').innerHTML = 'Set up a position<small>Tap the board to add pieces</small>';
  if (!ED.pos) ED.pos = unp(E.start(), 0);
  ED.out = '';
  paintEdit();
}
function paintEdit() {
  for (const a of ED.pos) a[0] = 15 - a.slice(1).reduce((x, y) => x + y, 0);
  board.arrows = [];
  board.pos = ED.pos.map((x) => x.slice());
  board.setDice(ED.d[0] === ED.d[1] ? Array(4).fill(ED.d[0]) : ED.d, 0);
  plates(['You, to play', 'Opponent'], ED.pos, null, 0);
  say('');
  const dice = (k) =>
    `<div class="seg" style="margin-top:6px" aria-label="Die ${k + 1}">${[1, 2, 3, 4, 5, 6].map((v) => `<button class="${ED.d[k] === v ? 'on' : ''}" data-act="ed${k}${v}">${v}</button>`).join('')}</div>`;
  panel(
    `<div class="seg">${[
      [0, 'Add yours'],
      [1, 'Add theirs'],
      [2, 'Remove'],
    ]
      .map(([k, l]) => `<button class="${ED.brush === k ? 'on' : ''}" data-act="eb${k}">${l}</button>`)
      .join(
        '',
      )}</div>${dice(0)}${dice(1)}<div class="row" style="margin-top:4px"><button class="txt" data-act="eclear">Clear board</button><button class="txt" data-act="estart">Starting position</button></div>${ED.out}`,
  );
  acts([
    { id: 'ecube', label: 'Double or not?' },
    { id: 'ebest', label: 'Best plays', pri: 1 },
  ]);
}
function editTap(z) {
  const n = z.zone === 'point' ? z.n : z.zone === 'bar' || z.zone === 'cube' ? 25 : 0;
  if (!n) return;
  const a = ED.pos[0],
    b = ED.pos[1],
    k = n === 25 ? 25 : 25 - n;
  ED.out = '';
  if (ED.brush === 2) {
    if (n === 25) {
      if (z.low ? b[25] : a[25]) (z.low ? b : a)[25]--;
      else if (a[25]) a[25]--;
      else if (b[25]) b[25]--;
    } else if (a[n]) a[n]--;
    else if (b[k]) b[k]--;
  } else {
    const me = ED.brush ? b : a,
      op = ED.brush ? a : b,
      i = ED.brush ? k : n;
    if (n < 25 && op[ED.brush ? n : k]) return toast('The other side holds that point.');
    if (me.slice(1).reduce((x, y) => x + y, 0) >= 15)
      return toast('All 15 pieces are placed. Remove one first.');
    me[i]++;
  }
  snd.put();
  paintEdit();
}
async function editAct(a) {
  if (a[1] === 'b' && a.length === 3) {
    ED.brush = +a[2];
    return paintEdit();
  }
  if (a[1] === 'd') {
    ED.d[+a[2]] = +a[3];
    ED.out = '';
    return paintEdit();
  }
  if (a === 'eclear') {
    ED.pos = [Array(26).fill(0), Array(26).fill(0)];
    ED.out = '';
    return paintEdit();
  }
  if (a === 'estart') {
    ED.pos = unp(E.start(), 0);
    ED.out = '';
    return paintEdit();
  }
  if (a[1] === 'k') {
    ED.k = +a[2];
  } else {
    if (ED.pos.some((x) => x[0] >= 15)) return toast('Put some pieces on the board for both sides.');
    say('Thinking it over');
    const tk = token,
      b = enc(0, ED.pos);
    if (a === 'ecube') {
      const q = await live.run('cube', { b, x: EX, depth: 1 });
      if (tk !== token) return;
      ED.r = null;
      const v = q.dbl
        ? q.take
          ? 'Double, and they should take'
          : 'Double, and they should pass'
        : q.tg
          ? 'Play on for the gammon'
          : q.take
            ? 'Do not double yet'
            : 'Do not double';
      ED.out = `<div class="lesson"><b>${v}</b>You win ${pct(q.pr[0], 1)} and ${pct(q.pr[1], 1)} are gammons. Waiting is worth ${q.nd.toFixed(3)}, doubling ${Math.min(q.dt, 1).toFixed(3)}.</div>`;
      return paintEdit();
    }
    const r = await live.run('hint', { b, d: ED.d, x: EX, depth: 2 });
    if (tk !== token) return;
    ED.r = r;
    ED.k = 0;
  }
  const r = ED.r,
    c = r.c[ED.k];
  ED.out = c.mv.length
    ? `<div class="cmp">${r.c
        .slice(0, 4)
        .map(
          (x, i) =>
            `<button class="mvr ${i === ED.k ? 'on' : ''}" data-act="ek${i}"><span class="tag">${i ? '−' + (r.c[0].eq - x.eq).toFixed(3) : 'Best'}</span><b>${note(x.mv)}</b><span>${pct(x.pr[0], 1)}</span></button>`,
        )
        .join('')}</div>`
    : '<div class="lesson">No legal move with that roll.</div>';
  const b = enc(0, ED.pos);
  paintEdit();
  if (c.mv.length) preview(0, b, c, ED.k ? MINE : BEST);
  const p = $('#panel .panel');
  p.scrollTop = 1e5;
}

/* ---------- learn ---------- */
const A26 = (o) => {
  const a = Array(26).fill(0);
  for (const k in o) a[k] = o[k];
  return a;
};
const LESSONS = [
  [
    'point',
    [
      { 6: 5, 8: 3, 13: 5, 24: 2 },
      { 6: 5, 8: 3, 13: 5, 24: 2 },
    ],
    [],
    [
      [8, 5],
      [6, 5],
    ],
  ],
  [
    'hit',
    [
      { 6: 5, 8: 3, 13: 4, 24: 2, 10: 1 },
      { 6: 5, 8: 3, 13: 5, 24: 1, 20: 1 },
    ],
    [],
    [
      [8, 5],
      [6, 5],
    ],
  ],
  [
    'safe',
    [
      { 6: 5, 8: 3, 13: 3, 24: 2, 11: 1, 10: 1 },
      { 6: 5, 8: 3, 13: 5, 24: 2 },
    ],
    [],
    [],
  ],
  [
    'prime',
    [
      { 4: 2, 5: 2, 6: 3, 7: 2, 8: 3, 9: 2, 13: 1 },
      { 6: 5, 5: 2, 4: 2, 8: 2, 13: 2, 24: 2 },
    ],
    [],
    [],
  ],
  [
    'anchor',
    [
      { 20: 2, 6: 5, 8: 3, 13: 5 },
      { 6: 5, 8: 3, 4: 2, 13: 3, 24: 2 },
    ],
    [],
    [],
  ],
  [
    'race',
    [
      { 6: 4, 5: 3, 4: 3, 8: 2, 9: 2, 10: 1 },
      { 6: 5, 5: 3, 4: 2, 8: 3, 10: 2 },
    ],
    [],
    [],
  ],
  [
    'bearin',
    [
      { 6: 3, 5: 3, 4: 3, 3: 2, 7: 2, 8: 2 },
      { 6: 3, 5: 3, 4: 3, 3: 2, 2: 2, 24: 2 },
    ],
    [],
    [
      [8, 5],
      [8, 5],
    ],
  ],
  [
    'cube',
    [
      { 4: 2, 5: 2, 6: 4, 8: 3, 7: 2, 13: 2 },
      { 25: 1, 24: 1, 6: 5, 8: 3, 13: 5 },
    ],
    [],
    [],
  ],
];
function learn() {
  page(
    `<h1>Learn</h1><button class="btn pri wide" data-a="lesson">Guided game · 4 turns</button><p class="soft">Keyboard play — focus the board, use arrow keys to choose a move and Enter to play it. U undoes a move. H gives a hint.</p><div class="menu"><button class="btn wide" data-a="openings">Opening explorer<small>All 15, with reasons</small></button><button class="btn wide" data-a="dr" data-k="new">Find the best play<small>Fresh positions</small></button></div>
  <h2>The rules in a minute</h2><p>Both sides race 15 checkers around the board in opposite directions. Yours travel from the 24-point down to your home board, points 6 to 1, and then off.</p><ul class="why"><li>Roll two dice and move one checker for each number, or one checker with both. Doubles are played four times.</li><li>You may land on any point not held by two or more enemy checkers. You must use both dice if any legal play does, and the larger one if only one can be used.</li><li>A lone checker is a blot. Land on it and it goes to the bar. Its owner must bring it in before moving anything else.</li><li>Once all 15 are home you can bear off. First to clear the board wins: one point, two for a gammon (the loser has taken none off), three for a backgammon (and still has a checker on the bar or in the winner's home).</li><li>Before rolling you may offer to double the stakes. The other side takes and owns the cube, or passes and loses the current value.</li><li>In a match, once someone is one point from winning, the next game is played without the cube. That is the Crawford rule.</li></ul>
  <h2>Eight ideas that win games</h2><div class="cards">${LESSONS.map((l, i) => `<div class="les"><canvas id="l${i}"></canvas><h3>${CONCEPTS[l[0]][0]}</h3><p>${CONCEPTS[l[0]][1]}</p></div>`).join('')}</div>
  <h2>Words you will meet</h2>${[
    ['Blot', 'A single checker on a point. It can be hit.'],
    ['Pip', 'One point of movement. The pip count is how far you still have to go.'],
    ['Anchor', "A point you hold in your opponent's home board."],
    ['Dancing', 'Failing to come in from the bar.'],
    ['Equity', 'The average result of a position. +1 means as good as winning the current stake.'],
    ['Performance rating', 'Your average equity mistake per decision, times 500. Lower is better.'],
    ['Market loser', 'A roll so good that your opponent would pass a double after it.'],
  ]
    .map(([a, b]) => `<div class="set"><div>${a}<small>${b}</small></div></div>`)
    .join('')}`,
    '',
    home,
    () => repage(learn),
  );
  LESSONS.forEach((l, i) =>
    miniBoard(
      '#l' + i,
      l[1].map(A26),
      Math.min(420, $('#l' + i).parentElement.clientWidth),
      Math.min(420, $('#l' + i).parentElement.clientWidth) * 0.78,
      {
        arrows: l[3].map((m, k) => ({
          pl: 0,
          from: m[0],
          to: m[1],
          col: BEST,
          k: l[3].slice(0, k).filter((x) => x[0] === m[0]).length,
          j: k,
        })),
      },
    ),
  );
}

/* ---------- statistics ---------- */
