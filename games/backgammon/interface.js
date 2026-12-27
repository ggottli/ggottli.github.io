const I = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
};
let faces = ['', ''];
let mini = [];
function applyTheme() {
  const t = styledTheme(),
    u = t.ui,
    r = document.documentElement.style;
  for (const k in u) r.setProperty('--' + k, u[k]);
  document.documentElement.style.colorScheme = u.dark ? 'dark' : 'light';
  const m = $('meta[name=theme-color]');
  if (m) m.content = u.bg2;
  board.swap = S.swap;
  board.setTheme(t);
  board.dir = S.dir;
  board.numbers = S.numbers;
  board.speed = S.speed;
  faces = [board.sprite(board.colorOf(0), 24), board.sprite(board.colorOf(1), 24)];
}
function show(id) {
  if (document.fullscreenElement && $('#game').classList.contains('immersive'))
    document.exitFullscreen().catch(() => {});
  $('#studyBtn').hidden = true;
  $('#game').classList.remove('immersive');
  $('#odds').classList.remove('pending');
  $('#game').classList.remove('training');
  $$('.screen').forEach((x) => x.classList.toggle('on', x.id === id));
  if (id !== 'game') mode = id;
  closeSheet();
}
let toastT;
function toast(t, ms) {
  const e = $('#toast');
  e.textContent = t;
  e.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => e.classList.remove('on'), ms || 1900);
}
function sheet(html, onA, lock) {
  $('#sheet').innerHTML = html;
  $('#shade').classList.add('on');
  sheet.on = onA;
  sheet.lock = lock;
  const b = $('#sheet');
  b.tabIndex = -1;
  b.focus({ preventScroll: true });
  $('#sheet').scrollTop = 0;
}
function closeSheet() {
  $('#shade').classList.remove('on');
  sheet.on = null;
  sheet.lock = false;
}
function say(t) {
  $('#say').textContent = t;
}
let curActs = [];
function acts(l) {
  curActs = l;
  $('#acts').innerHTML = l
    .filter((a) => !a.hide)
    .map(
      (a) =>
        `<button class="btn ${a.pri ? 'pri' : ''}" data-act="${a.id}" ${a.off ? 'disabled' : ''}>${a.off === 1 ? '<span class="spin"></span>' : ''}${esc(a.label)}</button>`,
    )
    .join('');
}
function panel(html) {
  $('#panel').innerHTML = html ? `<div class="panel">${html}</div>` : '';
  $('#game').classList.toggle('paneled', !!html);
  fit();
}
function closePanel() {
  if ($('#panel').innerHTML) panel('');
}
const wide = () => innerWidth >= 900;
let fitR = 0;
function fit() {
  cancelAnimationFrame(fitR);
  fitR = requestAnimationFrame(() => {
    const w = $('#wrap'),
      st = $('.stage');
    if (!st.clientWidth || !$('#game').classList.contains('on')) return;
    const portrait = innerHeight > innerWidth && innerWidth < 700;
    board.mode = portrait ? (S.layout === 'tall' ? 'vertical' : 'rails') : 'side';
    const pad = portrait ? (S.layout === 'tall' ? 12 : 4) : 8,
      W = st.clientWidth - pad,
      H = st.clientHeight - $('#pTop').offsetHeight - $('#pBot').offsetHeight - 6;
    if (fit.k === [W, H, board.mode, S.theme].join()) return;
    fit.k = [W, H, board.mode, S.theme].join();
    board.resize(W, H);
    w.style.height = board.h + 6 + 'px';
  });
}
addEventListener('resize', fit);
new ResizeObserver(fit).observe($('.stage'));

