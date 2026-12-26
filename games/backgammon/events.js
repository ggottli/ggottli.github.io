globalThis.bgSync = onlineClub?.changed;
const TAP = {
  online: () => onlineClub.lobby(),
  shop: () => {
    shopReturn = home;
    shop();
  },
  profileShop: () => {
    shopReturn = profile;
    shop();
  },
  picture: editPicture,
  filterShop: (e) => shop(e.dataset.id),
  inspect: (e) => inspect(e.dataset.id),
  awards: () => achievements(),
  profileAwards: () => achievements(profile),
  heat: (e) => heatPractice(+e.dataset.n),
  tools: toolsMenu,
  profile,
  scenarios,
  league: () => circuitMatch('league'),
  tour: (e) => circuitMatch('tour', +e.dataset.i),
  switchPlayer: (e) => switchPlayer(e.dataset.id),
  newPlayer: addPlayer,
  equip: (e) => equip(e.dataset.key),
  saveProfile: () => {
    const n = $('#nickname').value.trim();
    if (!n) return toast('Enter a name');
    S.names = [n, S.names[1]];
    saveS();
    profile();
    toast('Profile saved');
  },

  deal,
  career,
  postal: () => {
    onlineClub?.leave();
    postal();
  },
  lesson: () => lesson(0),
  challenge: (el) => challenge(+el.dataset.i),
  swing: (el) => goto_(+el.dataset.g, +el.dataset.i),
  plate: (e) => {
    if (mode !== 'play' || !L || L.phase === 'over') return;
    const p = +e.dataset.p;
    if (isCPU(p)) return replayLast();
    const q = p52(p, L.pos),
      pl = plan(E, q),
      f = facts(E, q, q);
    sheet(
      `<h2>${pl[0]}</h2><p>${pl[1]}</p><table style="margin-top:12px"><tr><td>Race</td><td>${f.pips} to ${f.opips} pips</td></tr><tr><td>Home points made</td><td>${f.home}</td></tr><tr><td>Longest prime</td><td>${f.prime}</td></tr><tr><td>Back checkers</td><td>${f.back}</td></tr>${f.contact ? `<tr><td>Rolls that hit you now</td><td>${f.shots} of 36</td></tr>` : ''}</table><div class="stack"><button class="btn pri" data-act="x">Back to the game</button></div>`,
      closeSheet,
    );
  },
  resume,
  cpu: () => setup('cpu'),
  local: () => setup('local'),
  practice,
  learn,
  stats,
  settings: () => settings(),
  leave: () => {
    if (mode === 'review') {
      reviewPage();
    } else if (mode === 'drill') {
      token++;
      M = null;
      practice();
    } else if (mode === 'openings') {
      token++;
      learn();
    } else if (mode === 'edit') {
      token++;
      practice();
    } else home();
  },
  gmenu: () => {
    if (mode === 'online')
      return sheet(
        '<h2>Online game</h2><p>You can come back to this game at any time. Only submitted turns are saved.</p><div class="stack"><button class="btn pri" data-act="stay">Continue</button><button class="btn" data-act="club">Online club</button>' +
          (curActs.some((a) => a.id === 'done' || a.id === 'roll' || a.id === 'resignOnline')
            ? '<button class="btn" data-act="resignOnline">Resign game</button>'
            : '') +
          '</div>',
        (a) => {
          closeSheet();
          if (a !== 'stay') onlineClub.act(a);
        },
      );
    if (mode === 'play') gameMenu();
    else settings();
  },
  tutor: () => {
    S.tutor = !S.tutor;
    if (S.tutor && M) M.tutor = true;
    saveS();
    paintAll();
    toast(S.tutor ? 'Tutor on' : 'Tutor off');
  },
  pback: () => page.back(),
  opp: (e) => {
    pick.opp = +e.dataset.i;
    repage(() => setup('cpu'));
  },
  start: () => {
    if (pick.mode === 'local') {
      pick.names = [$('#n0').value.trim() || S.names[0], $('#n1').value.trim() || 'Guest'];
    } else S.lastOpp = pick.opp;
    S.lastLen = pick.len;
    saveS();
    newMatch({ names: pick.names, mode: pick.mode, len: pick.len, opp: pick.opp, cubeOn: S.cubeOn });
  },
  editor,
  goto: (e) => goto_(+e.dataset.g, +e.dataset.i),
  rematch: () => newMatch({ mode: R.m.mode, len: R.m.len, opp: R.m.opp, cubeOn: S.cubeOn }),
  copylog: () => copy(moveList(R.m), 'Move list copied'),
  dr: (e) => drillNext(e.dataset.k),
  openings: () => openings(),
  open: (e) => {
    const r = DB.list.find((m) => m.id === e.dataset.id);
    if (r && r.M) {
      review(r.M);
      R.from = stats;
      page.back = stats;
    } else toast('Only the result of this older match is kept.');
  },
  export: () => copy(JSON.stringify(backup()), 'Backup copied. Paste it somewhere safe.'),
  import: () =>
    sheet(
      '<h2>Restore a backup</h2><p class="soft">Paste the text you copied. It replaces what is here.</p><div class="stack"><textarea id="imp" rows="5" aria-label="Backup text"></textarea><button class="btn pri" data-act="go">Restore</button><button class="btn" style="background:var(--panel2)" data-act="no">Cancel</button></div>',
      (a) => {
        if (a === 'no') return closeSheet();
        try {
          const d = JSON.parse($('#imp').value);
          restoreBackup(d);
          closeSheet();
          applyTheme();
          toast('Restored');
          settings();
        } catch (e) {
          toast(
            e.message === 'storage'
              ? 'Storage full. Restore cancelled.'
              : 'Invalid backup. Your data is unchanged.',
          );
        }
      },
    ),
  wipe: () =>
    sheet(
      '<h2>Erase this profile’s progress?</h2><p class="soft">This removes the current player’s picture, coins, purchases, matches, practice and settings.</p><div class="stack"><button class="btn acc" data-act="go">Erase all</button><button class="btn" style="background:var(--panel2)" data-act="no">Cancel</button></div>',
      (a) => {
        if (a === 'go') {
          store.del('binding');
          store.del('dirty');
          for (const k of ['settings', 'matches', 'deck', 'live', 'drill', 'daily', 'training', 'locker'])
            store.del(k);
          locker = emptyLocker();
          Object.assign(S, DEF);
          DB.list = [];
          DB.deck = [];
          M = null;
          closeSheet();
          applyTheme();
          home();
          toast('Erased');
        } else closeSheet();
      },
    ),
};
async function copy(t, ok) {
  try {
    await navigator.clipboard.writeText(t);
    toast(ok);
  } catch (e) {
    sheet(
      `<h2>Copy this text</h2><div class="stack"><textarea rows="8" readonly>${esc(t)}</textarea><button class="btn pri" data-act="no">Close</button></div>`,
      closeSheet,
    );
    const x = $('#sheet textarea');
    x.focus();
    x.select();
  }
}
function onAct(a) {
  if (mode === 'online' && ['club', 'resignOnline'].includes(a)) return onlineClub.act(a);
  if (a === 'exitLink') return home();
  if (a === 'cancelPick' && U && !U.busy && !board.drag) return unselect();
  if (a === 'undo') return undo();
  if (a === 'done') return commitPlay();
  if (a === 'hint') return hint();
  if (a === 'hclose') {
    closePanel();
    showPos();
    return refreshPlay();
  }
  if (/^hplay/.test(a)) return playHint(hint.r[0].c[+a[5]]);
  if (/^h\d/.test(a)) return showHint(hint.r[0], +a[1], hint.r[1], hint.r[2]);
  if (mode === 'review') {
    if (a === 'rnext') return stepReview(1);
    if (a === 'rprev') return stepReview(-1);
    if (a === 'rerr') {
      const F = flat(R.m),
        f = nextErr(F.findIndex((f) => f.gi === R.gi && f.i === R.i));
      if (f) {
        R.gi = f.gi;
        R.i = f.i;
        R.sel = null;
        R.why = false;
        R.roll = null;
        paintReview();
      }
      return;
    }
    if (a[0] === 'c') {
      R.sel = +a[1];
      const t = $('#rvp').scrollTop;
      paintReview();
      $('#rvp').scrollTop = t;
      return;
    }
    if (a === 'why') {
      R.why = !R.why;
      return paintReview();
    }
    if (a === 'rollout') return rollOut();
  }
  if (mode === 'drill') {
    if (a === 'finished') {
      token++;
      M = null;
      return practice();
    }
    if (a === 'dnext') return drillNext(drill.kind);
    if (a === 'dstop') {
      token++;
      M = null;
      return practice();
    }
    if (a === 'pv0' || a === 'pv1') {
      drill.sel = +a[2];
      return drillPaint();
    }
  }
  if (mode === 'edit') return editAct(a);
  if (mode === 'openings') {
    if (a === 'reply') return openingReply();
    if (a[0] === 'o') return openings(a.slice(1));
    if (a[0] === 'k') {
      openings.k = +a[1];
      return openings.paint(openings.c);
    }
  }
  answer(a);
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-a],[data-act],[data-set],[data-seg],[data-graph]');
  if (!t) {
    if (e.target.id === 'shade' && !sheet.lock) closeSheet();
    return;
  }
  audio();
  const d = t.dataset;
  if (d.set) {
    S[d.set] = !S[d.set];
    t.setAttribute('aria-checked', S[d.set]);
    return changed(d.set);
  }
  if (d.seg) {
    const v = JSON.parse(d.v);
    if (d.seg === '_len') pick.len = v;
    else S[d.seg] = v;
    if (d.seg === 'avatar') {
      if (!saveLocker({ ...locker, mode: 'crest', photo: null })) return;
      $('.identity .medal').outerHTML = playerPicture();
    }
    [...t.parentElement.children].forEach((x) => x.classList.toggle('on', x === t));
    return d.seg === '_len' ? repage(() => setup(pick.mode)) : changed(d.seg);
  }
  if (d.graph !== undefined) {
    const r = t.getBoundingClientRect(),
      F = flat(R.m),
      k = Math.max(
        0,
        Math.min(F.length - 1, Math.round(((e.clientX - r.left) / r.width) * (F.length + 1)) - 1),
      );
    if (F[k]) goto_(F[k].gi, F[k].i);
    return;
  }
  if (d.act) {
    if (t.closest('#sheet') && sheet.on) return sheet.on(d.act);
    return onAct(d.act);
  }
  if (d.a && TAP[d.a]) TAP[d.a](t);
});
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'Escape' && $('#shade').classList.contains('on') && !sheet.lock) return closeSheet();
  if ($('#shade').classList.contains('on') || !$('#game').classList.contains('on')) return;
  if (e.key === 'Escape' && U && board.sel && !board.drag && !U.busy) return unselect();
  const has = (id) => curActs.some((a) => a.id === id && !a.off && !a.hide);
  const go = (id) => {
    if (has(id)) {
      e.preventDefault();
      onAct(id);
    }
  };
  if (e.key === ' ' || e.key === 'Enter') {
    if (e.target.closest('button') && e.key === 'Enter') return;
    for (const id of ['roll', 'done', 'take', 'rnext', 'dnext']) if (has(id)) return go(id);
  }
  if (e.key === 'ArrowRight') go('rnext');
  if (e.key === 'ArrowLeft') go('rprev');
  if (e.key === 'u' || e.key === 'Backspace') go('undo');
  if (e.key === 'h') go('hint');
  if (e.key === 'd') go('double');
});
addEventListener('pagehide', () => {
  if (M && M.mode !== 'drill' && L) saveLive();
});
applyTheme();
home();
receiveLink();
onlineClub?.start();
document.fonts && document.fonts.ready.then(() => board.refresh());
if (
  'serviceWorker' in navigator &&
  /^https?:$/.test(location.protocol) &&
  document.querySelector('link[rel=manifest]')
)
  navigator.serviceWorker.register('sw.js').catch(() => {});
