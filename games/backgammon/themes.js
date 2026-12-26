/* Board sets. Each one carries its own materials and the colours of the screens around it. */
const THEMES = {
  riviera: {
    name: 'Riviera',
    note: 'Petrol leather, Catalin pieces',
    felt: '#0f4854',
    feltEdge: '#0a343e',
    a: '#efb084',
    b: '#2b7d85',
    line: 'rgba(255,226,196,.28)',
    frame: '#0b2f38',
    frameHi: '#1d5661',
    bar: '#0c3640',
    style: 'leather',
    num: '#f3c7a3',
    c: [
      { base: '#fbeed3', vein: '#e2b978', deep: '#b98a4e', name: 'Ivory' },
      { base: '#b3142f', vein: '#e2503f', deep: '#5c0718', name: 'Cherry' },
    ],
    hi: '#ffe27a',
    ui: {
      bg: '#f3a683',
      bg2: '#ffcfa6',
      ink: '#0a2f38',
      soft: '#5a4136',
      panel: '#ffe6d1',
      panel2: '#ffd9bb',
      line: '#dd8a67',
      pri: '#0f4854',
      priInk: '#fff1e0',
      acc: '#a3122c',
      accInk: '#fff1e0',
      good: '#0d6a58',
      dark: 0,
    },
  },
  damascus: {
    name: 'Damascus',
    note: 'Walnut with inlaid stars',
    felt: '#3b2417',
    feltEdge: '#25150c',
    a: '#d9b77e',
    b: '#7c2f22',
    line: 'rgba(246,224,180,.45)',
    frame: '#4a2a17',
    frameHi: '#8a5530',
    bar: '#412513',
    style: 'inlay',
    num: '#ecd3a2',
    c: [
      { base: '#f6ecd9', vein: '#cfc4b0', deep: '#9f927b', name: 'Pearl' },
      { base: '#2b2a2c', vein: '#6a6462', deep: '#0a0909', name: 'Ebony' },
    ],
    hi: '#7fe0c8',
    ui: {
      bg: '#5a2418',
      bg2: '#8a3a22',
      ink: '#fbeacb',
      soft: '#e2bd93',
      panel: '#43190f',
      panel2: '#6b2d1d',
      line: '#8d4a33',
      pri: '#e8c583',
      priInk: '#33140b',
      acc: '#7fe0c8',
      accInk: '#0b2f28',
      good: '#8fe3bd',
      dark: 1,
    },
  },
  midnight: {
    name: 'Night ferry',
    note: 'Ink felt, glass pieces',
    felt: '#1a1f4a',
    feltEdge: '#11143a',
    a: '#5564c9',
    b: '#2c336f',
    line: 'rgba(196,206,255,.25)',
    frame: '#0f1238',
    frameHi: '#3a4390',
    bar: '#131744',
    style: 'leather',
    num: '#aab6ff',
    c: [
      { base: '#e6f3ff', vein: '#9cc7f0', deep: '#5d86b8', name: 'Ice' },
      { base: '#ff6b57', vein: '#ffb38a', deep: '#a3231f', name: 'Ember' },
    ],
    hi: '#ffe27a',
    ui: {
      bg: '#0b0e30',
      bg2: '#262d78',
      ink: '#eceeff',
      soft: '#adb4ea',
      panel: '#171b4a',
      panel2: '#232963',
      line: '#363e8c',
      pri: '#ff6b57',
      priInk: '#2a0808',
      acc: '#ffe27a',
      accInk: '#2b2400',
      good: '#7fe3c0',
      dark: 1,
    },
  },
  sorbet: {
    name: 'Sorbet',
    note: 'Lacquered pastels',
    felt: '#f7e3ea',
    feltEdge: '#e8c3d2',
    a: '#ef7f9c',
    b: '#8cc9c0',
    line: 'rgba(120,30,70,.18)',
    frame: '#7a1f4a',
    frameHi: '#a8406f',
    bar: '#8a2a56',
    style: 'lacquer',
    num: '#ffd7e4',
    c: [
      { base: '#fff8ec', vein: '#ffd9a8', deep: '#d8a877', name: 'Vanilla' },
      { base: '#4a1638', vein: '#94406f', deep: '#220617', name: 'Plum' },
    ],
    hi: '#ffb300',
    ui: {
      bg: '#ffd3df',
      bg2: '#fff0c9',
      ink: '#4a1638',
      soft: '#82476a',
      panel: '#fff3f5',
      panel2: '#ffe3ea',
      line: '#eda6bb',
      pri: '#7a1f4a',
      priInk: '#fff3f5',
      acc: '#0c7a6c',
      accInk: '#ffffff',
      good: '#0c7a6c',
      dark: 0,
    },
  },
  club: {
    name: 'Club',
    note: 'Tournament cork and lacquer',
    felt: '#c99c66',
    feltEdge: '#a87d4b',
    a: '#f4e6cc',
    b: '#1f2f57',
    line: 'rgba(40,24,8,.25)',
    frame: '#1b2747',
    frameHi: '#35477c',
    bar: '#1f2c50',
    style: 'cork',
    num: '#d8e0f8',
    c: [
      { base: '#fdfaf2', vein: '#e8e0cf', deep: '#b5aa92', name: 'White' },
      { base: '#c2331f', vein: '#e0614a', deep: '#731509', name: 'Red' },
    ],
    hi: '#28d7b0',
    ui: {
      bg: '#e8ecf6',
      bg2: '#ffffff',
      ink: '#15203f',
      soft: '#51608a',
      panel: '#ffffff',
      panel2: '#dbe2f2',
      line: '#b7c2df',
      pri: '#1f2f57',
      priInk: '#ffffff',
      acc: '#c2331f',
      accInk: '#ffffff',
      good: '#0f7560',
      dark: 0,
    },
  },
  paper: {
    name: 'Paper',
    note: 'Black, white and quiet',
    felt: '#f4f4f2',
    feltEdge: '#d9d9d6',
    a: '#c9c9c6',
    b: '#8f8f8d',
    line: 'rgba(0,0,0,.22)',
    frame: '#3a3a3a',
    frameHi: '#5c5c5c',
    bar: '#444444',
    style: 'grain',
    num: '#e4e4e2',
    c: [
      { base: '#ffffff', vein: '#e6e6e4', deep: '#9b9b99', name: 'White' },
      { base: '#262626', vein: '#484848', deep: '#050505', name: 'Black' },
    ],
    hi: '#1767d2',
    ui: {
      bg: '#ececea',
      bg2: '#ffffff',
      ink: '#1c1c1c',
      soft: '#5d5d5b',
      panel: '#ffffff',
      panel2: '#e2e2df',
      line: '#c4c4c1',
      pri: '#262626',
      priInk: '#ffffff',
      acc: '#1767d2',
      accInk: '#ffffff',
      good: '#2f6d55',
      dark: 0,
    },
  },
};

