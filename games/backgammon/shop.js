// Coin rewards are a local game mechanic. Each win and badge contributes once.
const gift = 50,
  winValue = 25,
  badgeValue = 25;
const catalog = [
  ['lagoon', 'Boards', 'Blue Lagoon', 100, 'Sea glass, coral and ivory'],
  ['saffron', 'Boards', 'Saffron', 150, 'Carved walnut and warm amber'],
  ['aurora', 'Boards', 'Northern Lights', 200, 'Violet inlay and jade points'],
  ['porcelain', 'Checkers', 'Porcelain', 75, 'Milk white and ink blue'],
  ['citrus', 'Checkers', 'Citrus', 100, 'Lemon and tangerine resin'],
  ['obsidian', 'Checkers', 'Obsidian', 125, 'Gold and volcanic glass'],
  ['reef', 'Dice', 'Reef', 50, 'Ocean blue and pink coral'],
  ['mint', 'Dice', 'Mint chip', 75, 'Mint and cocoa'],
  ['plum', 'Dice', 'Sugar plum', 100, 'Lilac and blackberry'],
  ['sun', 'Frames', 'Sunburst', 50, 'A golden sun around your picture'],
  ['tide', 'Frames', 'High tide', 75, 'Alternating sea glass and pearl'],
  ['sapphire', 'Frames', 'Starlight', 100, 'A midnight frame with a silver rim'],
].map(([id, group, name, price, detail]) => ({ id, group, name, price, detail }));
const byID = (id) => catalog.find((x) => x.id === id);
for (const [id, base, vein, deep, other, glint, material] of [
  ['porcelain', '#fffbeb', '#a3d5f2', '#627690', '#152e61', '#2865a6', 'marble'],
  ['citrus', '#ffe968', '#eabb32', '#b8720d', '#ba2811', '#ff791f', 'resin'],
  ['obsidian', '#ffc657', '#ffeda4', '#be8025', '#171622', '#645479', 'royal'],
  ['reef', '#11658b', '#48c6d4', '#0b3657', '#ff927e', '#ffbf91', 'stone'],
  ['mint', '#a5fadc', '#defff0', '#5bab8f', '#552e22', '#985736', 'stone'],
  ['plum', '#ebd2ff', '#fcf6ff', '#ad68af', '#501659', '#853e77', 'stone'],
]) {
  palettes[id] = [
    { name: byID(id).name + ' I', base, vein, deep, material },
    { name: byID(id).name + ' II', base: other, vein: glint, deep: '#160f25', material },
  ];
  paletteOptions.push([id, byID(id).name]);
}
for (const [id, base, frame, felt, a, b, hi] of [
  ['lagoon', 'riviera', '#072e46', '#146e76', '#ffe7c2', '#f2705a', '#fced66'],
  ['saffron', 'walnut', '#4b1820', '#af612a', '#ffe3a9', '#61222c', '#93fff2'],
  ['aurora', 'bosphorus', '#1f1737', '#38285e', '#66dbb3', '#b282f3', '#ffe471'],
]) {
  const item = byID(id);
  THEMES[id] = {
    ...THEMES[base],
    ui: THEMES.riviera.ui,
    name: item.name,
    note: item.detail,
    frame,
    bar: frame,
    feltEdge: frame,
    felt,
    a,
    b,
    hi,
    c: THEMES.riviera.c,
  };
}
const emptyLocker = () => ({
  owned: [],
  awards: [],
  frame: null,
  photo: null,
  mode: 'face',
  face: { ...faceDefault },
});
let locker = store.get('locker', emptyLocker());
function validLocker(v) {
  const known = new Set(milestones().map(([label]) => label));
  return (
    v &&
    ['face', 'photo', 'crest'].includes(v.mode) &&
    Array.isArray(v.owned) &&
    v.owned.every(byID) &&
    new Set(v.owned).size === v.owned.length &&
    Array.isArray(v.awards) &&
    v.awards.every((x) => known.has(x)) &&
    new Set(v.awards).size === v.awards.length &&
    (v.frame === null || (v.owned.includes(v.frame) && byID(v.frame).group === 'Frames')) &&
    ((v.photo === null && v.mode !== 'photo') ||
      (typeof v.photo === 'string' &&
        v.photo.length < 150000 &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v.photo))) &&
    (v.sharePhoto == null || typeof v.sharePhoto === 'boolean') &&
    v.face &&
    typeof v.face.glasses === 'boolean' &&
    Object.entries({ ...colors, ...features, cut: haircuts }).every(
      ([k, choices]) =>
        (v.face[k] == null && (k === 'eyes' || Object.hasOwn(features, k))) ||
        (Number.isInteger(v.face[k]) && v.face[k] >= 0 && v.face[k] < choices.length),
    )
  );
}
function saveLocker(next) {
  try {
    const saved = localStorage.getItem(prefix + 'locker');
    if (saved && saved !== JSON.stringify(locker)) {
      toast('Profile changed in another tab. Reload to continue.');
      return false;
    }
    localStorage.setItem(prefix + 'locker', JSON.stringify(next));
    locker = next;
    globalThis.bgSync?.('locker');
    return true;
  } catch {
    toast('Storage full or unavailable. Nothing was charged.');
    return false;
  }
}
const owned = (id) => !byID(id) || locker.owned.includes(id);
const types = { Boards: 'theme', Checkers: 'pieces', Dice: 'dieStyle', Frames: 'frame' };
function equipped(item) {
  return item.group === 'Frames' ? locker.frame === item.id : S[types[item.group]] === item.id;
}
function wallet() {
  const wins = winCount(DB.list);
  const awards = milestones()
    .filter(([label, done]) => done && !locker.awards.includes(label))
    .map(([label]) => label);
  if (awards.length && !saveLocker({ ...locker, awards: locker.awards.concat(awards) })) awards.length = 0;
  const spent = locker.owned.reduce((sum, id) => sum + byID(id).price, 0);
  return {
    wins,
    spent,
    balance: gift + (locker.rankedCoins || 0) + wins * winValue + locker.awards.length * badgeValue - spent,
    awards,
  };
}
function coins(n) {
  return `<span class="coins"><i aria-hidden="true">✦</i>${n}<span class="coinWord"> coins</span></span>`;
}
function prize(m) {
  if (m.mode !== 'cpu') return '';
  const w = wallet(),
    amount = (m.win === 0 ? winValue : 0) + w.awards.length * badgeValue;
  return amount
    ? `<div class="prize">${coins('+' + amount)} <span>${[m.win === 0 ? 'Match win' : '', ...w.awards].filter(Boolean).map(esc).join(' · ')}</span></div>`
    : '';
}
function previewItem(item, target) {
  if (item.group === 'Frames') {
    target.innerHTML = playerPicture({ ...locker, frame: item.id });
    return;
  }
  const c = document.createElement('canvas');
  target.append(c);
  const t = styledTheme();
  const theme =
    item.group === 'Boards'
      ? THEMES[item.id]
      : { ...t, [item.group === 'Dice' ? 'dice' : 'c']: palettes[item.id] };
  if (target.id !== 'tryItem' && item.group !== 'Boards') {
    createBoard(c).samplePair(theme, item.group === 'Dice');
    return;
  }
  const w = Math.max(120, Math.min(460, target.clientWidth));
  miniBoard(c, HEROPOS, w, w * 0.77, { preview: theme, dice: [6, 5], nonum: true });
}
let shopTab = 'Boards',
  shopReturn = home;