/* ---------- game screen ---------- */
function openGame() {
  show('game');
  applyTheme();
  fit.k = '';
  panel('');
  $('#odds').innerHTML = '';
  paintAll();
  fit();
}
function paintAll() {
  if (!M) return;
  if (mode === 'play')
    $('#mid').innerHTML =
      `${M.career === 'tour' ? cities[M.opp][0] + ' · ' + M.len : M.len === 1 ? 'Single game' : 'Match to ' + M.len}<small>${M.craw === 1 ? 'Crawford game, no doubling' : `Game ${M.games.length}`}</small>`;
  $('#studyBtn').hidden = mode !== 'play';
  $('#tut').hidden = mode !== 'play';
  $('#tut').classList.toggle('on', S.tutor);
  $('#tut').setAttribute('aria-pressed', S.tutor);
  paintPlates();
  paintOdds();
  paintLog();
}
function plateHTML(pl, o) {
  const c = `${mode === 'play' && M?.mode === 'cpu' ? (pl ? portrait(M.opp, reaction()) : playerPicture()) : `<img src="${faces[pl]}" alt="">`}<b>${esc(o.name)}</b>${o.sub ? `<span class="rank">${esc(o.sub)}</span>` : ''}<span class="sp"></span>${o.pips != null ? `<span class="pip">${o.pips} pips</span>` : ''}${o.score != null ? `<span class="sc">${o.score}</span>` : ''}`;
  return c;
}
function plates(names, pos, score, turn, subs) {
  const v = board.view;
  for (const [el, pl] of [
    ['#pTop', 1 - v],
    ['#pBot', v],
  ]) {
    $(el).innerHTML = plateHTML(pl, {
      name: names[pl],
      sub: subs && subs[pl],
      pips: S.pips && pos ? pos[pl].reduce((s, n, i) => s + (i ? n * i : 0), 0) : null,
      score: score ? score[pl] : null,
    });
    $(el).classList.toggle('turn', turn === pl);
    $(el).dataset.a = 'plate';
    $(el).dataset.p = pl;
  }
}
function paintPlates() {
  if (mode === 'online' && M && L) return plates(M.names, L.pos, null, L.turn);
  if (mode === 'play' && M && L)
    plates(M.names, L.pos, M.score, L.phase === 'over' ? -1 : L.turn, [
      S.tutor && L.phase !== 'open' && L.phase !== 'over' ? plan(E, p52(0, L.pos))[0] : null,
      M.mode === 'cpu' ? voices[M.opp][reaction()] : null,
    ]);
}
function oddsBar(p, names) {
  return `<div class="odds" role="img" aria-label="${esc(names[0])} ${pct(p)} to win"><div class="a" style="width:${Math.max(9, Math.min(91, p * 100))}%">${pct(p)}</div><div class="b">${pct(1 - p)}</div></div>`;
}
function paintOdds() {
  if (mode !== 'play') return;
  $('#odds').classList.toggle('pending', S.odds && !L?.odds);
  $('#odds').innerHTML = S.odds && L && L.odds ? oddsBar(L.odds[0], M.names) : '';
}
function paintLog() {
  if (!wide() || mode !== 'play' || !M || !L) return ($('#log').innerHTML = '');
  const ev = M.games.length ? game().ev : [];
  const e = $('#log');
  e.innerHTML = ev
    .map((v) =>
      v.k === 'm'
        ? `<div><img src="${faces[v.p]}" alt=""><b>${v.d.join('-')}</b><span>${note(v.mv)}</span>${S.tutor && v.A && v.A.err >= 0.02 ? `<span class="chip g${grade(v.A.err)}">${GR[grade(v.A.err)]}</span>` : '<span></span>'}</div>`
        : `<div><img src="${faces[v.p]}" alt=""><b>x${v.v * 2}</b><span>Doubled, ${v.r === 't' ? 'taken' : 'passed'}</span><span></span></div>`,
    )
    .join('');
  e.scrollTop = 1e6;
}

/* arrows for a play */
function arrowsOf(p, mv, col, dash) {
  const seen = {},
    land = {};
  return mv.map((m) => {
    const k = (seen[m[0]] = (seen[m[0]] || 0) + 1),
      j = (land[m[1]] = (land[m[1]] || 0) + 1);
    return { pl: p, from: m[0], to: m[1], col, dash, k: k - 1, j: j - 1 };
  });
}
function mergeMv(mv) {
  const c = mv.map((m) => m.slice());
  for (let i = 0; i < c.length; i++)
    for (let j = 0; j < c.length; j++)
      if (i !== j && c[i] && c[j] && c[i][1] === c[j][0] && c[i][1] > 0) {
        c[i][1] = c[j][1];
        c.splice(j, 1);
        i = -1;
        break;
      }
  return c;
}
const BEST = '#7fe3a8',
  MINE = '#ffb14d';
