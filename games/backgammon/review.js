function review(m, liveMatch) {
  ensureAn(m);
  R = { m, live: liveMatch, gi: 0, i: 0, filter: 'all' };
  reviewPage();
}
function onAnalysed(m, n) {
  paintLog();
  if (R && R.m === m && mode === 'page' && page.again === reviewPage && (n === 0 || n % 12 === 0))
    repage(reviewPage);
}
function flat(m) {
  const a = [];
  m.games.forEach((g, gi) => g.ev.forEach((ev, i) => a.push({ gi, i, ev, g })));
  return a;
}
function graph(m, w, h) {
  // win probability of the match (or game) through time, seen from the first player
  const F = flat(m),
    one = m.len === 1,
    pts = [],
    brk = [];
  let last = one ? 0.5 : null;
  let g0 = -1;
  F.forEach((f, k) => {
    if (f.gi !== g0) {
      g0 = f.gi;
      const sc = f.g.start;
      const x = ctxOf(0, m, sc, f.g.craw, { v: 1, o: null });
      pts.push({
        k,
        v: one
          ? 0.5
          : x.crawford
            ? E.lin(x)[0] * 0.5 + (E.lin(x)[0] + E.lin(x)[1]) * 0.5
            : E.mwcAfter(Object.assign({}, x, { crawford: false }), 0) || 0.5,
        f,
      });
      brk.push(k);
    }
    const A = f.ev.A;
    if (!A) return;
    if (f.ev.k === 'm')
      pts.push({ k: k + 1, v: p0(f.ev, one ? A.pr[0] : A.mwc), f, e: A.err + (A.q ? A.q.err : 0) });
  });
  if (m.done) pts.push({ k: F.length + 1, v: m.win === 0 ? 1 : 0 });
  const N = F.length + 1,
    X = (k) => (k / N) * w,
    Y = (v) => 6 + (1 - v) * (h - 24);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.k).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
  const dots = pts
    .filter((p) => p.e >= 0.08)
    .map(
      (p) =>
        `<circle cx="${X(p.k).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="4.5" fill="${p.f.ev.p ? 'var(--panel)' : 'var(--acc)'}" stroke="var(--acc)" stroke-width="2"/>`,
    )
    .join('');
  return `<svg class="graph" data-graph viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Win chances through the match"><path d="${line}L${w} ${Y(0.5)}L0 ${Y(0.5)}Z" fill="var(--pri)" opacity=".16"/><line x1="0" x2="${w}" y1="${Y(0.5)}" y2="${Y(0.5)}" stroke="var(--line)" stroke-dasharray="3 4"/>${
    m.games.length > 1
      ? brk
          .slice(1)
          .map((k) => `<line x1="${X(k)}" x2="${X(k)}" y1="4" y2="${h - 18}" stroke="var(--line)"/>`)
          .join('')
      : ''
  }${m.games.map((g, i) => (brk[i] != null && m.games.length > 1 && X(brk[i + 1] == null ? N : brk[i + 1]) - X(brk[i]) > 50 ? `<text x="${X(brk[i]) + 4}" y="${h - 4}">Game ${i + 1}</text>` : '')).join('')}<path d="${line}" fill="none" stroke="var(--pri)" stroke-width="2.5" stroke-linejoin="round"/>${dots}<text x="4" y="16">100%</text></svg>`;
}
const sgn = (x, d) => (x >= 0 ? '+' : '−') + (Math.abs(x) * 100).toFixed(d == null ? 1 : d) + '%';
function reviewPage() {
  const m = R.m,
    s = (R.sum = summarize(m)),
    [a, b] = s.P,
    n = m.names,
    w = (show('page'), Math.max(280, $('#pin').clientWidth));
  const you = m.mode === 'cpu';
  const ph = ['Opening', 'Middle game', 'Race', 'Bear-off'];
  const netL = a.lm - b.lm,
    netS = b.em - a.em;
  const best = s.keys.slice(0, 8);
  const kind = { n: 'missed double', d: 'wrong double', t: 'wrong take', p: 'wrong pass' };
  const title = m.done
    ? `${m.names[m.win]} ${m.names[m.win] === 'You' ? 'won' : 'won'} ${m.score[m.win]} to ${m.score[1 - m.win]}`
    : 'The match so far';
  const pr = (x) => (x.n ? x.pr.toFixed(1) : '–'),
    tr = (l, x, y) => `<tr><td>${l}</td><td>${x}</td><td>${y}</td></tr>`;
  const story = () => {
    if (!m.done) return '';
    const win = m.win,
      lk = win === 0 ? netL : -netL,
      sk = win === 0 ? netS : -netS,
      W = n[win] === 'You' ? 'You' : n[win];
    if (lk > 0.08 && sk < -0.03) return `${W} won with the dice. ${n[1 - win]} played the better backgammon.`;
    if (sk > 0.05 && lk < -0.05) return `${W} earned it: better play, against the luck.`;
    if (sk > lk && sk > 0.05) return `${W} won mainly by making fewer mistakes.`;
    if (lk > 0.1 && sk > 0.05) return `${W} had the better dice and played better too.`;
    if (lk > 0.15) return `${W} had the dice. The play itself was close.`;
    return 'A close match on both counts.';
  };
  page(
    `<h1>${esc(title)}</h1><p>${esc(story())}</p>${coachReport(m, s)}${s.left ? `<p class="soft" style="margin-top:8px"><span class="spin"></span> Analysing, ${plural(s.left, 'decision')} to go</p>` : ''}
  <h2>${m.len === 1 ? 'Chance to win' : 'Chance to win the match'}</h2>${graph(m, w, 210)}${turningPoints(m)}<p class="soft" style="font-size:14px">${esc(n[0])} at the top, ${esc(n[1])} at the bottom. Dots are blunders. Tap anywhere to open that moment.</p>
  <h2>How well each side played</h2><div class="big"><div><b>${pr(a)}</b><span>${esc(n[0])}: ${a.n ? levelOf(a.pr).toLowerCase() : 'no data'}</span></div><div><b>${pr(b)}</b><span>${esc(n[1])}: ${b.n ? levelOf(b.pr).toLowerCase() : 'no data'}</span></div></div><p class="soft" style="font-size:14px">Performance rating: average mistake per decision. Lower is better, and under 5 is world class.${a.fix || b.fix ? ` ${[a, b].map((x, i) => (x.fix ? `The tutor caught ${plural(x.fix, 'mistake')} for ${n[i] === 'You' ? 'you' : esc(n[i])}. Without it the rating would be ${x.rawpr.toFixed(1)}.` : '')).join(' ')}` : ''}</p>
  ${m.done && !s.left ? `<h2>Skill or luck?</h2>${lsBar(netL, netS, w)}<p class="soft" style="font-size:14px">From an even start, the dice moved ${esc(n[0] === 'You' ? 'your' : n[0] + "'s")} winning chances by ${sgn(netL, 0)} and the difference in play moved them by ${sgn(netS, 0)}.</p>` : ''}
  ${
    best.length
      ? `<h2>Moments that decided it</h2>${best
          .map((k) => {
            const ev = m.games[k.gi].ev[k.i];
            return `<button class="moment" data-a="goto" data-g="${k.gi}" data-i="${k.i}"><span class="chip g${grade(k.e)}">${GR[grade(k.e)]}</span><span>${esc(n[k.p])}: ${k.k === 'm' ? `${ev.d.join('-')}, ${note(ev.mv)}` : kind[k.k]}<small>${m.games.length > 1 ? `Game ${k.gi + 1}, ` : ''}${k.k === 'm' && ev.A ? 'best was ' + note(ev.A.c[0].mv) : 'move ' + (k.i + 1)}</small></span><span class="v">−${(k.em * 100).toFixed(1)}%</span></button>`;
          })
          .join('')}`
      : ''
  }
  ${leaksHTML(leaks([m]), you ? 'What to work on' : esc(n[0]) + ': what to work on')}
  <button class="btn pri" style="width:100%;margin-top:18px" data-a="goto" data-g="0" data-i="0">Step through every move</button>
  <h2>Side by side</h2><table><tr><th></th><th>${esc(n[0])}</th><th>${esc(n[1])}</th></tr>
  ${tr('Best play found', a.n ? pct(a.best / Math.max(1, a.n - a.cbN)) : '–', b.n ? pct(b.best / Math.max(1, b.n - b.cbN)) : '–')}${tr('Blunders', a.g[3], b.g[3])}${tr('Errors', a.g[2], b.g[2])}${tr('Slips', a.g[1], b.g[1])}${tr('Match chances given away', pct(a.em, 1), pct(b.em, 1))}${m.cubeOn ? tr('Cube mistakes', a.ncb, b.ncb) : ''}${ph
    .filter((p) => a.ph[p] || b.ph[p])
    .map((p) =>
      tr(
        `${p} rating`,
        a.ph[p] ? ((a.ph[p][1] / a.ph[p][0]) * 500).toFixed(1) : '–',
        b.ph[p] ? ((b.ph[p][1] / b.ph[p][0]) * 500).toFixed(1) : '–',
      ),
    )
    .join('')}</table>
  <h2>The dice</h2><table><tr><th></th><th>${esc(n[0])}</th><th>${esc(n[1])}</th></tr>${tr('Total luck', sgn(a.lm), sgn(b.lm))}${tr('Average luck per roll', a.rolls ? sgn(a.lm / a.rolls, 2) : '–', b.rolls ? sgn(b.lm / b.rolls, 2) : '–')}${tr('Rolls', a.rolls, b.rolls)}${tr('Doubles', `${a.dbl} (${a.rolls ? pct(a.dbl / a.rolls) : 0})`, `${b.dbl} (${b.rolls ? pct(b.dbl / b.rolls) : 0})`)}${tr('Average pips per roll', a.rolls ? (a.pips / a.rolls).toFixed(1) : '–', b.rolls ? (b.pips / b.rolls).toFixed(1) : '–')}${tr('Hits', a.hits, b.hits)}${tr('Turns with no move', a.dance, b.dance)}</table>
  ${
    a.lucky && b.lucky
      ? `<div class="big" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${[
          [a.lucky, 0, 'luckiest'],
          [a.unlucky, 0, 'unluckiest'],
          [b.lucky, 1, 'luckiest'],
          [b.unlucky, 1, 'unluckiest'],
        ]
          .map(
            ([k, p, t]) =>
              `<button style="text-align:left" data-a="goto" data-g="${k.gi}" data-i="${k.i}"><b style="font:400 30px Federo;display:block">${k.d.join('-')}</b><span class="soft" style="font-size:14px">${esc(n[p] === 'You' ? 'Your' : n[p] + "'s")} ${t} roll, ${sgn(k.v)}</span></button>`,
          )
          .join('')}</div>`
      : ''
  }
  ${m.games.length > 1 ? `<h2>Games</h2>${m.games.map((g, i) => `<button class="moment" data-a="goto" data-g="${i}" data-i="0"><span>${i + 1}</span><span>${g.res ? `${esc(n[g.res.w])}, ${plural(g.res.pts, 'point')}<small>${{ single: 'Borne off', gammon: 'Gammon', backgammon: 'Backgammon', pass: 'Double passed', resign: 'Resigned' }[g.res.kind]}</small>` : 'In progress'}</span><span class="soft">${g.start[0]} to ${g.start[1]}</span></button>`).join('')}` : ''}
  <div class="row" style="margin-top:22px"><button class="btn" data-a="copylog">Copy move list</button>${m.done ? '<button class="btn" data-a="rematch">Play again</button>' : ''}</div>`,
    '',
    R.live
      ? () => {
          show('game');
          mode = 'play';
          loop();
        }
      : R.from || home,
    reviewPage,
  );
}
function lsBar(l, s, w) {
  const mx = Math.max(0.3, Math.abs(l), Math.abs(s));
  const row = (t, v) =>
    `<div style="display:grid;grid-template-columns:48px 1fr 58px;gap:8px;align-items:center;margin:6px 0"><span>${t}</span><div class="split"><i style="position:absolute;left:50%;top:0;bottom:0;width:2px;background:var(--ink);opacity:.35"></i><i style="position:absolute;top:0;bottom:0;border-radius:6px;background:${v >= 0 ? 'var(--good)' : 'var(--acc)'};${v >= 0 ? 'left:50%' : 'right:50%'};width:${(Math.abs(v) / mx) * 50}%"></i></div><b style="text-align:right">${sgn(v, 0)}</b></div>`;
  return row('Skill', s) + row('Luck', l);
}

