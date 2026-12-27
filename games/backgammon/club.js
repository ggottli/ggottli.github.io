// A profile owns a complete local game library. The original library keeps its keys.
function libraries() {
  try {
    return JSON.parse(localStorage.getItem('bg.players')) || ['main'];
  } catch {
    return ['main'];
  }
}
function playerPrefix(id) {
  return id === 'main' ? 'tabula.' : 'bg.' + id + '.';
}
function activePlayer() {
  try {
    const id = localStorage.getItem('bg.current');
    return libraries().includes(id) ? id : 'main';
  } catch {
    return 'main';
  }
}
function playerSettings(id) {
  try {
    return JSON.parse(localStorage.getItem(playerPrefix(id) + 'settings')) || DEF;
  } catch {
    return DEF;
  }
}
function switchPlayer(id) {
  if (!libraries().includes(id)) return;
  try {
    localStorage.setItem('bg.current', id);
    location.reload();
  } catch {
    toast('Browser storage is unavailable');
  }
}
const symbols = ['♜', '☀', '✦', '♞', '☾', '⚓', '❖', '♛'];
function profile() {
  const history = [1000],
    s = careerState(history),
    r = DB.list.filter((m) => m.mode === 'cpu'),
    a = milestones();
  const recent = r.slice(-10);
  page(
    `<h1>Player profile</h1><div class="clubcard">
 <div class="identity"><button data-a="picture" aria-label="Edit profile picture">${playerPicture()}</button><input aria-label="Player name" class="t" id="nickname" maxlength="16" value="${esc(S.names[0])}"></div>
 <div class="profileActions"><button class="txt" data-a="picture">Edit picture</button><button class="btn pri" data-a="saveProfile">Save name</button></div>
 <button class="profileAccount" data-net="account">${accountID ? `Account · ${store.get('elo', {}).rating || 1200} Elo <small class="syncLabel">${store.get('dirty', false) ? 'Changes pending' : 'Manage sync'}</small>` : 'Sign in or create account'} <b>›</b></button></div>
 ${onlineClub?.friendsPanel() || ''}
 <div class="big totals"><div><b>${s.rating}</b><span>career rating</span></div><div><b>${r.filter((m) => !m.win).length}</b><span>match wins</span></div><div><b>${a.filter((x) => x[1]).length}</b><span>badges</span></div></div>
 ${ratingChart(history)}
 ${recent.length ? `<h2>Recent form</h2><div class="formline">${recent.map((m) => `<span class="${m.win ? 'loss' : ''}" title="${esc(m.names[1])}">${m.win ? 'L' : 'W'}</span>`).join('')}</div>` : ''}
 <button class="btn wide boutique" data-a="profileShop">Shop ${coins(wallet().balance)}</button><h2>Collection</h2>${rewards()
   .map(
     ([id, name, task, earned]) =>
       `<button class="btn wide reward" data-a="equip" data-key="${id}" ${earned ? '' : 'disabled'}><canvas data-sample="${id}" aria-hidden="true"></canvas>${name}<small>${earned ? (S.pieces === id ? 'Equipped' : 'Equip') : task}</small></button>`,
   )
   .join('')}
 <h2>Achievements</h2><button class="txt" data-a="profileAwards">See coin rewards</button><div class="miles">${a.map(([label, ok]) => `<span class="${ok ? 'd' : ''}">${ok ? '✓ ' : ''}${esc(label)}</span>`).join('')}</div>
 ${
   accountID
     ? ''
     : `<h2>Players on this device</h2><p class="soft">Each player has a separate match, career, settings and backup. Switching reloads the app.</p>
 <div class="track">${libraries()
   .map(
     (id) =>
       `<button class="btn" data-a="switchPlayer" data-id="${esc(id)}" ${playerID === id ? 'disabled' : ''}>${esc(playerSettings(id).names[0])}<small>${id === playerID ? 'Active' : 'Switch'}</small></button>`,
   )
   .join('')}
 <button class="btn pri" data-a="newPlayer">Add player</button></div>`
 }`,
    '',
    home,
    profile,
  );
  drawSamples();
  onlineClub?.updateFriends();
}
function addPlayer() {
  sheet(
    '<h2>New player</h2><input id="newName" class="t" maxlength="16" placeholder="Player name" aria-label="New player name"><div class="stack"><button class="btn pri" data-act="create">Create and switch</button><button class="btn" data-act="no">Cancel</button></div>',
    (a) => {
      if (a !== 'create') return closeSheet();
      const name = $('#newName').value.trim();
      if (!name || libraries().some((id) => playerSettings(id).names[0].toLowerCase() === name.toLowerCase()))
        return toast('Choose a unique name');
      const id = Date.now().toString(36);
      try {
        localStorage.setItem(
          playerPrefix(id) + 'settings',
          JSON.stringify({ ...DEF, names: [name, 'Guest'] }),
        );
        localStorage.setItem('bg.players', JSON.stringify([...libraries(), id]));
        switchPlayer(id);
      } catch {
        toast('Could not save this player');
      }
    },
  );
}
const cities = [
  ['Vienna', 'walnut', 'Coffeehouse tables and a forgiving first opponent.'],
  ['Istanbul', 'bosphorus', 'A fearless hitter on an inlaid board.'],
  ['Kyoto', 'maple', 'Pick your shots against a patient defender.'],
  ['Marrakesh', 'damascus', 'Watch for a growing prime.'],
  ['Lisbon', 'mahogany', 'Make the most of every pip.'],
  ['Monte Carlo', 'riviera', 'A five-point final against the House.'],
];
const divisions = ['Local', 'Regional', 'National', 'Masters'];
function season() {
  let tier = 0,
    played = 0,
    wins = 0,
    crowns = 0,
    number = 1,
    last = '',
    city = 0;
  for (const m of DB.list) {
    if (m.career === 'tour' && !m.win && city === m.opp) city++;
    if (m.career !== 'league') continue;
    played++;
    if (!m.win) wins++;
    if (played === 5) {
      const up = wins >= 4,
        down = wins < 2 && tier > 0;
      last = up ? (tier === 3 ? 'Masters champion' : 'Promoted') : down ? 'Relegated' : 'Division held';
      if (up && tier === 3) crowns++;
      tier = Math.min(3, tier + Number(up) - Number(down));
      number++;
      played = wins = 0;
    }
  }
  return { tier, played, wins, crowns, number, last, city };
}
function rewards() {
  return [
    ['jade', 'Jade & linen', 'Win a tour stop', season().city > 0],
    ['ruby', 'Ruby & champagne', 'Finish a daily set', store.get('training', {}).sets > 0],
    ['royal', 'Royal enamel', 'Win a cup', careerState().titles > 0],
  ];
}
function equip(key) {
  if (!rewards().some((x) => x[0] === key && x[3])) return;
  S.pieces = key;
  saveS();
  applyTheme();
  profile();
  toast('Checkers equipped');
}
function circuit() {
  const s = season(),
    opp = Math.min(5, s.tier + (s.played % 3));
  return `<div class="clubcard"><div class="eyebrow">Season ${s.number} · ${divisions[s.tier]} division</div>
 <h2>${s.wins} wins in ${s.played} matches</h2><progress max="5" value="${s.played}"></progress>
 <p>${s.last ? s.last + ' last season. ' : ''}Four wins in five earn promotion or the Masters title. Fewer than two drop you one division.</p>
 <button class="btn pri wide" data-a="league">Play ${OPP[opp].name} · 3 points</button></div>
 <h2>World tour · ${s.city}/6</h2><p>Win each stop to open the next table.</p><div class="tour">${cities.map(([city, key, desc], i) => `<button class="stop" data-a="tour" data-i="${i}" ${i > s.city ? 'disabled' : ''}><span class="swatch" style="--wood:${THEMES[key].frame};--light:${THEMES[key].a};--dark:${THEMES[key].b}"></span><b>${city} ${i < s.city ? '✓' : ''}</b><small>${OPP[i].name} · ${i === 5 ? 5 : 3} points</small><small>${desc}</small></button>`).join('')}</div>`;
}
function circuitMatch(type, i) {
  const s = season();
  if (type === 'league') i = Math.min(5, s.tier + (s.played % 3));
  if (i < 0 || i > 5 || (type === 'tour' && i > s.city)) return;
  const start = () =>
    newMatch({ mode: 'cpu', career: type, opp: i, len: type === 'tour' && i === 5 ? 5 : 3, cubeOn: true });
  if (!store.get('live', null)) return start();
  sheet(
    '<h2>Replace the unfinished match?</h2><div class="stack"><button class="btn pri" data-act="yes">Replace and play</button><button class="btn" data-act="no">Cancel</button></div>',
    (a) => (a === 'yes' ? start() : closeSheet()),
  );
}
const voices = [
  ['Let’s see what happens!', 'Oops, back to the bar!', 'I got one!', 'Doubles!'],
  ['Leave me a shot.', 'A fair exchange.', 'Right on target.', 'Time to attack.'],
  ['Safety first.', 'I missed that risk.', 'A calculated hit.', 'Room to breathe.'],
  ['Building a wall.', 'A crack in my wall.', 'Stay behind my prime.', 'Four bricks.'],
  ['Every pip counts.', 'That cost me.', 'An efficient setback.', 'A useful swing.'],
  ['Your move.', 'Well spotted.', 'Back to the start.', 'Four moves.'],
];
function reaction() {
  const ev = game().ev.at(-1);
  return !ev || ev.k !== 'm'
    ? 0
    : ev.mv.some((m) => m[2])
      ? ev.p
        ? 2
        : 1
      : ev.p && ev.d[0] === ev.d[1]
        ? 3
        : 0;
}
function portrait(i, mood = 0) {
  const colors = ['#a63851', '#216c69', '#69467d', '#945334', '#304b83', '#30363d'];
  return `<svg class="portrait mood${mood}" viewBox="0 0 40 40" role="img" aria-label="${OPP[i].name}"><circle cx="20" cy="20" r="20" fill="${colors[i]}"/><path fill="${['#f7bc8c', '#c88153', '#dd956e', '#93593e', '#e1b48a', '#ffd780'][i]}" d="M8 18Q8 6 20 6T32 18V24Q30 35 20 35T8 24Z"/><path fill="#2b2130" d="${['M7 22Q2 3 20 3T33 22L21 10L17 16L10 14Z', 'M8 16Q8 1 24 4L34 12L30 16L21 10Z', 'M7 28Q1 1 19 3Q35 2 34 29L29 16L14 11Z', 'M7 15Q3 4 14 6Q20 0 25 5Q37 3 33 16Z', 'M7 20Q4 3 24 4L33 14L18 10Z', 'M7 15L5 4L14 9L20 2L26 9L35 4L32 15Z'][i]}"/><g class="eyes" fill="#251d28"><circle cx="15" cy="20" r="1.8"/><circle cx="25" cy="20" r="1.8"/></g><path d="M15 26Q20 ${mood === 1 ? 22 : mood === 2 ? 34 : 29} 25 26" stroke="#37232a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
}

function ratingChart(history) {
  if (history.length < 2) return '';
  const run = history.slice(-30),
    lo = Math.min(...run),
    hi = Math.max(...run);
  const points = run.map((v, i) =>
    [5 + (310 * i) / (run.length - 1), 78 - (68 * (v - lo)) / Math.max(hi - lo, 1)].join(','),
  );
  return `<h2>Career rating</h2><p class="soft">${run[0]} → ${run.at(-1)} · Best ${Math.max(...history)}</p><svg class="ratingline" viewBox="0 0 320 86" role="img" aria-label="Recent ratings ${run.join(', ')}"><polygon points="5,84 ${points.join(' ')} 315,84" fill="var(--pri)" opacity=".12"/><polyline points="${points.join(' ')}" fill="none" stroke="var(--pri)" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

function careerResult(m) {
  const s = season(),
    c = careerState(),
    win = m.win === 0;
  let text = '';
  if (m.career === 'tour' && win)
    text = s.city === 6 ? 'World tour complete' : `Next stop · ${cities[s.city][0]}`;
  if (m.career === 'cup')
    text = c.round ? `Next opponent · ${OPP[c.round].name}` : win ? 'Club cup won' : 'Cup run ended';
  if (m.career === 'league') text = s.played ? `Season ${s.number} · ${s.wins} wins in ${s.played}` : s.last;
  if (m.career === 'ladder' && win) text = `${OPP[c.unlocked].name} is available on the ladder`;
  return `<div class="clubcard"><div class="eyebrow">Rating ${c.rating}</div><p>${text}</p></div>`;
}