function preview(p, base, c, col) {
  const pos = Array.isArray(base) ? base : dec(base, p);
  board.pos = pos.map((x) => x.slice());
  board.last = [];
  board.sel = null;
  board.dests = [];
  board.arrows = arrowsOf(p, mergeMv(c.mv), col);
  board.dirty();
}
const loseTxt = (A) =>
  A.em >= 0.001 && M && M.len > 1
    ? `${pct(A.em, 1)} of your match chances`
    : `${A.err.toFixed(3)} points on average`;
function gridHTML(f, title) {
  let h = '';
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++) {
      const i = E.ROLLS.findIndex((r) => r[0] === Math.max(a, b) && r[1] === Math.min(a, b));
      const k = f.contact ? f.list[i] : '';
      h += `<i class="${k}">${a}${b}</i>`;
    }
  return `<div><h3>${title}</h3><div class="rg">${h}</div></div>`;
}
const afterOf = (b, c) => {
    let q = Int8Array.from(b, (x) => parseInt(x, 36));
    for (const m of c.mv) q = E.applyStep(q, m[0], m[1]).pos;
    return Array.from(q, (v) => v.toString(36)).join('');
  },
  withB = (b, c) => Object.assign({}, c, { b: afterOf(b, c) });
function whyHTML(b, best, mine) {
  best = withB(b, best);
  mine = withB(b, mine);
  const x = explain(E, b, best, mine);
  const c = CONCEPTS[x.concept];
  return `<ul class="why">${x.why.map((w) => `<li>${esc(w.t)}</li>`).join('')}</ul>${x.A.contact || x.B.contact ? `<div class="grids">${gridHTML(x.B, `Your play: ${x.B.shots ? 'hit by ' + x.B.shots + ' of 36' : 'no shots'}`)}${gridHTML(x.A, `Best: ${x.A.shots ? 'hit by ' + x.A.shots + ' of 36' : 'no shots'}`)}</div><p class="soft" style="font-size:14px">Every roll they could throw next. Coloured in the accent if it hits you${x.A.dance || x.B.dance ? ', green if they stay on the bar' : ''}.</p>` : ''}<div class="lesson"><b>${esc(c[0])}</b>${esc(c[1])}</div>`;
}
function rowsHTML(A, sel) {
  const mine = A.c[A.i],
    best = A.c[0],
    row = (c, tag, k) =>
      `<button class="mvr ${sel === k ? 'on' : ''}" data-act="pv${k}"><span class="tag">${tag}</span><b>${note(c.mv)}</b><span>${pct(c.pr[0], 1)}</span><span class="bar"><i class="${k ? 'bad' : ''}" style="width:${c.pr[0] * 100}%"></i></span></button>`;
  return `<div class="cmp">${row(best, 'Best', 0)}${row(mine, 'Yours', 1)}</div>`;
}

async function tutorMove(ev, A, base) {
  const g = grade(A.err),
    tk = token;
  snd.note();
  let sel = 0,
    why = false;
  const names = ['', 'A small slip', 'That is an error', 'That is a blunder'];
  const paint = () => {
    panel(
      `<div class="ph"><div><h2>${names[g] || 'There is better'}</h2><p class="soft">It costs ${loseTxt(A)}.<span class="xs"> The percentages are your chance to win this game.</span></p></div><button class="txt" data-act="why">${why ? 'Less' : 'Why?'}</button></div>${rowsHTML(A, sel)}<div class="row"><button class="btn pri" data-act="back">Try again</button><button class="btn" style="background:var(--panel2)" data-act="best">Play best</button><button class="btn" style="background:var(--panel2)" data-act="keep">Keep mine</button></div>${why ? whyHTML(ev.b, A.c[0], A.c[A.i]) : ''}`,
    );
    preview(ev.p, base, A.c[sel ? A.i : 0], sel ? MINE : BEST);
  };
  acts([]);
  say('');
  $('#odds').hidden = true;
  paint();
  while (true) {
    const a = await ask('tutor');
    if (tk !== token) return 'keep';
    if (a === 'pv0' || a === 'pv1') {
      sel = +a[2];
      const t = $('#panel .panel').scrollTop;
      paint();
      $('#panel .panel').scrollTop = t;
    } else if (a === 'why') {
      why = !why;
      paint();
    } else {
      closePanel();
      $('#odds').hidden = false;
      board.arrows = [];
      if (a === 'keep') {
        L.pos = unp(
          Int8Array.from(afterOf(ev.b, A.c[A.i]), (c) => parseInt(c, 36)),
          ev.p,
        );
        showPos();
        board.dice.forEach((d) => (d.used = true));
      }
      return a;
    }
  }
}
async function tutorCube(q, act, err) {
  const tk = token;
  snd.note();
  const t = {
    n: q.take ? 'You should double' : 'Double. They should pass',
    d: q.tg ? 'Too good to double' : 'Too early to double',
    t: 'You should pass',
    p: 'You should take',
  }[act];
  const lab = {
    n: ['Double now', 'Roll anyway'],
    d: ['Just roll', 'Double anyway'],
    t: ['Pass', 'Take anyway'],
    p: ['Take', 'Pass anyway'],
  }[act];
  panel(
    `<span class="chip g${grade(err)}">${GR[grade(err)]}</span><h2 style="margin-top:6px">${t}</h2><ul class="why"><li>${esc(cubeWhy(q, act))}</li></ul><div class="lesson"><b>${CONCEPTS.cube[0]}</b>${CONCEPTS.cube[1]}</div><div class="row"><button class="btn pri" data-act="best">${lab[0]}</button><button class="btn" style="background:var(--panel2)" data-act="keep">${lab[1]}</button></div>`,
  );
  acts([]);
  say('');
  const a = await ask('tutor');
  if (tk === token) closePanel();
  return a;
}