/* which ideas cost the first player most */
function leaks(ms) {
  const t = {};
  for (const m of ms)
    for (const g of m.games)
      for (const ev of g.ev) {
        const A = ev.A;
        if (!A) continue;
        let id = null,
          e = 0;
        if (ev.k === 'm' && ev.p === 0) {
          if (A.err >= 0.02) {
            if (!A.cc) A.cc = explain(E, ev.b, withB(ev.b, A.c[0]), withB(ev.b, A.c[A.i])).concept;
            id = A.cc;
            e = A.err;
          }
          if (A.q && A.q.err >= 0.02) {
            const q = (t.cube = t.cube || [0, 0]);
            q[0]++;
            q[1] += A.q.err;
          }
        } else if (ev.k === 'c') {
          id = 'cube';
          e = ev.p === 0 ? A.de : A.te;
          if (e < 0.02) id = null;
        }
        if (id) {
          const q = (t[id] = t[id] || [0, 0]);
          q[0]++;
          q[1] += e;
        }
      }
  return Object.entries(t).sort((a, b) => b[1][1] - a[1][1]);
}
function leaksHTML(l, title) {
  if (!l.length) return '';
  const mx = l[0][1][1];
  return `<h2>${title}</h2>${l
    .slice(0, 3)
    .map(
      ([k, v]) =>
        `<div style="margin:10px 0 14px"><div style="display:flex;gap:10px"><b style="flex:1">${CONCEPTS[k][0]}</b><span class="soft">${plural(v[0], 'mistake')}</span></div><div class="split" style="height:9px;margin:5px 0"><i style="width:${(v[1] / mx) * 100}%;background:var(--acc)"></i></div><p class="soft" style="font-size:15px">${CONCEPTS[k][1]}</p></div>`,
    )
    .join('')}`;
}

