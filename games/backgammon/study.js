// Study tools draw on a separate canvas. The active turn never changes.
function studyBoard(pos, d, p = 0, arrows = []) {
  const w = Math.min(540, $('#study').parentElement.clientWidth);
  const b = miniBoard('#study', pos, w, w * 0.8, { arrows });
  b.speed = 1;
  b.setDice(d, p);
  return b;
}
const exitStudy = '<button class="btn wide" data-act="exit">Back to game</button>';
function toolsMenu() {
  if (mode !== 'play' || M.done) return;
  const ready = (U && !U.busy) || wait?.kind === 'roll';
  if (!ready) return toast('Available on your turn');
  sheet(
    `<h2>Study this turn</h2><div class="stack">
 <button class="btn pri" data-act="ask">Ask the coach</button>
 <button class="btn" data-act="try" ${U ? '' : 'disabled'}>What if?${U ? '' : ' · Roll first'}</button>
 <button class="btn" data-act="last" ${lastPlay() ? '' : 'disabled'}>Replay last move</button>
 ${exitStudy}</div>`,
    studyAction,
  );
}
function studyAction(a) {
  if (a === 'ask') return askCoach();
  if (a === 'try') return variation();
  if (a === 'last') return replayLast();
  closeSheet();
}
function lastPlay() {
  return M?.games?.at(-1)?.ev.findLast((e) => e.k === 'm');
}
async function replayLast() {
  const ev = lastPlay();
  if (!ev) return toast('No moves yet');
  if (U?.busy || (!U && wait?.kind !== 'roll')) return toast('Replay is available on your turn');
  const { p, mv, d, b } = ev;
  sheet(
    `<h2>${esc(nameOf(p))} · ${d.join('–')}</h2><p>${mv.length ? note(mv) : 'No legal play'}</p><canvas id="study"></canvas><div class="stack"><button class="btn pri" data-act="last">Replay</button>${exitStudy}</div>`,
    studyAction,
  );
  const c = studyBoard(dec(b, p), d, p, arrowsOf(p, mergeMv(mv), BEST));
  const canvas = $('#study');
  let q = Int8Array.from(b, (v) => parseInt(v, 36));
  await sleep(700);
  for (const m of mv) {
    if (!canvas.isConnected || !$('#shade').classList.contains('on')) return;
    c.arrows = arrowsOf(p, [m], BEST);
    c.dirty();
    await sleep(300);
    const step = E.applyStep(q, m[0], m[1]);
    q = step.pos;
    c.arrows = [];
    await c.step(p, m[0], m[1], step.hit, unp(q, p));
    await sleep(160);
  }
  c.last = mv.map((m) => ({ pl: p, p: m[1] }));
  c.dirty();
}
function askCoach() {
  const p = L.turn,
    q = p52(p, L.pos),
    f = facts(E, q, q),
    [title, tip] = plan(E, q);
  const from = board.sel?.p;
  const options = from ? U.legal.filter((s) => s.from === from) : [];
  const details = options
    .map((s) => {
      const a = facts(E, q, s.pos);
      return `<p><b>${note([[s.from, s.to, s.hit]])}</b> · ${s.hit ? 'Hits a blot. ' : ''}${a.made.length ? 'Makes a point. ' : ''}${a.contact ? a.shots + ' hitting rolls out of 36 before any further move.' : a.pips + ' pips left.'}</p>`;
    })
    .join('');
  sheet(
    `<h2>Ask the coach</h2><div class="clubcard"><b>${title}</b><p>${tip}</p></div>
 ${from ? `<h2>From ${pointName(from)}</h2>${details}` : '<p>Select a checker before opening the coach to explore its moves.</p>'}
 <details open><summary>How is the race?</summary><p>${f.pips} to ${f.opips} pips. ${f.pips === f.opips ? 'Level.' : (f.pips < f.opips ? 'Ahead by ' : 'Behind by ') + Math.abs(f.opips - f.pips) + '.'}</p></details>
 <details><summary>Where am I exposed?</summary><p>${f.contact ? `${f.shots} of 36 rolls hit now. ${f.blots.length ? 'Single checkers on ' + f.blots.join(', ') + '.' : 'No loose checkers.'}${f.bar ? ' Opponent on the bar.' : ''}` : 'Contact is over. Focus on using every pip.'}</p></details>
 <details><summary>What should I build?</summary><p>${f.home} home points held. ${f.prime} consecutive points in your longest block. ${f.contact ? 'Look for builders that can extend it without exposing another checker.' : 'Bring your last checker home before bearing off.'}</p></details>
 <div class="stack">${U ? '<button class="btn pri" data-act="try">Try another line</button>' : ''}${exitStudy}</div>`,
    studyAction,
  );
}
function variation() {
  if (!U || U.busy) return;
  const p = U.p,
    b = enc(p, U.base),
    d = U.d.slice(),
    x = ctxOf(p);
  const start = p52(p, U.base),
    dice = d[0] === d[1] ? Array(4).fill(d[0]) : d;
  const steps = [],
    lines = [];
  function paint() {
    const last = steps.at(-1),
      q = last?.pos || start,
      rest = last?.rest || dice;
    const legal = E.legalSteps(q, rest),
      mv = steps.map((s) => [s.from, s.to, s.hit]);
    sheet(
      `<h2>What if? · ${d.join('–')}</h2><p class="soft">Explore the original roll. Your real turn stays as you left it.</p>
 <canvas id="study"></canvas><b>${mv.length ? note(mv) : 'Tap a checker or choose a move'}</b>
 <div class="choices">${legal.map((s, i) => `<button class="btn" data-act="move${i}">${note([[s.from, s.to, s.hit]])}</button>`).join('')}</div>
 <div id="verdict">${legal.length ? '' : 'Evaluating…'}</div><div class="track">
 <button class="btn" data-act="undo" ${steps.length ? '' : 'disabled'}>Undo variation</button><button class="btn" data-act="reset">Start another line</button>${exitStudy}</div>`,
      (a) => {
        if (a === 'exit') return closeSheet();
        if (a === 'reset') steps.length = 0;
        else if (a === 'undo') steps.pop();
        else steps.push(legal[+a.slice(4)]);
        paint();
      },
    );
    const c = studyBoard(unp(q, p), rest, p);
    c.selPl = p;
    c.movable = [...new Set(legal.map((s) => s.from))];
    c.dirty();
    const canvas = $('#study');
    canvas.studyBoard = c;
    canvas.addEventListener('click', (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.x) * c.w) / rect.width,
        y = ((event.clientY - rect.y) * c.h) / rect.height;
      const z = c.at(x, y),
        n = z.zone === 'point' ? (p === c.view ? z.n : 25 - z.n) : z.zone === 'off' ? 0 : 25;
      const step = legal.find((s) => s.from === c.sel?.p && s.to === n);
      if (step && !(c.movable.includes(n) && c.onStack(x, y, p, n))) {
        steps.push(step);
        paint();
        return;
      }
      c.sel = c.sel?.p !== n && c.movable.includes(n) ? { pl: p, p: n } : null;
      c.dests = legal.filter((s) => s.from === c.sel?.p).map((s) => ({ to: s.to }));
      c.dirty();
    });
    const out = $('#verdict');
    if (!legal.length)
      live.run('an', { b, d, x, mv, depth: S.depth }).then((A) => {
        if (!out.isConnected) return;
        const label = note(mv);
        if (!lines.some((l) => l.label === label)) lines.push({ label, pr: A.pr[0] });
        out.innerHTML = `<h2>${A.i ? 'Best move · ' + note(A.c[0].mv) : 'Best move found'}</h2>${lines.map((l) => `<p>${l.label} · ${pct(l.pr, 1)} win chance</p>`).join('')}${A.i ? whyHTML(b, A.c[0], A.c[A.i]) : ''}`;
      });
  }
  paint();
}
function coachReport(m, s) {
  if (s.left || !m.done) return '';
  const a = s.P[0],
    b = s.P[1],
    weak = leaks([m])[0];
  const move = s.keys.find((k) => k.p === 0 && k.k === 'm');
  const phase = Object.entries(a.ph).sort((a, b) => b[1][1] - a[1][1])[0];
  const topic = weak && CONCEPTS[weak[0]];
  return `<div class="clubcard report"><div class="eyebrow">Coach report · ${esc(m.names[0])}</div>
 <h2>Best plays · ${a.best} of ${a.n - a.cbN}</h2>
 <p>${phase && phase[1][1] > 0 ? 'Most checker equity slipped away in the ' + phase[0].toLowerCase() + '.' : 'No measurable checker loss recorded.'} ${a.fix ? plural(a.fix, 'tutor correction') + '.' : ''}</p>
 <p>${topic ? `<b>${topic[0]}</b> · ${topic[1]}` : weak ? 'Review the timing of your doubles.' : 'No major errors found. Try a stronger opponent or turn the tutor off.'}</p>
 <p>${a.lm >= b.lm ? 'The dice favored you or were even.' : 'You faced the tougher rolls.'} ${a.em <= b.em ? 'Your decisions cost no more than your opponent’s.' : 'Your opponent gave up less winning probability.'}</p>
 ${move ? `<p>Game ${move.gi + 1} · With ${m.games[move.gi].ev[move.i].d.join('–')}, try <b>${note(m.games[move.gi].ev[move.i].A.c[0].mv)}</b> in place of ${note(m.games[move.gi].ev[move.i].mv)}.</p><button class="btn pri wide" data-a="goto" data-g="${move.gi}" data-i="${move.i}">Review the costliest play</button>` : ''}</div>
 <details><summary>Luck and skill by game</summary><p class="soft">Estimated shifts in match winning chances for ${esc(m.names[0])}. Skill compares decision costs. Luck compares actual rolls with expected rolls.</p>
 ${m.games
   .map((g, i) => {
     const [u, v] = summarize({ ...m, games: [g] }).P;
     return `<h3>Game ${i + 1}</h3>${lsBar(u.lm - v.lm, v.em - u.em, 300)}`;
   })
   .join('')}</details>`;
}
function heatmap() {
  const counts = Array(26).fill(0);
  for (const rec of DB.list)
    if (rec.mode === 'cpu' && rec.M)
      for (const { ev } of flat(rec.M)) {
        if (ev.p || ev.k !== 'm' || !(ev.A?.err >= 0.02)) continue;
        for (const n of new Set(ev.mv.map((m) => m[0]))) counts[n]++;
      }
  const peak = Math.max(...counts);
  if (!peak)
    return '<h2>Mistake heatmap</h2><p class="soft">Your first recorded checker mistake against the computer will appear here.</p>';
  return `<h2>Mistake heatmap</h2><p class="soft">Where your checkers started on plays losing 0.02 equity or more. Tap a colored point to practice a mistake from there. <button class="txt" data-a="heat" data-n="25" ${counts[25] ? '' : 'disabled'}>Bar · ${counts[25]}</button></p>
 <div class="heat">${Array.from({ length: 24 }, (_, i) => (i < 12 ? i + 13 : 24 - i))
   .map(
     (n) =>
       `<button data-a="heat" data-n="${n}" aria-label="Point ${n}, ${counts[n]} mistakes" ${counts[n] ? '' : 'disabled'} style="--intensity:${Math.round((counts[n] / peak) * 88)}%"><small>${n}</small><b>${counts[n]}</b></button>`,
   )
   .join('')}</div>`;
}

function heatPractice(n) {
  const cards = [];
  for (const rec of DB.list)
    if (rec.mode === 'cpu' && rec.M)
      for (const { g, ev } of flat(rec.M)) {
        if (!ev.p && ev.k === 'm' && ev.A?.err >= 0.02 && ev.mv.some((m) => m[0] === n))
          cards.push({ b: ev.b, d: ev.d, x: evCtx(rec.M, g, ev) });
      }
  if (cards.length) {
    drill.heat = cards;
    drill.at = 0;
    drillNext('heat');
  }
}