function showHint(r, k, b, p) {
  hint.r = [r, b, p];
  if (!wide()) acts([]);
  panel(
    `<div class="ph"><div><h2>Best plays</h2></div><button class="txt" data-act="hclose">Close</button></div><div class="cmp">${r.c
      .slice(0, 3)
      .map(
        (c, i) =>
          `<button class="mvr ${i === k ? 'on' : ''}" data-act="h${i}"><span class="tag">${i ? '−' + (r.c[0].eq - c.eq).toFixed(3) : 'Best'}</span><b>${note(c.mv)}</b><span>${pct(c.pr[0], 1)}</span><span class="bar"><i style="width:${c.pr[0] * 100}%"></i></span></button>`,
      )
      .join(
        '',
      )}</div>${hintReason(b, r.c, k)}<button class="btn pri" style="width:100%" data-act="hplay${k}">Play ${note(r.c[k].mv)}</button>`,
  );
  preview(p, b, r.c[k], BEST);
  board.selPl = p;
}
async function playHint(c) {
  if (!U || U.busy || enc(U.p, L.pos) !== hint.r[1]) return;
  closePanel();
  board.arrows = [];
  const path = [];
  let pos = p52(U.p, L.pos),
    rest = U.rest;
  for (const m of c.mv) {
    const s = E.legalSteps(pos, rest).find((s) => s.from === m[0] && s.to === m[1]) || null;
    if (!s) break;
    path.push(s);
    pos = s.pos;
    rest = s.rest;
  }
  showPos();
  await doSteps(path);
}
function askDice(p) {
  return new Promise(async (r) => {
    let a = 0;
    acts([]);
    say(`${nameOf(p)}: enter the first die`);
    const f = () => acts([1, 2, 3, 4, 5, 6].map((n) => ({ id: 'n' + n, label: n })));
    f();
    while (true) {
      const x = await ask('dice');
      if (x[0] !== 'n') continue;
      if (!a) {
        a = +x[1];
        say(`${nameOf(p)}: ${a}, and the second die`);
      } else {
        const b = +x[1];
        r([Math.max(a, b), Math.min(a, b)]);
        return;
      }
    }
  });
}