/* stepping through moves on the big board */
function goto_(gi, i) {
  R.gi = gi;
  R.i = i;
  R.sel = null;
  R.why = false;
  R.roll = null;
  show('game');
  mode = 'review';
  applyTheme();
  fit.k = '';
  $('#odds').innerHTML = '';
  $('#log').innerHTML = '';
  paintReview();
  fit();
}
function paintReview() {
  const m = R.m,
    g = m.games[R.gi],
    ev = g.ev[R.i],
    A = ev.A,
    n = m.names;
  $('#tut').hidden = true;
  $('#mid').innerHTML =
    `${m.games.length > 1 ? `Game ${R.gi + 1}, m` : 'M'}ove ${R.i + 1} of ${g.ev.length}<small>${g.start[0]} to ${g.start[1]}${m.len > 1 ? ', match to ' + m.len : ''}</small>`;
  board.clear();
  board.view = 0;
  const pos = dec(ev.b, ev.p);
  board.pos = pos;
  board.cube = m.cubeOn && g.craw !== 1 ? { v: ev.v, owner: ev.o } : null;
  let h = '';
  const F = flat(m),
    at = F.findIndex((f) => f.gi === R.gi && f.i === R.i);
  if (ev.k === 'm') {
    const d = ev.d;
    board.setDice(d[0] === d[1] ? [d[0], d[0], d[0], d[0]] : d, ev.p);
    const sel = R.sel == null ? (A ? A.i : -1) : R.sel;
    if (A && ev.mv.length) board.arrows = arrowsOf(ev.p, mergeMv(A.c[sel].mv), sel === 0 ? BEST : MINE);
    if (!ev.mv.length) h = `<h2>${esc(n[ev.p])} rolled ${d.join('-')}</h2><p class="soft">No legal move.</p>`;
    else if (!A) h = '<p><span class="spin"></span> Analysing this move</p>';
    else {
      const gr = grade(A.err);
      const bestI = A.i === 0;
      h = `<div class="ph"><div><h2>${bestI ? 'Best play' : gr ? GR[gr] : 'Good play'}</h2><p class="soft">${esc(n[ev.p])} rolled ${d.join('-')}, luck ${sgn(A.lm)}.${bestI ? '' : ` Cost ${pct(A.em, 1)}${m.len > 1 ? ' of the match' : ''}.`}</p></div>${A.n > 1 && !R.roll ? '<button class="txt" data-act="rollout">Roll out</button>' : ''}${!bestI ? `<button class="txt" data-act="why">${R.why ? 'Less' : 'Why?'}</button>` : ''}</div>`;
      if (R.roll) h += `<div class="lesson"><b>Rolled out to the end</b>${R.roll}</div>`;
      if (R.why && !bestI) h += whyHTML(ev.b, A.c[0], A.c[A.i]);
      h += `<div class="cmp slim">${A.c.map((c, k) => `<button class="mvr ${k === sel ? 'on' : ''}" data-act="c${k}"><span class="tag">${k ? '−' + (A.c[0].eq - c.eq).toFixed(3) : 'Best'}</span><b>${note(c.mv)}${k === A.i ? ' (played)' : ''}</b><span>${pct(c.pr[0], 1)}</span><span class="bar"><i class="${k === A.i && k ? 'bad' : ''}" style="width:${c.pr[0] * 100}%"></i></span></button>`).join('')}</div><p class="soft" style="font-size:14px">Win ${pct(A.c[sel].pr[0], 1)}, gammon ${pct(A.c[sel].pr[1], 1)}. Lose ${pct(1 - A.c[sel].pr[0], 1)}, gammon ${pct(A.c[sel].pr[3], 1)}.</p>`;
      if (A.q && A.q.err >= 0.02)
        h += `<div class="lesson"><b>Missed double</b>${esc(cubeWhy(A.q, 'n'))}</div>`;
    }
  } else {
    board.dice = [];
    board.cube = { v: ev.v * 2, owner: null, offer: 1 - ev.p };
    h = !A
      ? '<p><span class="spin"></span> Analysing this double</p>'
      : `<h2>${esc(n[ev.p])} doubled to ${ev.v * 2}, ${ev.r === 't' ? 'taken' : 'passed'}</h2><ul class="why"><li>${A.de >= 0.02 ? 'The double was wrong. ' + esc(cubeWhy(A, 'd')) : `The double was right, with ${pct(A.pr[0])} to win.`}</li><li>${A.te >= 0.02 ? (ev.r === 't' ? 'The take was wrong. ' : 'The pass was wrong. ') + esc(cubeWhyT(A, ev.r)) : `The ${ev.r === 't' ? 'take' : 'pass'} was right.`}</li></ul><table><tr><td>No double</td><td>${A.nd.toFixed(3)}</td></tr><tr><td>Double, take</td><td>${A.dt.toFixed(3)}</td></tr><tr><td>Double, pass</td><td>1.000</td></tr></table>`;
  }
  $('#panel').innerHTML = `<div class="panel" id="rvp">${h}</div>`;
  $('#game').classList.remove('paneled');
  $('#odds').innerHTML = A && ev.k === 'm' ? oddsBar(p0(ev, A.pr[0]), n) : '';
  plates(n, pos, g.start, ev.p);
  say('');
  acts([
    { id: 'rprev', label: 'Back', off: at <= 0 },
    { id: 'rerr', label: 'Mistake', off: !nextErr(at) },
    { id: 'rnext', label: 'Next', pri: 1, off: at >= F.length - 1 },
  ]);
  board.dirty();
  fit();
  if (!A)
    setTimeout(() => {
      if (mode === 'review' && R.m === m && g.ev[R.i] === ev && ev.A) paintReview();
      else if (mode === 'review' && !ev.A && g.ev[R.i] === ev) paintReview();
    }, 700);
}
const cubeWhyT = (A, r) =>
  r === 't'
    ? cubeWhy(A, 't')
        .replace('They win', 'The doubler wins')
        .replace('so you win', 'so the taker wins')
        .replace('You need', 'It takes')
    : cubeWhy(A, 'p').replace('You still win', 'The taker still wins');