const palettes = {
  ocean: [
    { name: 'Pearl', base: '#e3faff', vein: '#95d9e0', deep: '#477888' },
    { name: 'Cobalt', base: '#1836a2', vein: '#4191f5', deep: '#061443' },
  ],
  amber: [
    { name: 'Amber', base: '#ffcd68', vein: '#fff1bb', deep: '#965722' },
    { name: 'Onyx', base: '#242026', vein: '#545563', deep: '#080710' },
  ],
};
const paletteOptions = [
  ['default', 'Board'],
  ['ocean', 'Ocean'],
  ['amber', 'Amber'],
];
Object.assign(THEMES, {
  fjord: {
    ...THEMES.riviera,
    name: 'Fjord',
    note: 'Midnight blue and ice',
    felt: '#182e51',
    feltEdge: '#0c1938',
    a: '#76bbce',
    b: '#405783',
    frame: '#101831',
    c: palettes.ocean,
    ui: {
      ...THEMES.riviera.ui,
      bg: '#accddd',
      bg2: '#deeff7',
      panel: '#eef8ff',
      panel2: '#c7dfec',
      line: '#7fa8c1',
      pri: '#193563',
      soft: '#304563',
    },
  },
  orchard: {
    ...THEMES.damascus,
    name: 'Orchard',
    note: 'Olive and amber',
    felt: '#345238',
    feltEdge: '#182b20',
    a: '#a2bd73',
    b: '#794334',
    c: palettes.amber,
    ui: {
      ...THEMES.riviera.ui,
      bg: '#dfd8a2',
      bg2: '#faf1cc',
      panel: '#fff8e4',
      panel2: '#eee5bd',
      line: '#b5a878',
      pri: '#284b36',
    },
  },
});
const finishSets = [
  ['marble', 'Marble', '#f8f3df', '#8395a3', '#303c51', '#87929c'],
  ['shell', 'Mother of pearl', '#fcf6e6', '#73cad2', '#653363', '#e097c7'],
  ['stone', 'Stone', '#e6b179', '#91572c', '#2b3835', '#748477'],
  ['resin', 'Resin', '#acedd3', '#27a9b1', '#ba1b45', '#ff907c'],
  ['jade', 'Jade', '#ece5ce', '#fffefa', '#09624c', '#68e8bb'],
  ['ruby', 'Ruby', '#ffe5ac', '#d4924a', '#8a0b40', '#fc4971'],
  ['royal', 'Royal', '#f9cf74', '#fff3c7', '#202165', '#7456df'],
];
for (const [material, label, base, vein, other, glint] of finishSets) {
  palettes[material] = [
    { material, base, vein, deep: '#866743', name: label + ' light' },
    { material, base: other, vein: glint, deep: '#171324', name: label + ' dark' },
  ];
  paletteOptions.push([material, label]);
}
function availableSets(group) {
  const locked = rewards()
    .filter((r) => !r[3])
    .map((r) => r[0]);
  return paletteOptions.filter(
    ([id]) => !locked.includes(id) && (!byID(id) || (owned(id) && byID(id).group === group)),
  );
}
for (const [id, name, note, frame, felt, a, b, set] of [
  ['walnut', 'Walnut', 'Smoked walnut · marble', '#382219', '#78503b', '#e4c393', '#311b15', 'marble'],
  ['mahogany', 'Mahogany', 'Red mahogany · stone', '#441b18', '#8b3925', '#efc697', '#4c171c', 'stone'],
  ['maple', 'Maple', 'Honey maple · resin', '#86502b', '#dba873', '#fff0c5', '#8a452b', 'resin'],
  ['bosphorus', 'Bosphorus', 'Turkish inlay · pearl', '#292227', '#124849', '#ffe7a8', '#ac5644', 'shell'],
]) {
  THEMES[id] = {
    ...THEMES.damascus,
    name,
    note,
    frame,
    felt,
    bar: frame,
    feltEdge: frame,
    a,
    b,
    c: palettes[set],
    style: id === 'bosphorus' ? 'inlay' : 'timber',
    ui: {
      ...THEMES.riviera.ui,
      bg: '#dbc8ad',
      bg2: '#f2e7d4',
      panel: '#fff7e9',
      panel2: '#ebd8bd',
      ink: '#301f19',
      soft: '#644731',
      line: '#bd9e7c',
      pri: frame,
    },
  };
}
const night = matchMedia('(prefers-color-scheme: dark)');
function styledTheme() {
  const isTour = M?.career === 'tour' && $('#game').classList.contains('on') && !M.done;
  const t = THEMES[isTour ? cities[M.opp][1] : S.theme];
  const c = palettes[S.pieces] || t.c;
  const dark = S.appearance === 'dark' || (S.appearance === 'system' && night.matches);
  const ui = dark ? THEMES.midnight.ui : t.ui.dark ? THEMES.paper.ui : t.ui;
  return { ...t, ui, c, dice: palettes[S.dieStyle] || c };
}
night.addEventListener?.('change', () => {
  if (S.appearance === 'system') applyTheme();
});
function immersive() {
  const active = $('#game').classList.toggle('immersive');
  if (active) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  fit.k = '';
  fit();
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) $('#game').classList.remove('immersive');
  fit();
});
