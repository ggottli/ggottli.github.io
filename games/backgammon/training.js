// All point numbers are relative to the player on roll.
const problems = [
  [
    'Hit and cover',
    'Send a checker to the bar and cover the landing point.',
    [3, 2],
    { 8: 3, 7: 2, 6: 5, 13: 5 },
    { 20: 1, 6: 5, 8: 4, 11: 5 },
    'cover',
  ],
  [
    'Build the five',
    'Make the five-point without leaving a blot there.',
    [3, 1],
    { 24: 2, 13: 5, 8: 3, 6: 5 },
    { 24: 2, 13: 5, 8: 3, 6: 5 },
    'five',
  ],
  [
    'Escape the bar',
    'Enter from the bar and hit a loose checker.',
    [4, 2],
    { 25: 1, 13: 4, 8: 5, 6: 5 },
    { 2: 2, 4: 1, 6: 4, 8: 4, 11: 4 },
    'enter',
  ],
  [
    'Race to the tray',
    'Bear off two checkers this turn.',
    [6, 3],
    { 0: 8, 6: 1, 5: 2, 4: 1, 3: 2, 1: 1 },
    { 0: 9, 5: 3, 3: 3 },
    'off',
  ],
  [
    'Build a prime',
    'Finish with four consecutive blocked points.',
    [4, 2],
    { 9: 1, 7: 2, 6: 3, 4: 2, 8: 2, 13: 5 },
    { 24: 2, 13: 5, 8: 3, 6: 5 },
    'prime',
  ],
  [
    'Double trouble',
    'Use doubles to bear off four checkers.',
    [2, 2],
    { 0: 6, 5: 2, 4: 2, 3: 1, 2: 4 },
    { 0: 5, 6: 4, 5: 3, 3: 3 },
    'four',
  ],
  [
    'Home defense',
    'Make the four-point and hit the blot.',
    [4, 2],
    { 8: 3, 6: 5, 13: 5, 24: 2 },
    { 21: 1, 13: 5, 8: 4, 6: 5 },
    'cover',
  ],
  [
    'Open the gate',
    'Make a four-point prime with this roll.',
    [5, 3],
    { 10: 1, 8: 1, 7: 3, 6: 3, 4: 3, 13: 4 },
    { 24: 2, 13: 5, 8: 3, 6: 5 },
    'prime',
  ],
];
const positionCard = (i) => {
  const [title, goal, d, me, them, objective] = problems[i];
  return {
    title,
    goal,
    d,
    b: enc(
      0,
      [me, them].map((row) => Object.assign(Array(26).fill(0), row)),
    ),
    x: EX,
    objective,
  };
};
function achieved(q, mv) {
  const orig = Int8Array.from(q.b, (c) => parseInt(c, 36));
  const end = Int8Array.from(afterOf(q.b, { mv }), (c) => parseInt(c, 36));
  const hit = mv.find((m) => m[2]);
  return !!{
    five: end[5] >= 2,
    cover: hit && end[hit[1]] >= 2,
    enter: hit && !end[25],
    off: end[0] - orig[0] >= 2,
    four: end[0] - orig[0] === 4,
    prime: facts(E, orig, end).prime >= 4,
  }[q.objective];
}
function training() {
  const old = store.get('training', {});
  return old.day === dayKey()
    ? old
    : { day: dayKey(), sets: old.sets || 0, solved: old.solved || 0, index: 0, right: 0, won: false };
}
function dailyIndex() {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) % problems.length;
}
function trainingMenu() {
  const t = training(),
    i = dailyIndex();
  return `<div class="clubcard"><div class="eyebrow">Today's training · ${t.index}/5</div><progress max="5" value="${t.index}"></progress>
 <p>${t.index === 5 ? `Set complete · ${t.right} of 5 accurate plays.` : 'Practice your recent mistakes and fill any gaps with curated positions.'}</p>
 ${t.index === 5 ? '' : '<button class="btn pri wide" data-a="dr" data-k="routine">Train for five positions</button>'}
 <button class="btn wide" data-a="dr" data-k="mission">${t.won ? '✓ ' : ''}Daily challenge<small>${problems[i][0]}</small></button>
 <button class="btn wide" data-a="scenarios">Challenge positions<small>${problems.length} goals</small></button></div>`;
}
function scenarios() {
  page(
    `<h1>Challenge positions</h1><p>Complete the goal in one turn, then compare your solution with the engine.</p><div class="track">${problems.map(([name, goal, d], i) => `<button class="btn wide" data-a="dr" data-k="goal${i}">${name}<small>${d.join('–')}</small></button>`).join('')}</div>`,
    '',
    practice,
  );
}
function trainingCard(kind) {
  if (kind === 'mission') return positionCard(dailyIndex());
  if (kind.startsWith('goal')) return positionCard(+kind.slice(4));
  const t = training();
  if (!t.cards) {
    const seen = new Set();
    const rotate = (cards) => {
      if (!cards.length) return [];
      const offset = t.day % cards.length;
      return cards.slice(offset).concat(cards.slice(0, offset));
    };
    const due = DB.deck.filter((c) => c.due <= Date.now());
    const pool = [
      ...rotate(focusCards()),
      ...rotate(due),
      ...problems.map((_, i) => positionCard((dailyIndex() + 1 + i) % problems.length)),
    ];
    t.cards = [];
    for (const { b, d, x } of pool) {
      const key = b + d.join();
      if (seen.has(key)) continue;
      seen.add(key);
      t.cards.push({ b, d, x });
      if (t.cards.length === 5) break;
    }
    store.set('training', t);
  }
  return t.cards[t.index];
}
function scoreTraining(kind, good) {
  const t = training();
  if (kind === 'routine' && t.index < 5) {
    t.index++;
    if (good) t.right++;
    if (t.index === 5) t.sets++;
  } else if (kind === 'mission' && good && !t.won) {
    t.solved++;
    t.won = true;
  } else return;
  store.set('training', t);
}
function openingReply() {
  const choice = openings.c?.[openings.k];
  if (!choice) return;
  const b = enc(1, dec(afterOf(enc(0, unp(E.start(), 0)), choice), 0));
  const rolls = [];
  for (let a = 1; a <= 6; a++) for (let z = 1; z <= a; z++) rolls.push([a, z]);
  function render(index) {
    const d = rolls[index];
    sheet(
      `<h2>Opening explorer</h2><p>They opened ${openings.r} with ${note(choice.mv)}. Choose your reply roll.</p><canvas id="study"></canvas>
 <div class="openg">${rolls.map((r, i) => `<button class="${i === index ? 'on' : ''}" data-act="roll${i}">${r.join('–')}</button>`).join('')}</div><div id="reply">Evaluating…</div><button class="btn wide" data-act="back">Back to openings</button>`,
      (a) => (a === 'back' ? closeSheet() : render(+a.slice(4))),
    );
    const out = $('#reply'),
      c = studyBoard(dec(b, 0), d);
    live.run('hint', { b, d, x: EX, depth: 1 }).then(({ c: choices }) => {
      if (!out.isConnected) return;
      const best = choices[0];
      c.arrows = arrowsOf(0, mergeMv(best.mv), BEST);
      c.dirty();
      out.innerHTML = `<h3>${note(best.mv) || 'No move'} · ${pct(best.pr[0], 1)}</h3>${hintReason(b, choices, 0)}`;
    });
  }
  render(3);
}