function shop(tab = shopTab) {
  shopTab = tab;
  const { balance, wins, spent } = wallet();
  const items = catalog.filter((i) => (tab === 'Owned' ? owned(i.id) : i.group === tab));
  page(
    `<div class="shopHeading"><h1>Shop</h1>${coins(balance)}</div>
 <details class="earn"><summary>How to earn coins</summary>
 <p>Start with ${gift} coins. Earn ${winValue} per computer match win and ${badgeValue} for each new achievement. Ranked wins also earn 25 coins after ten turns or a bear-off.</p>
 <p>${wins} computer wins · ${locker.rankedCoins || 0} ranked coins · ${locker.awards.length} achievements · ${spent} coins spent</p>
 <button class="txt" data-a="awards">View achievements</button></details>
 <div class="shopTabs">${[...Object.keys(types), 'Owned'].map((k) => `<button data-a="filterShop" aria-pressed="${tab === k}" data-id="${k}">${k}</button>`).join('')}</div>
 <div class="goods">${items.map((i) => `<button class="item" data-a="inspect" data-id="${i.id}"><div class="product ${i.group}" id="sku-${i.id}"></div><div class="price"><b>${i.name}</b>${owned(i.id) ? `<small>${equipped(i) ? 'Equipped' : 'Owned'}</small>` : coins(i.price)}</div><p>${i.detail}</p></button>`).join('')}</div>
 ${items.length ? '' : '<p>Your purchases will appear here. Choose a category to try something on.</p>'}
 <p class="soft shopNote">Tap any item for a preview. Purchases are cosmetic and stay with this profile.</p>`,
    '',
    shopReturn,
    () => shop(tab),
  );
  items.forEach((i) => previewItem(i, $('#sku-' + i.id)));
}
function inspect(id) {
  $('#toast').classList.remove('on');
  const item = byID(id),
    have = owned(id),
    active = equipped(item),
    { balance } = wallet();
  const insufficient = !have && balance < item.price;
  sheet(
    `<h2>${item.name}</h2><p>${item.detail}</p><div id="tryItem" class="product ${item.group}"></div>
 <p>${have ? 'In your collection' : insufficient ? 'Earn ' + (item.price - balance) + ' more coins to unlock this.' : `Balance after purchase · ${balance - item.price} coins`}</p>
 <div class="stack"><button class="btn pri" data-act="purchase" ${insufficient ? 'disabled' : ''}>${have ? (active ? 'Unequip' : 'Equip') : 'Buy & equip · ' + item.price + ' coins'}</button>
 <button class="btn" data-act="close">Back to shop</button></div>`,
    (a) => {
      if (a !== 'purchase') return closeSheet();
      if (!have && (owned(id) || wallet().balance < item.price)) return;
      const next = { ...locker };
      if (!have) next.owned = locker.owned.concat(id);
      if (item.group === 'Frames') next.frame = active ? null : id;
      if (!saveLocker(next)) return;
      if (item.group !== 'Frames') {
        const key = types[item.group];
        const previous = S[key];
        S[key] = active ? (key === 'theme' ? 'riviera' : 'default') : id;
        if (!saveS()) {
          S[key] = previous;
          closeSheet();
          shop();
          toast('Item owned. Free browser space to save settings.');
          return;
        }
        applyTheme();
      }
      closeSheet();
      repage(() => shop());
      toast(item.name + (active ? ' removed' : ' equipped'));
    },
  );
  previewItem(item, $('#tryItem'));
}
function achievements(back = () => shop()) {
  wallet();
  const rows = milestones().map(([label]) => [label, locker.awards.includes(label)]);
  page(
    `<h1>Achievements</h1><p>${locker.awards.length} of ${rows.length} earned · ${badgeValue} coins per badge</p><progress max="${rows.length}" value="${locker.awards.length}"></progress>
 ${rows.map(([label, earned]) => `<div class="awardRow"><b>${earned ? '✓ ' : ''}${esc(label)}</b>${earned ? '<small>Paid</small>' : coins(badgeValue)}</div>`).join('')}`,
    '',
    back,
  );
}

function winCount(list) {
  return new Set(list.filter((m) => m.mode === 'cpu' && m.win === 0).map((m) => m.id)).size;
}
