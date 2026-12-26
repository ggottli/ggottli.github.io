function milestones() {
  const a = DB.list.filter((m) => m.mode === 'cpu'),
    w = a.filter((m) => m.win === 0),
    T = store.get('drill', { seen: 0, right: 0 }),
    res = (f) =>
      DB.list.some(
        (m) => m.mode === 'cpu' && m.M && m.M.games.some((g) => g.res && g.res.w === 0 && f(g.res)),
      ),
    P = (m) => m.sum && m.sum.P[0];
  let c = 0,
    bs = 0;
  a.forEach((m) => {
    c = m.win === 0 ? c + 1 : 0;
    bs = Math.max(bs, c);
  });
  const paid = locker.awards;
  return [
    ['First accurate practice play', T.right >= 1],
    ['Solve ten positions', T.right >= 10],
    ['Win against all six opponents', OPP.every((_, i) => w.some((m) => m.opp === i))],
    ['First world tour win', season().city > 0],
    ['Earn a promotion', season().tier > 0 || season().crowns > 0],
    ['Tour champion', season().city === 6],
    ['Masters champion', season().crowns > 0],
    ['Five in a day', training().sets > 0],
    ['Challenge specialist', training().solved >= 7],
    ['Win a backgammon', res((g) => g.kind === 'backgammon')],
    [
      'Perfect accuracy · 20+ decisions',
      a.some((m) => m.sum && !m.sum.left && P(m).n >= 20 && P(m).best === P(m).n && !P(m).fix && !P(m).cb),
    ],
    ['Cup winner', careerState().titles > 0],
    ['First win', w.length > 0],
    ...OPP.map((o, i) => [`Beat ${o.name}`, w.some((m) => m.opp === i)]),
    ['Win a gammon', res((g) => g.kind === 'gammon' || g.kind === 'backgammon')],
    ['Win a match to 7 or more', w.some((m) => m.len >= 7)],
    ['Win five matches in a row', bs >= 5],
    ['A match without a blunder', a.some((m) => P(m) && !m.sum.left && P(m).n >= 20 && !P(m).g[3])],
    [
      'Rating under 10, no tutor',
      a.some((m) => P(m) && !m.sum.left && !m.tutor && P(m).n >= 20 && P(m).pr < 10),
    ],
    [
      'Rating under 5, no tutor',
      a.some((m) => P(m) && !m.sum.left && !m.tutor && P(m).n >= 20 && P(m).pr < 5),
    ],
    ['Win against the luck', w.some((m) => P(m) && !m.sum.left && P(m).lm < m.sum.P[1].lm - 0.1)],
    ['Solve 50 positions', T.right >= 50],
    ['Seven days of the daily position', daily().best >= 7],
  ].map(([label, ok]) => [label, ok || paid.includes(label)]);
}
function stats() {
  const all = DB.list.filter((m) => m.mode === 'cpu'),
    w = all.filter((m) => m.win === 0).length;
  let st = 0,
    bs = 0,
    c = 0;
  all.forEach((m) => {
    c = m.win === 0 ? c + 1 : 0;
    bs = Math.max(bs, c);
  });
  st = c;
  const sums = all.filter((m) => m.sum && m.sum.P[0].n),
    tot = (k) => sums.reduce((s, m) => s + k(m.sum.P[0]), 0),
    n = tot((p) => p.n),
    RP = (p) => (p.rawpr == null ? p.pr : p.rawpr),
    pr = n ? tot((p) => RP(p) * p.n) / n : null;
  const rec = sums.slice(-20),
    W = (show('page'), Math.max(280, $('#pin').clientWidth));
  const dice = [0, 0, 0, 0, 0, 0];
  sums.forEach((m) => m.sum.dice[0].forEach((v, i) => (dice[i] += v)));
  const dt = dice.reduce((a, b) => a + b, 0),
    rl = tot((p) => p.rolls);
  let ch = '';
  if (rec.length > 1) {
    const h = 170,
      mx = Math.max(12, ...rec.map((m) => RP(m.sum.P[0]))) * 1.1,
      X = (i) => 26 + (i / (rec.length - 1)) * (W - 44),
      Y = (v) => 8 + (v / mx) * (h - 28);
    ch = `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="Performance rating by match">${[
      5, 10, 20, 30,
    ]
      .filter((v) => v < mx)
      .map(
        (v) =>
          `<line x1="24" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="0" y="${Y(v) + 4}">${v}</text>`,
      )
      .join(
        '',
      )}<path d="${rec.map((m, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(RP(m.sum.P[0])).toFixed(1)}`).join('')}" fill="none" stroke="var(--pri)" stroke-width="2.5"/>${rec.map((m, i) => `<circle cx="${X(i)}" cy="${Y(RP(m.sum.P[0]))}" r="5" fill="${m.win === 0 ? 'var(--good)' : 'var(--acc)'}"/>`).join('')}</svg><p class="soft" style="font-size:14px">Your rating in the last ${rec.length} matches, best at the top. Green dots are wins. Mistakes the tutor caught still count here.</p>`;
  }
  const hist = DB.list.slice().reverse().slice(0, 60);
  const ph = {};
  sums.forEach((m) => {
    for (const k in m.sum.P[0].ph) {
      const q = (ph[k] = ph[k] || [0, 0]);
      q[0] += m.sum.P[0].ph[k][0];
      q[1] += m.sum.P[0].ph[k][1];
    }
  });
  page(
    `<h1>Statistics</h1>${heatmap()}${
      all.length
        ? `<div class="big"><div><b>${w}–${all.length - w}</b><span>won and lost against the computer</span></div><div><b>${pr == null ? '–' : pr.toFixed(1)}</b><span>${pr == null ? 'rating' : 'rating: ' + levelOf(pr).toLowerCase()}</span></div><div><b>${st}</b><span>win streak, best ${bs}</span></div></div>${ch}
  ${
    Object.keys(ph).length
      ? `<h2>Where you lose points</h2><table><tr><th>Phase</th><th>Decisions</th><th>Rating</th></tr>${[
          'Opening',
          'Middle game',
          'Race',
          'Bear-off',
        ]
          .filter((k) => ph[k])
          .map(
            (k) =>
              `<tr><td>${k}</td><td>${ph[k][0]}</td><td>${((ph[k][1] / ph[k][0]) * 500).toFixed(1)}</td></tr>`,
          )
          .join('')}</table>`
      : ''
  }
  ${leaksHTML(
    leaks(
      all
        .filter((m) => m.M)
        .slice(-20)
        .map((m) => m.M),
    ),
    'Your costliest habits',
  )}
  <h2>By opponent</h2><table><tr><th></th><th>Won</th><th>Lost</th><th>Your rating</th></tr>${OPP.map(
    (o, i) => {
      const l = all.filter((m) => m.opp === i);
      if (!l.length) return '';
      const q = l.filter((m) => m.sum),
        nn = q.reduce((s, m) => s + m.sum.P[0].n, 0);
      return `<tr><td>${o.name}</td><td>${l.filter((m) => m.win === 0).length}</td><td>${l.filter((m) => m.win === 1).length}</td><td>${nn ? (q.reduce((s, m) => s + RP(m.sum.P[0]) * m.sum.P[0].n, 0) / nn).toFixed(1) : '–'}</td></tr>`;
    },
  ).join('')}</table>
  ${dt ? `<h2>Your dice</h2><div class="rg" style="grid-template-columns:repeat(6,1fr);gap:8px;align-items:end;height:110px">${dice.map((v, i) => `<div style="text-align:center"><div style="height:${Math.round((v / Math.max(...dice)) * 62)}px;background:var(--pri);border-radius:6px 6px 0 0"></div><b>${i + 1}</b><div class="soft" style="font-size:13px">${pct(v / dt, 1)}</div></div>`).join('')}</div><p class="soft" style="font-size:14px;margin-top:14px">Fair dice give 16.7% each. You rolled doubles ${pct(tot((p) => p.dbl) / rl, 1)} of the time (fair is 16.7%), and your average luck was ${sgn(tot((p) => p.lm) / rl, 2)} per roll.</p>` : ''}`
        : '<p>Finish a match against the computer and your record, rating and luck will show up here.</p><button class="btn pri" style="margin-top:16px" data-a="cpu">Play the computer</button>'
    }
  <h2>Milestones</h2><div class="miles">${milestones()
    .map(([t, d]) => `<span class="${d ? 'd' : ''}">${t}</span>`)
    .join('')}</div>
  ${hist.length ? `<h2>Matches</h2>${hist.map((m) => `<button class="hist" data-a="open" data-id="${m.id}"><i class="${m.win === 0 ? 'w' : ''}"></i><span>${esc(m.names[0])} ${m.score[0]}, ${esc(m.names[1])} ${m.score[1]}<small>${new Date(m.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}${m.sum && m.sum.P[0].n ? ', rating ' + RP(m.sum.P[0]).toFixed(1) : ''}</small></span><span class="soft">${m.M ? 'Review' : ''}</span></button>`).join('')}` : ''}`,
    '',
    home,
    () => repage(stats),
  );
}

/* ---------- events ---------- */