function showResult(over) {
  const l = L.last,
    me = M.mode === 'cpu',
    w = nameOf(l.w),
    kind = {
      gammon: 'a gammon',
      backgammon: 'a backgammon',
      pass: 'on a pass',
      single: '',
      resign: 'by resignation',
    }[l.kind];
  (me && l.w === 1 ? snd.lose : snd.win)();
  const verb = w === 'You' ? 'win' : 'wins';
  board.clear();
  board.dice = [];
  board.dirty();
  say('');
  acts([]);
  const yay = over && (!me || l.w === 0),
    tk = token;
  if (yay) board.rain(l.w, l.kind);
  setTimeout(
    () => {
      if (tk !== token || !M) return;
      sheet(
        `<h2>${esc(w)} ${verb} ${over && M.len > 1 ? 'the match' : 'the game'}</h2><p class="soft">${plural(l.pts, 'point')}${kind ? ', ' + kind : ''}. ${M.len > 1 ? `Score ${M.score[0]} to ${M.score[1]}, match to ${M.len}.` : ''}${!over && M.craw === 1 ? ' Next is the Crawford game: no doubling.' : ''}</p>${over && M.career ? careerResult(M) : ''}${over ? prize(M) : ''}<div class="stack">${over ? '<button class="btn pri" data-act="review">Coach report & breakdown</button><button class="btn" style="background:var(--panel2)" data-act="again">' + (M.career ? 'Back to career' : 'Play again') + '</button><button class="btn" style="background:var(--panel2)" data-act="home">Main menu</button>' : '<button class="btn pri" data-act="next">Next game</button><button class="btn" style="background:var(--panel2)" data-act="review">Review so far</button>'}</div>`,
        (a) => {
          if (a === 'next') answer('next');
          if (a === 'review') review(M, !over);
          if (a === 'home') home();
          if (a === 'again' && M.career) {
            home();
            return career();
          }
          if (a === 'again')
            newMatch({ names: M.names, mode: M.mode, len: M.len, opp: M.opp, cubeOn: S.cubeOn });
        },
        true,
      );
    },
    yay ? 1900 : 600,
  );
}
function gameMenu() {
  if (mode !== 'play') return;
  const p = L.phase === 'over' ? 0 : M.mode === 'cpu' ? 0 : L.turn;
  sheet(
    `<h2>Game</h2><div class="stack"><button class="btn" data-act="study">Coach, replay & what if</button><button class="btn" data-act="focus">${$('#game').classList.contains('immersive') ? 'Exit immersive mode' : 'Immersive mode'}</button>${tg('finishHome', 'Automatic bear-off', 'Plays safe home-board races. You still decide doubles.')}${tg('odds', 'Win chances', 'A live bar under the board')}${tg('pips', 'Pip counts')}${tg('sound', 'Sound')}<div class="set col">Speed${seg(
      'speed',
      [
        [0.7, 'Slow'],
        [1, 'Normal'],
        [2, 'Fast'],
        [6, 'Instant'],
      ],
    )}</div>${
      innerWidth < 700 && innerHeight > innerWidth
        ? `<div class="set col">Board${seg('layout', [
            ['wide', 'Classic'],
            ['tall', 'Tall, bigger pieces'],
          ])}</div>`
        : ''
    }<div style="height:6px"></div><button class="btn pri" data-act="close">Back to the game</button><button class="btn" style="background:var(--panel2)" data-act="set">All settings</button><button class="btn" style="background:var(--panel2)" data-act="resign">Resign this game</button><button class="btn" style="background:var(--panel2)" data-act="leave">Save and leave</button></div>`,
    (a) => {
      if (a === 'study') {
        closeSheet();
        return toolsMenu();
      }
      if (a === 'focus') {
        closeSheet();
        return immersive();
      }
      if (a === 'close') closeSheet();
      if (a === 'leave') home();
      if (a === 'set') settings('game');
      if (a === 'resign')
        sheet(
          `<h2>Resign this game?</h2><p class="soft">${esc(nameOf(1 - p))} wins at the value you choose.</p><div class="stack">${[
            ['Single', 1],
            ['Gammon', 2],
            ['Backgammon', 3],
          ]
            .filter((x) => x[1] === 1 || L.pos[p][0] === 0)
            .map(
              ([n, k]) =>
                `<button class="btn" style="background:var(--panel2)" data-act="r${k}">${n}, ${plural(k * L.cube.v, 'point')}</button>`,
            )
            .join('')}<button class="btn pri" data-act="close">Keep playing</button></div>`,
          (b) => {
            if (b === 'close') closeSheet();
            if (b[0] === 'r') {
              closeSheet();
              token++;
              finish(1 - p, +b[1] * L.cube.v, 'resign');
              if (!M.done) loop();
            }
          },
        );
    },
  );
}

/* ---------- controls shared by sheets and settings ---------- */
const tg = (k, t, d) =>
  `<div class="set"><div>${t}${d ? `<small>${d}</small>` : ''}</div><button class="sw" role="switch" aria-checked="${!!S[k]}" aria-label="${t}" data-set="${k}"></button></div>`;
