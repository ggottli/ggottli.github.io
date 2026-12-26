// Keep a hint tied to exactly the position that requested it.
async function hint() {
  const u = U;
  if (!u || u.busy || !u.legal.length) return;
  if (board.sel) unselect();
  const b = enc(u.p, L.pos),
    rest = u.rest;
  say('Thinking it over');
  const r = await live.run('hint', {
    b,
    d: u.d,
    x: ctxOf(u.p),
    depth: S.depth,
    remaining: u.stack.length ? rest : null,
  });
  if (U !== u || u.busy || board.sel || u.rest !== rest) return;
  say('');
  showHint(r, 0, b, u.p);
}

function hintReason(b, choices, k) {
  const c = choices[k],
    p = Int8Array.from(b, (v) => parseInt(v, 36));
  const f = facts(
    E,
    p,
    Int8Array.from(afterOf(b, c), (v) => parseInt(v, 36)),
  );
  const insights = [];
  if (f.hits)
    insights.push('Hitting forces your opponent to enter from the bar before moving other checkers.');
  if (f.made.length)
    insights.push('Two checkers block a landing on ' + f.made.map(pointName).join(' and ') + '.');
  if (!f.contact)
    insights.push('The race is safe from hits. You have ' + f.pips + ' pips left against ' + f.opips + '.');
  else insights.push(f.shots + ' of 36 rolls can hit you next.');
  if (choices.length > 1) {
    const reason = explain(E, b, withB(b, choices[0]), withB(b, choices[k || 1]));
    insights.push('Best vs ' + note(choices[k || 1].mv) + ' — ' + reason.why[0].t);
  }
  return '<p class="soft">' + esc(insights.join(' ')) + '</p>';
}

function turningPoints(m) {
  let previous = 0.5;
  const swings = [];
  for (const { ev, gi, i } of flat(m)) {
    if (!ev.A || ev.k !== 'm') continue;
    const v = p0(ev, m.len === 1 ? ev.A.pr[0] : ev.A.mwc);
    swings.push({ gi, i, v, previous, delta: Math.abs(v - previous) });
    previous = v;
  }
  if (swings.length > 1)
    return (
      '<h2>Biggest swings</h2>' +
      swings
        .sort((a, b) => b.delta - a.delta)
        .slice(0, 3)
        .map(
          (s) =>
            `<button class="btn swing" data-a="swing" data-g="${s.gi}" data-i="${s.i}">Game ${s.gi + 1} · Decision ${s.i + 1} &nbsp; ${pct(s.previous, 1)} → ${pct(s.v, 1)}</button>`,
        )
        .join('')
    );
  return '';
}

// Career progress is derived from completed matches, including restored history.
function careerState(history) {
  let rating = 1000,
    unlocked = 0,
    round = 0,
    titles = 0;
  for (const m of DB.list) {
    if (!m.career) continue;
    const won = m.win === 0;
    const expected = 1 / (1 + 10 ** ((950 + 120 * m.opp - rating) / 400));
    rating += Math.round(32 * (Number(won) - expected));
    history?.push(rating);
    if (won && m.career === 'ladder') unlocked = Math.min(5, Math.max(unlocked, m.opp + 1));
    if (m.career === 'cup') {
      round = won ? round + 1 : 0;
      if (round === 3) {
        titles++;
        round = 0;
      }
    }
  }
  return { rating, unlocked, round, titles };
}
function career() {
  const s = careerState();
  page(
    `<h1>Career</h1><div class="big totals"><div><b>${s.rating}</b><span>rating</span></div>
    <div><b>${s.titles}</b><span>cups</span></div><div><b>${s.unlocked + 1}/6</b><span>unlocked</span></div></div>
    ${circuit()}<h2>Club cup</h2><p>Win three single games in a row. A loss sends you back to the first round.</p>
    <button class="btn pri wide" data-a="challenge" data-i="-1" ${s.unlocked < 2 ? 'disabled' : ''}>
    ${s.unlocked < 2 ? 'Beat Marcel to enter' : ['Quarterfinal', 'Semifinal', 'Final'][s.round] + ' · ' + OPP[s.round].name}</button>
    <h2>Ladder</h2><p>Win a three-point match to unlock the next rival. Only career matches affect your rating. Free play keeps all opponents available.</p>
    <div class="track">${OPP.map(
      (o, i) => `<button class="btn" data-a="challenge" data-i="${i}" ${i > s.unlocked ? 'disabled' : ''}>
    ${o.name}<small>${i > s.unlocked ? 'Locked' : o.rank}</small></button>`,
    ).join('')}</div>
    <h2>Achievements</h2>${milestones()
      .map(([label, done]) => `<p class="${done ? '' : 'soft'}">${done ? '✓' : '○'} ${esc(label)}</p>`)
      .join('')}`,
    '',
    home,
  );
}
function challenge(i) {
  const s = careerState(),
    cup = i === -1;
  if (cup ? s.unlocked < 2 : i > s.unlocked) return;
  const start = () =>
    newMatch({
      mode: 'cpu',
      career: cup ? 'cup' : 'ladder',
      opp: cup ? s.round : i,
      len: cup ? 1 : 3,
      cubeOn: !cup,
    });
  if (!store.get('live', null)) return start();
  sheet(
    '<h2>Replace the unfinished match?</h2><div class="stack"><button class="btn pri" data-act="yes">Replace and play</button><button class="btn" data-act="no">Cancel</button></div>',
    (a) => (a === 'yes' ? start() : closeSheet()),
  );
}

