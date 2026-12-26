// The player portrait is assembled locally. The palette indexes are the only
// drawing instructions saved with a profile.
const colors = {
  skin: ['#ffdbb5', '#edb384', '#cb885d', '#aa6846', '#844933', '#552d25'],
  hair: ['#281d27', '#643728', '#ae532d', '#efbf68', '#ded8cd', '#514893'],
  shirt: ['#154e58', '#9b2446', '#315995', '#c55228', '#644594', '#263238'],
  backdrop: ['#f4c96c', '#acd9bf', '#b5cafa', '#f7aba1', '#dbbef2', '#eddfcd'],
};
const haircuts = [
  'M21 48Q11 8 51 10Q87 9 79 49L69 33Q49 42 33 30Z',
  'M19 75Q7 13 48 8Q87 6 82 76L71 68L68 30Q49 39 32 35L29 69Z',
  'M20 47Q8 40 15 30Q8 18 23 16Q24 4 38 10Q51 0 62 10Q77 4 79 20Q95 26 80 46L72 34Q63 39 58 33Q43 39 31 32Z',
  'M22 40Q12 22 35 17Q34 -1 50 3Q67 1 65 17Q87 23 78 42Q56 39 51 27Q46 38 22 40',
  '',
];
const faceDefault = { skin: 1, hair: 0, shirt: 0, backdrop: 0, cut: 0, glasses: false };
function playerPicture(look = locker, force = false) {
  const f = look.face;
  const rim = look.frame ? ` rim-${look.frame}` : '';
  let content = symbols[S.avatar] || symbols[0];
  if (look.mode === 'photo' && look.photo) content = `<img src="${esc(look.photo)}" alt="">`;
  if (look.mode === 'face' || force) {
    const skin = colors.skin[f.skin],
      hair = colors.hair[f.hair];
    content = `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${colors.backdrop[f.backdrop]}"/>
 <circle cx="50" cy="64" r="47" fill="#fff" opacity=".18"/>
 <path fill="${colors.shirt[f.shirt]}" d="M4 106Q9 76 50 76T96 106Z"/>
 <path d="M29 80Q50 105 71 80" fill="none" stroke="#ffffff" stroke-opacity=".68" stroke-width="3"/>
 <g fill="${skin}"><rect x="39" y="62" width="22" height="25" rx="10"/><circle cx="25" cy="52" r="8"/><circle cx="75" cy="52" r="8"/><rect x="23" y="17" width="54" height="60" rx="26"/></g>
 <path fill="#402526" opacity=".14" d="M24 41Q28 76 65 72Q26 92 24 41"/>
 <path fill="${hair}" d="${haircuts[f.cut]}"/>
 <g fill="#29202a"><ellipse cx="38" cy="49" rx="3.1" ry="4"/><ellipse cx="62" cy="49" rx="3.1" ry="4"/></g>
 <g fill="none" stroke-linecap="round" stroke-width="3"><path stroke="${hair}" d="M33 41Q37 38 42 40M58 40Q63 38 67 41"/><path stroke="#612d31" d="M42 62Q50 69 58 62"/></g>
 ${f.glasses ? '<g stroke="#242539" stroke-width="2.6" fill="none"><circle cx="38" cy="50" r="10"/><circle cx="62" cy="50" r="10"/><path d="M48 49H52M28 48L21 46M72 48L79 46"/></g>' : ''}
 </svg>`;
  }
  return `<span class="medal${rim}" aria-hidden="true">${content}</span>`;
}
function editPicture() {
  const draft = { ...locker, face: { ...locker.face } };
  if (draft.mode === 'crest') draft.mode = 'face';
  function refresh() {
    $('#portraitPreview').innerHTML = playerPicture(draft);
    $('#faceControls').hidden = draft.mode !== 'face';
    $('#pictureKind').textContent = draft.mode === 'photo' ? 'Use illustration' : 'Use a photo';
  }
  sheet(
    `<h2>Profile picture</h2><div id="portraitPreview"></div>
 <div id="faceControls">${Object.entries(colors)
   .map(
     ([key, values]) =>
       `<div class="swatches"><b>${key}</b>${values.map((color, i) => `<button aria-label="${key} ${i + 1}" aria-pressed="${draft.face[key] === i}" data-act="${key}-${i}" style="--chip:${color}"></button>`).join('')}</div>`,
   )
   .join('')}
 <div class="swatches"><b>Haircut</b>${haircuts.map((_, i) => `<button aria-label="Haircut ${i + 1}" aria-pressed="${draft.face.cut === i}" data-act="cut-${i}">${playerPicture({ ...draft, frame: null, face: { ...draft.face, cut: i } }, true)}</button>`).join('')}</div>
 <button class="txt" aria-pressed="${draft.face.glasses}" data-act="glasses">${draft.face.glasses ? 'Remove' : 'Add'} glasses</button></div>
 <input type="file" hidden id="picFile" accept="image/png,image/jpeg,image/webp">
 <p class="soft">A square copy of your picture stays in this browser and is included in your backup.</p>
 <div class="stack"><button class="btn pri" data-act="save">Save picture</button><button class="btn" id="pictureKind" data-act="kind"></button><button class="btn" data-act="cancel">Cancel</button></div>`,
    (a) => {
      if (a === 'cancel') return closeSheet();
      if (a === 'save') {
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
      } else if (a === 'glasses') {
        draft.face.glasses = !draft.face.glasses;
        const button = $('[data-act=glasses]');
        button.textContent = (draft.face.glasses ? 'Remove' : 'Add') + ' glasses';
        button.setAttribute('aria-pressed', draft.face.glasses);
      } else {
        const [key, v] = a.split('-');
        draft.face[key] = +v;
        for (const btn of $$('#faceControls [data-act^="' + key + '-"]'))
          btn.setAttribute('aria-pressed', btn.dataset.act === a);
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
      refresh();
    } catch {
      toast('Unable to read this picture');
    } finally {
      URL.revokeObjectURL(url);
      input.value = '';
    }
  };
}