const seg = (k, o, v) =>
  `<div class="seg" role="group">${o.map(([x, l]) => `<button class="${(v === undefined ? S[k] : v) === x ? 'on' : ''}" data-seg="${k}" data-v='${JSON.stringify(x)}'>${l}</button>`).join('')}</div>`;
function changed(k) {
  saveS();
  if (
    ['appearance', 'pieces', 'dieStyle', 'theme', 'swap', 'dir', 'numbers', 'speed', 'layout'].includes(k)
  ) {
    applyTheme();
    fit.k = '';
    fit();
    board.refresh();
  }
  if (mode === 'play') {
    paintAll();
    if (k === 'marks') refreshPlay();
  }
  if (k === 'pieces' || k === 'theme' || k === 'swap') page.again && page.again();
}

/* ---------- home ---------- */
const HEROPOS = [
  { 6: 4, 8: 3, 5: 2, 13: 3, 24: 1, 20: 2 },
  { 6: 5, 8: 2, 7: 2, 13: 3, 24: 2, 4: 1 },
].map((o) => {
  const a = Array(26).fill(0);
  for (const k in o) a[k] = o[k];
  return a;
});
function miniBoard(el, pos, w, h, o) {
  const c = typeof el === 'string' ? $(el) : el;
  const b = createBoard(c);
  b.theme = o?.preview || (o?.theme ? THEMES[o.theme] : styledTheme());
  b.swap = S.swap;
  b.mode = (o && o.mode) || 'side';
  b.numbers = !(o && o.nonum);
  b.pos = pos;
  b.dir = S.dir;
  b.cube = (o && o.cube) || null;
  if (o && o.view) b.view = o.view;
  b.resize(w, h);
  if (o && o.dice) b.setDice(o.dice, o.pl || 0);
  if (o && o.arrows) b.arrows = o.arrows;
  b.dirty();
  return b;
}
function home() {
  onlineClub?.leave();
  if (mode === 'postal' && location.hash.startsWith('#turn='))
    history.replaceState(null, '', location.pathname + location.search);
  token++;
  wait = null;
  U = null;
  if (M && !M.done) saveLive();
  M = null;
  L = null;
  closePanel();
  const s = store.get('live', null);
  const due = DB.deck.filter((d) => d.due <= Date.now()).length;
  show('home');
  $('#home').innerHTML =
    `<div class="hero"><canvas id="hc"></canvas></div><div class="homein"><div class="brand"><h1>Backgammon</h1><button class="profilebtn" data-a="profile" aria-label="Player profile">${playerPicture()}<span>${esc(S.names[0])}<small>${accountID ? 'Profile' : 'Sign in'}</small></span></button></div><div class="menu">${s ? `<button class="btn pri wide" data-a="resume">Continue<small>${esc(s.M.names[1])}, ${s.M.score[0]} to ${s.M.score[1]}</small></button>` : ''}<button class="btn ${s ? '' : 'pri'} wide" data-a="cpu">Play the computer<small>${esc(OPP[S.lastOpp].name)}, ${OPP[S.lastOpp].rank.toLowerCase()}</small></button>${daily().last === dayKey() ? '' : `<button class="btn wide" data-a="dr" data-k="daily">Position of the day<small>${daily().run ? daily().run + ' day streak' : 'New today'}</small></button>`}<button class="btn" data-a="local">Two players</button><button class="btn" data-a="practice">Practice${due ? ` (${due})` : ''}</button><button class="btn" data-a="career">Career</button><button class="btn" data-a="postal">Play by link</button>${onlineClub ? '<button class="btn wide" data-a="online">Online club<small>Play friends or find a ranked game</small></button>' : ''}<button class="btn wide boutique" data-a="shop"><span>Shop</span>${coins(wallet().balance)}</button></div><div class="links"><button data-a="learn">Learn</button><button data-a="stats">Statistics</button><button data-a="settings">Settings</button></div></div>`;
  onlineClub?.onHome();
  const hr = $('.hero').getBoundingClientRect(),
    z = Math.max(hr.width * (wide() ? 1.02 : 1.35), hr.height * 1.25);
  applyTheme();
  miniBoard('#hc', HEROPOS, z, z * 0.8, { dice: [6, 5], cube: { v: 2, owner: 0 } });
}