// Pick the most frequent checker-play error and vary the roll on its board.
function focusCards() {
  const groups = new Map();
  for (const m of DB.list.slice(-25)) {
    if (!m.M || m.mode !== 'cpu') continue;
    for (const g of m.M.games)
      for (const e of g.ev) {
        const a = e.A;
        if (e.p || e.k !== 'm' || !a || a.err < 0.02 || !a.i) continue;
        const topic = a.cc || explain(E, e.b, withB(e.b, a.c[0]), withB(e.b, a.c[a.i])).concept;
        if (!groups.has(topic)) groups.set(topic, []);
        groups.get(topic).push({ topic, b: e.b, d: e.d, x: evCtx(m.M, g, e), c: a.c });
      }
  }
  return [...groups.values()].sort((a, b) => b.length - a.length)[0] || [];
}
function focusButton() {
  const cards = focusCards();
  return cards.length
    ? `<button class="btn pri wide" data-a="dr" data-k="focus">Targeted practice<small>${CONCEPTS[cards[0].topic][0]} · ${cards.length} mistakes</small></button>`
    : '<p class="soft">Targeted practice unlocks when analysis finds a checker mistake in a completed computer match.</p>';
}
async function focusPuzzle(tk) {
  const cards = focusCards(),
    q = cards[Math.floor(Math.random() * cards.length)];
  if (!q) return;
  for (let i = 0; i < 8 && tk === token; i++) {
    const d = [die(), die()];
    if (d.join() === q.d.join() || d.join() === q.d.slice().reverse().join()) continue;
    const { c } = await live.run('hint', { b: q.b, d, x: q.x, depth: 1 });
    if (
      c.length > 1 &&
      c[0].eq - c[1].eq > 0.025 &&
      explain(E, q.b, withB(q.b, c[0]), withB(q.b, c[1])).concept === q.topic
    )
      return { ...q, d, c };
  }
  return q;
}

function trainingBoard(kind, pos, title) {
  ++token;
  wait = U = null;
  M = {
    mode: 'drill',
    len: 1,
    score: [0, 0],
    names: ['You', kind === 'lesson' ? 'Coach' : 'Friend'],
    games: [],
  };
  L = { pos, turn: 0, cube: { v: 1, o: null } };
  show('game');
  mode = kind;
  $('#game').classList.add('training');
  applyTheme();
  board.clear();
  board.view = 0;
  board.dice = [];
  $('#mid').textContent = title;
  $('#log').innerHTML = $('#odds').innerHTML = '';
  $('#tut').hidden = true;
  panel('');
  acts([]);
  showPos();
  plates(M.names, pos, null, 0);
  fit.k = '';
  fit();
  return token;
}

const lessons = [
  [
    'Build a point',
    [3, 1],
    [
      [8, 5],
      [6, 5],
    ],
    null,
    'Two checkers on your 5-point block an important entry from the bar.',
  ],
  [
    'Hit and cover',
    [3, 2],
    [
      [8, 5],
      [7, 5],
    ],
    [
      { 8: 1, 7: 1, 6: 13 },
      { 20: 1, 6: 14 },
    ],
    'Landing on a lone checker sends it to the bar. Covering your checker protects it from a return hit.',
  ],
  [
    'Enter from the bar',
    [4, 2],
    [
      [25, 21],
      [21, 19],
    ],
    [
      { 25: 1, 19: 1, 6: 13 },
      { 2: 2, 6: 13 },
    ],
    'Enter before moving any other checker. The 2 is blocked, so use the 4 first.',
  ],
  [
    'Bear off',
    [6, 3],
    [
      [6, 0],
      [3, 0],
    ],
    [
      { 0: 13, 6: 1, 3: 1 },
      { 0: 11, 5: 4 },
    ],
    'Once everyone is home you can bear off. Taking off the last checker wins the game.',
  ],
];
let chapter = 0;
function guideStep() {
  const move = lessons[chapter][2][U.stack.length];
  U.legal = move ? U.legal.filter((s) => s.from === move[0] && s.to === move[1]) : [];
  board.arrows = move ? arrowsOf(0, [move], BEST) : [];
}
function guidePrompt() {
  const s = U.legal[0];
  return s
    ? 'Move ' + (s.from === 25 ? 'from the bar' : s.from) + (s.to ? ' to ' + s.to : ' off')
    : 'Tap Done to finish';
}
async function lesson(i) {
  chapter = i;
  const [title, d, , layout, why] = lessons[i];
  const pos = layout ? layout.map((x) => Object.assign(Array(26).fill(0), x)) : unp(E.start(), 0);
  const tk = trainingBoard('lesson', pos, i + 1 + '/4 · ' + title);
  const mv = await humanPlay(0, pos, d);
  if (tk !== token) return;
  const last = i === lessons.length - 1;
  sheet(
    `<h2>${title}</h2><p>${note(mv)}</p><p>${why}</p><button class="btn pri" data-act="next">${last ? 'Finish lesson' : 'Next turn'}</button>`,
    () => {
      if (!last) return lesson(i + 1);
      M = null;
      learn();
    },
    true,
  );
}