function evErr(ev) {
  const A = ev.A;
  if (!A) return 0;
  return ev.k === 'm' ? Math.max(A.err, A.q ? A.q.err : 0) : Math.max(A.de, A.te);
}
function nextErr(at) {
  const F = flat(R.m);
  for (let k = at + 1; k < F.length; k++) if (evErr(F[k].ev) >= 0.04) return F[k];
  return null;
}
function stepReview(d) {
  const F = flat(R.m),
    at = F.findIndex((f) => f.gi === R.gi && f.i === R.i),
    f = F[at + d];
  if (f) {
    R.gi = f.gi;
    R.i = f.i;
    R.sel = null;
    R.why = false;
    R.roll = null;
    paintReview();
  }
}
async function rollOut() {
  const ev = R.m.games[R.gi].ev[R.i],
    A = ev.A,
    x = evCtx(R.m, R.m.games[R.gi], ev),
    two = A.i ? [0, A.i] : [0, 1];
  R.roll = '<span class="spin"></span> Playing out 720 games for each play';
  paintReview();
  const out = [];
  for (const k of two) {
    if (!A.c[k]) continue;
    out.push([k, await live.run('rollout', { b: afterOf(ev.b, A.c[k]), x, n: 720 })]);
    if (R.m.games[R.gi].ev[R.i] !== ev || mode !== 'review') return;
  }
  R.roll = out
    .map(
      ([k, r]) =>
        `${note(A.c[k].mv)} wins ${pct(r.pr[0], 1)}, equity ${r.eq.toFixed(3)} ± ${r.se.toFixed(3)}`,
    )
    .join('<br>');
  paintReview();
}
function moveList(m) {
  const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
  return (
    `${m.names[0]} vs ${m.names[1]}, ${m.len} point match\n` +
    m.games
      .map(
        (g, i) =>
          `\nGame ${i + 1}  (${g.start[0]}-${g.start[1]})\n` +
          g.ev
            .map(
              (ev, k) =>
                pad(`${k + 1}.`, 5) +
                pad(m.names[ev.p], 12) +
                (ev.k === 'm'
                  ? `${ev.d.join('')}: ${note(ev.mv)}${ev.A && ev.A.err >= 0.02 ? `   [${GR[grade(ev.A.err)]} ${ev.A.err.toFixed(3)}, best ${note(ev.A.c[0].mv)}]` : ''}`
                  : `Doubles to ${ev.v * 2}, ${ev.r === 't' ? 'take' : 'pass'}`),
            )
            .join('\n') +
          (g.res ? `\n${m.names[g.res.w]} wins ${plural(g.res.pts, 'point')}` : ''),
      )
      .join('\n')
  );
}

/* ---------- practice ---------- */
