// The player portrait is assembled locally. The palette indexes are the only
// drawing instructions saved with a profile.
const colors = {
  eyes: ['#34232a', '#663e27', '#36658a', '#377361', '#71899b', '#85533b'],
  skin: ['#ffdbb5', '#edb384', '#cb885d', '#aa6846', '#844933', '#552d25'],
  hair: [
    '#281d27',
    '#643728',
    '#ae532d',
    '#efbf68',
    '#ded8cd',
    '#514893',
    '#252529',
    '#e8a7b8',
    '#27796c',
    '#9a8d80',
  ],
  shirt: [
    '#154e58',
    '#9b2446',
    '#315995',
    '#c55228',
    '#644594',
    '#263238',
    '#e1a43b',
    '#f4f1e4',
    '#306445',
    '#1c202d',
  ],
  backdrop: [
    '#f4c96c',
    '#acd9bf',
    '#b5cafa',
    '#f7aba1',
    '#dbbef2',
    '#eddfcd',
    '#6eb6c0',
    '#f78b50',
    '#a0b46c',
    '#788bbd',
  ],
};
const haircuts = [
  'M21 48Q11 8 51 10Q87 9 79 49L69 33Q49 42 33 30Z',
  'M19 75Q7 13 48 8Q87 6 82 76L71 68L68 30Q49 39 32 35L29 69Z',
  'M20 47Q8 40 15 30Q8 18 23 16Q24 4 38 10Q51 0 62 10Q77 4 79 20Q95 26 80 46L72 34Q63 39 58 33Q43 39 31 32Z',
  'M22 40Q12 22 35 17Q34 -1 50 3Q67 1 65 17Q87 23 78 42Q56 39 51 27Q46 38 22 40',
  '',
  'M18 49Q10 25 24 18L19 7L37 11L55 3L54 10L78 5L74 15Q90 23 80 47L72 34Q47 40 32 26Z',
  'M18 53Q8 30 25 17Q46 -2 68 15Q91 23 82 55L73 44L70 26Q51 24 31 40L28 52Z',
  'M21 44Q15 15 42 10Q74 2 82 27L78 44L69 30L60 37L56 30L31 38L29 29Z',
  'M19 68Q11 61 15 49Q10 9 48 8Q87 4 84 53Q91 69 73 77L68 65L71 33Q47 45 29 30L31 70Z',
  'M24 38Q10 17 34 16Q44 4 59 9Q88 8 78 39L72 32Q40 19 24 38',
];
const features = {
  smile: ['Smile', 'Grin', 'Calm', 'Surprised'],
  beard: ['None', 'Beard', 'Mustache', 'Goatee'],
  hat: ['None', 'Cap', 'Beanie', 'Headband'],
  jewelry: ['None', 'Studs', 'Hoops'],
};
function cleanFace(input) {
  const out = { ...faceDefault };
  for (const [k, list] of Object.entries({ ...colors, ...features, cut: haircuts })) {
    const v = input?.[k];
    out[k] = Number.isInteger(v) && v >= 0 && v < list.length ? v : faceDefault[k];
  }
  out.glasses = input?.glasses === true;
  return out;
}
const faceDefault = {
  skin: 1,
  hair: 0,
  shirt: 0,
  backdrop: 0,
  cut: 0,
  glasses: false,
  eyes: 0,
  smile: 0,
  beard: 0,
  hat: 0,
  jewelry: 0,
};
function playerPicture(look = locker, force = false) {
  const f = cleanFace(look.face);
  const rim = look.frame ? ` rim-${look.frame}` : '';
  let content = '';
  if (look.mode === 'photo' && look.photo) content = `<img src="${esc(look.photo)}" alt="">`;
  if (!content || force) {
    const skin = colors.skin[f.skin],
      hair = colors.hair[f.hair],
      shirt = colors.shirt[f.shirt];
    const mouths = [
      '<path d="M42 62Q50 69 58 62"/>',
      '<path d="M40 61Q50 65 60 61Q50 78 40 61" fill="white" stroke-width="1.6"/>',
      '<path d="M44 64L56 63"/>',
      '<ellipse cx="50" cy="65" rx="4" ry="5" fill="#7f3634"/>',
    ];
    const beards = [
      '',
      'M23 46Q34 64 41 58H59Q70 64 77 46Q76 81 50 81Q24 81 23 46M38 60Q50 78 62 60Z',
      'M50 58Q43 54 35 64Q45 65 50 60Q56 65 65 64Q57 54 50 58',
      'M36 67Q50 74 64 67L60 76Q50 83 40 76Z',
    ];
    const hats = [
      '',
      '<path d="M18 31Q18 3 51 5Q79 5 81 32Z"/><path d="M20 30Q78 24 93 34Q90 42 70 35H22Z" stroke="#162e37" stroke-width="2"/><path d="M44 17L50 11L56 17L50 23Z" fill="white"/>',
      '<circle cx="50" cy="6" r="8"/><path d="M17 32Q18 5 50 5Q82 5 83 32Z"/><rect x="15" y="23" width="70" height="13" rx="6" stroke="#0003" stroke-width="2"/>',
      '<path d="M19 29Q49 23 81 29L81 37Q50 32 19 37Z"/><path d="M20 32Q50 26 80 32" fill="none" stroke="white" stroke-width="2"/>',
    ];
    content = `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${colors.backdrop[f.backdrop]}"/>
 <circle cx="50" cy="64" r="47" fill="#fff" opacity=".18"/>
 <path fill="${colors.shirt[f.shirt]}" d="M4 106Q9 76 50 76T96 106Z"/>
 <path d="M29 80Q50 105 71 80" fill="none" stroke="#ffffff" stroke-opacity=".68" stroke-width="3"/>
 <g fill="${skin}"><rect x="39" y="62" width="22" height="25" rx="10"/><circle cx="25" cy="52" r="8"/><circle cx="75" cy="52" r="8"/><rect x="23" y="17" width="54" height="60" rx="26"/></g>
 <path fill="#402526" opacity=".14" d="M24 41Q28 76 65 72Q26 92 24 41"/>
 <path fill="${hair}" d="${haircuts[f.cut]}"/>
 <g fill="${shirt}">${hats[f.hat]}</g>
 <path fill="${hair}" fill-rule="evenodd" d="${beards[f.beard]}"/>
 <path d="M49 50L46 56Q49 58 52 56" stroke="#602317" stroke-opacity=".3" stroke-width="2" fill="none" stroke-linecap="round"/>
 ${[38, 62].map((x) => `<g transform="translate(${x} 49)"><ellipse rx="5.7" ry="5.3" fill="#fff"/><circle r="4.7" fill="${colors.eyes[f.eyes]}"/><circle r="2.65" fill="#1b1a22"/><circle cx="-1.3" cy="-1.8" r="1.35" fill="white"/><ellipse cx="${x === 38 ? -4 : 4}" cy="8" rx="6" ry="3" fill="#c44835" opacity=".2"/></g>`).join('')}
 ${f.jewelry ? [19, 81].map((x) => `<circle cx="${x}" cy="${f.jewelry === 1 ? 56 : 60}" r="${f.jewelry === 1 ? 2 : 5}" stroke="#ffe492" stroke-width="2" fill="${f.jewelry === 1 ? '#fff' : 'none'}"/>`).join('') : ''}
 <g fill="none" stroke-linecap="round" stroke-width="3"><path stroke="${hair}" d="M33 41Q37 38 42 40M58 40Q63 38 67 41"/><g stroke="#612d31">${mouths[f.smile]}</g></g>
 ${f.glasses ? '<g stroke="#242539" stroke-width="2.6" fill="none"><circle cx="38" cy="50" r="10"/><circle cx="62" cy="50" r="10"/><path d="M48 49H52M28 48L21 46M72 48L79 46"/></g>' : ''}
 </svg>`;
  }
  return `<span class="medal${rim}" aria-hidden="true">${content}</span>`;
}
function editPicture() {
  const draft = { ...locker, face: cleanFace(locker.face) };
  if (draft.mode === 'crest') draft.mode = 'face';
  const groups = {
    Face: ['skin', 'eyes', 'smile'],
    Hair: ['cut', 'hair', 'beard'],
    Style: ['shirt', 'backdrop', 'hat', 'jewelry'],
  };
  let tab = 'Face';
  function refresh() {
    const photo = draft.mode === 'photo';
    $('#portraitPreview').innerHTML = playerPicture(draft);
    $('#faceControls').hidden = photo;
    $('#sharePhoto').hidden = !photo || !accountID;
    $('#pictureKind').textContent = photo ? 'Use illustration' : 'Upload photo';
    $('#randomFace').hidden = photo;
    if (photo) return;
    $('#faceControls').innerHTML =
      `<div class="faceTabs">${Object.keys(groups)
        .map((name) => `<button data-act="tab-${name}" aria-pressed="${name === tab}">${name}</button>`)
        .join('')}</div>` +
      groups[tab]
        .map((key) => {
          const list = colors[key] || features[key] || haircuts;
          return `<fieldset class="lookChoices"><legend>${{ cut: 'Haircut', beard: 'Facial hair', hat: 'Headwear', smile: 'Expression', jewelry: 'Earrings' }[key] || key}</legend>
     <div class="${features[key] ? 'lookLabels' : 'lookDots'}">${list.map((value, i) => `<button aria-label="${features[key] ? value : key + ' ' + (i + 1)}" aria-pressed="${draft.face[key] === i}" data-act="${key}-${i}" style="--chip:${colors[key] ? value : 'transparent'}">${features[key] ? value : colors[key] ? '' : playerPicture({ ...draft, frame: null, face: { ...draft.face, cut: i, hat: 0 } }, true)}</button>`).join('')}</div></fieldset>`;
        })
        .join('') +
      `<button class="txt" aria-pressed="${draft.face.glasses}" data-act="glasses">${draft.face.glasses ? 'Remove' : 'Add'} glasses</button>`;
  }
  sheet(
    `<h2>Profile picture</h2><div class="portraitHead"><div id="portraitPreview"></div><div><button class="txt" id="pictureKind" data-act="kind"></button><button id="randomFace" class="txt" data-act="random">Surprise me</button></div></div>
   <div id="faceControls"></div><input type="file" hidden id="picFile" accept="image/png,image/jpeg,image/webp">
   <label id="sharePhoto"><input type="checkbox" ${draft.sharePhoto ? 'checked' : ''}> Show this photo to accepted friends</label>
   <div class="portraitFoot"><button class="btn" data-act="cancel">Cancel</button><button class="btn pri" data-act="save">Save picture</button></div>`,
    (a) => {
      if (a === 'cancel') return closeSheet();
      if (a === 'save') {
        draft.sharePhoto = draft.mode === 'photo' && $('#sharePhoto input').checked;
        if (saveLocker(draft)) {
          closeSheet();
          profile();
          toast('Picture saved');
        }
        return;
      }
      if (a === 'kind') {
        if (draft.mode === 'photo') draft.mode = 'face';
        else return $('#picFile').click();
      } else if (a === 'random') {
        for (const [key, list] of Object.entries({ ...colors, ...features, cut: haircuts }))
          draft.face[key] = Math.floor(Math.random() * list.length);
        draft.face.glasses = Math.random() < 0.3;
      } else if (a === 'glasses') draft.face.glasses = !draft.face.glasses;
      else {
        const [key, v] = a.split('-');
        if (key === 'tab') tab = v;
        else {
          draft.face[key] = +v;
          if (key === 'cut') draft.face.hat = 0;
        }
      }
      refresh();
    },
  );
  refresh();
  const input = $('#picFile');
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024)
      return toast('Choose a JPEG, PNG or WebP under 12 MB');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (!input.isConnected || !$('#shade').classList.contains('on')) return;
      const c = document.createElement('canvas');
      c.width = c.height = 192;
      const size = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(
        img,
        (img.width - size) / 2,
        (img.height - size) / 2,
        size,
        size,
        0,
        0,
        192,
        192,
      );
      draft.photo = c.toDataURL('image/jpeg', 0.84);
      draft.mode = 'photo';
      $('#sharePhoto input').checked = false;
      refresh();
    } catch {
      toast('Unable to read this picture');
    } finally {
      URL.revokeObjectURL(url);
      input.value = '';
    }
  };
}