cv.addEventListener('keydown', (e) => {
  if (!U || U.busy || !U.legal.length || $('#shade').classList.contains('on')) return;
  const direction = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
  if (!direction && e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  const moves = U.legal;
  if (!direction && U.cursor != null) return doSteps([moves[U.cursor]]);
  U.cursor = U.cursor == null ? 0 : (U.cursor + direction + moves.length) % moves.length;
  const s = moves[U.cursor];
  select(s.from);
  board.arrows = arrowsOf(U.p, [[s.from, s.to]], BEST);
  board.dirty();
  say(
    `${U.cursor + 1} of ${moves.length} · ${s.from === 25 ? 'Bar' : s.from} to ${s.to || 'off'} · Enter to move`,
  );
});

// The URL fragment contains only a board and roll. No personal data or server.
function postal() {
  page(
    `<h1>Play by link</h1><p>Play a single game with a friend. You take the opening roll. After each turn send the new link. Your friend opens it, plays and sends the next one back.</p>
    <p class="soft">Use the latest link with someone you trust. Anyone with a link can play that turn again. No account, time limit or doubling cube.</p>
    <button class="btn wide pri" data-a="deal">Start a link game</button>`,
    '',
    home,
  );
}
function deal() {
  let a = die(),
    b = die();
  while (a === b) b = die();
  playLetter(1, unp(E.start(), 0), [a, b]);
}
function receiveLink() {
  if (!location.hash.startsWith('#turn=')) return;
  const parts = /^#turn=(\d{1,6})-([0-9a-f]{52})-([1-6])([1-6])$/.exec(location.hash);
  if (parts && +parts[1] > 0) {
    const pos = dec(parts[2], 0);
    if (validPosition(pos) && pos[0][0] < 15) return playLetter(+parts[1], pos, [+parts[3], +parts[4]]);
  }
  toast('Invalid game link');
}
addEventListener('hashchange', receiveLink);
async function playLetter(n, pos, d) {
  const tk = trainingBoard('postal', pos, 'Play by link · Turn ' + n);
  if (pos[1][0] === 15) {
    say('Your friend won this game.');
    return acts([{ id: 'exitLink', label: 'Main menu', pri: 1 }]);
  }
  const mv = await humanPlay(0, pos, d);
  if (tk !== token) return;
  const url = new URL(location.href);
  url.hash = 'turn=' + (n + 1) + '-' + enc(1, L.pos) + '-' + die() + die();
  acts([]);
  const won = L.pos[0][0] === 15;
  sheet(
    `<h2>${won ? 'You won!' : 'Your friend’s turn'}</h2><p>${mv.length ? note(mv) : 'No legal moves. Pass this turn.'}</p>
    <p>Send this link to your friend${won ? ' to show the result' : ''}.</p>
    <textarea readonly id="turnLink" aria-label="Turn link"></textarea>
    <div class="stack"><button class="btn pri" data-act="copy">Copy link</button>
    ${navigator.share ? '<button class="btn" data-act="send">Share</button>' : ''}
    <button class="btn" data-act="menu">Main menu</button></div>`,
    (a) => {
      if (a === 'copy') {
        navigator.clipboard
          ?.writeText(url.href)
          .then(() => toast('Turn link copied'))
          .catch(selectLink);
        if (!navigator.clipboard) selectLink();
        return;
      }
      if (a === 'send') return navigator.share({ title: 'Backgammon', url: url.href }).catch(() => {});
      home();
    },
    true,
  );
  $('#turnLink').value = url.href;
}

function selectLink() {
  const field = $('#turnLink');
  field.focus();
  field.select();
  toast('Copy the selected link to share this turn');
}