/* ---------- pages ---------- */
function page(html, tools, back, again) {
  show('page');
  $('#pin').innerHTML = html;
  $('#ptools').innerHTML = tools || '';
  page.back = back || home;
  page.again = again;
  $('#pbody').scrollTop = 0;
}
function repage(fn) {
  const t = $('#pbody').scrollTop;
  fn();
  $('#pbody').scrollTop = t;
}
let pick = null;
function setup(kind) {
  pick = pick && pick.mode === kind ? pick : { mode: kind, opp: S.lastOpp, len: S.lastLen, cubeOn: S.cubeOn };
  const rec = (i) => {
    const l = DB.list.filter((m) => m.mode === 'cpu' && m.opp === i);
    return l.length
      ? `${l.filter((m) => m.win === 0).length} won, ${l.filter((m) => m.win === 1).length} lost`
      : '';
  };
  page(
    kind === 'cpu'
      ? `<h1>Choose an opponent</h1><div class="opps">${OPP.map((o, i) => `<button class="opp ${pick.opp === i ? 'on' : ''}" data-a="opp" data-i="${i}">${portrait(i)}<b>${o.name}</b><span class="dots" aria-label="Strength ${i + 1} of 6">${OPP.map((_, k) => `<i class="${k <= i ? 'f' : ''}"></i>`).join('')}</span><small>${o.rank}. ${o.bio}${rec(i) ? ` You have ${rec(i)}.` : ''}</small></button>`).join('')}</div>`
      : `<h1>Two players</h1><p class="soft">Pass the device back and forth. The first player sits at the bottom.</p><div class="set"><div>First player</div><input class="t" style="width:170px" id="n0" maxlength="14" value="${esc(S.names[0])}"></div><div class="set"><div>Second player</div><input class="t" style="width:170px" id="n1" maxlength="14" value="${esc(S.names[1])}"></div>${tg('rotate', 'Turn the board each turn', 'Each player sees their own side at the bottom')}`,
    '',
    home,
    () => setup(kind),
  );
  $('#pin').insertAdjacentHTML(
    'beforeend',
    `<h2>Match length</h2>${seg(
      '_len',
      [
        [1, '1'],
        [3, '3'],
        [5, '5'],
        [7, '7'],
        [9, '9'],
        [13, '13'],
      ],
      pick.len,
    )}<div style="height:8px"></div>${tg('cubeOn', 'Doubling cube', pick.len === 1 ? 'Not used in a single game' : 'With the Crawford rule')}${tg('tutor', 'Live tutor', 'Points out mistakes as you make them')}<button class="btn pri" style="width:100%;margin-top:20px;min-height:58px;font-size:18px" data-a="start">Start</button>`,
  );
}
function setPicker(key, group) {
  return `<div class="setPicker" role="group" aria-label="${group}">${availableSets(group)
    .map(
      ([id, label]) =>
        `<button data-seg="${key}" data-v='${JSON.stringify(id)}' class="${S[key] === id ? 'on' : ''}" aria-pressed="${S[key] === id}"><canvas data-sample="${id}" aria-hidden="true"></canvas>${label}</button>`,
    )
    .join('')}</div>`;
}
function drawSamples() {
  const t = styledTheme();
  for (const canvas of $$('#pin canvas[data-sample]')) {
    const dice = canvas.closest('[data-seg="dieStyle"]') !== null;
    const set = palettes[canvas.dataset.sample] || (dice ? t.c : THEMES[S.theme].c);
    createBoard(canvas).samplePair({ ...t, [dice ? 'dice' : 'c']: set }, dice);
  }
}
function settings(from) {
  const back =
    from === 'game'
      ? () => {
          show('game');
          mode = 'play';
          paintAll();
          fit.k = '';
          fit();
          if (U) refreshPlay();
        }
      : home;
  page(
    `<h1>Settings</h1><div class="set col">Appearance${seg('appearance', [
      ['system', 'System'],
      ['light', 'Light'],
      ['dark', 'Dark'],
    ])}</div>${tg('haptic', 'Haptic feedback', 'On supported devices')}<div class="set col">Effects volume${seg(
      'volume',
      [
        [0.35, 'Quiet'],
        [0.7, 'Normal'],
        [1, 'Full'],
      ],
    )}</div><h2>Board</h2><div class="themes">${Object.entries(THEMES)
      .filter(([id]) => owned(id))
      .map(
        ([k, t]) =>
          `<button class="th ${S.theme === k ? 'on' : ''}" data-seg="theme" data-v='"${k}"'><canvas id="t_${k}"></canvas><span><b>${t.name}</b><small>${t.note}</small></span></button>`,
      )
      .join('')}</div>
  <div class="set col">Checkers${setPicker('pieces', 'Checkers')}</div><div class="set col">Dice${setPicker('dieStyle', 'Dice')}</div><div class="set col">Your pieces${seg(
    'swap',
    [
      [false, styledTheme().c[0].name],
      [true, styledTheme().c[1].name],
    ],
  )}</div><div class="set col">Bear off to the${seg('dir', [
    [1, 'Right'],
    [-1, 'Left'],
  ])}</div><div class="set col">Board on a phone held upright<small>Tall turns the board on its side, with pieces about a third larger</small>${seg(
    'layout',
    [
      ['wide', 'Classic'],
      ['tall', 'Tall'],
    ],
  )}</div>
  ${tg('numbers', 'Point numbers')}${tg('pips', 'Pip counts')}${tg('odds', 'Win chances', 'Live bar under the board')}${tg('marks', 'Mark movable pieces')}
  <h2>Play</h2><div class="set col">Moving a piece<small>Tap a checker to see its moves. Tap a ring to land, another checker to switch, or the same checker to cancel. Quick tap uses the first die immediately. Tap the dice to swap them. You can always drag.</small>${seg(
    'moveStyle',
    [
      ['pick', 'Pick, then place'],
      ['tap', 'Quick tap'],
    ],
  )}</div><div class="set col">Speed${seg('speed', [
    [0.7, 'Slow'],
    [1, 'Normal'],
    [2, 'Fast'],
    [6, 'Instant'],
  ])}</div>
  ${tg('confirm', 'Confirm each play', 'Tap Done before the turn passes')}${tg('autoRoll', 'Roll automatically', 'When you cannot double')}${tg('autoForced', 'Play forced moves for me')}${tg('finishHome', 'Automatic bear-off', 'Roll and play once home with no contact, pausing for cube decisions')}${tg('autoBear', 'Finish races for me', 'Plays the best move once contact is over')}${tg('rotate', 'Turn the board in two-player games')}${tg('sound', 'Sound')}
  <div class="set col">Dice<small>Random uses your device's secure number generator. Enter by hand lets you use real dice.</small>${seg(
    'dice',
    [
      ['random', 'Random'],
      ['manual', 'Enter by hand'],
    ],
  )}</div>
  <h2>Tutor</h2>${tg('tutor', 'Live tutor', 'Stops you before a mistake counts')}<div class="set col">Speak up for${seg(
    'tutorAt',
    [
      [0.08, 'Blunders'],
      [0.04, 'Errors'],
      [0.02, 'Every slip'],
    ],
  )}</div>${tg('tutorCube', 'Doubling advice')}<div class="set col">Analysis depth<small>Deep looks further ahead and takes a moment longer</small>${seg(
    'depth',
    [
      [0, 'Quick'],
      [1, 'Normal'],
      [2, 'Deep'],
    ],
  )}</div>
  <h2>Your data</h2><p class="soft">Each backup covers the current profile only, including its picture, coins and purchases. Backups include your unfinished match, career, statistics, practice and settings. Copy a backup to move them to another device.</p><div class="row" style="margin-top:12px"><button class="btn" data-a="export">Copy backup</button><button class="btn" data-a="import">Restore</button>${accountID ? '' : '<button class="btn" data-a="wipe">Erase all</button>'}</div>
  <h2>About the engine</h2><p class="soft">Backgammon taught itself by playing over 800,000 games against itself. In 600 test games it broke even with GNU Backgammon on its fast setting. Bear-offs use exact tables, and match scores use the Kazaross XG2 equity table.</p>`,
    '',
    back,
    () => repage(() => settings(from)),
  );
  drawSamples();
  for (const k in THEMES)
    if (owned(k)) miniBoard('#t_' + k, HEROPOS, 230, 178, { theme: k, dice: [3, 1], nonum: 1 });
}

/* ---------- match breakdown ---------- */
let R = null; // {m, sum, live, gi, i, ...}
