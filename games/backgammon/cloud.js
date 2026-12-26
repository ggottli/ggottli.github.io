const onlineClub = (() => {
  if (!bgCloudConfig) return null;
  const db = supabase.createClient(bgCloudConfig.url, bgCloudConfig.key, {
    auth: { storageKey: prefix + 'auth', flowType: 'pkce' },
  });
  let me,
    channel,
    timer,
    saving,
    view = null,
    serial = 0,
    conflict = false,
    loading = false;
  const btn = (id, title, important = false) =>
    `<button class="btn ${important ? 'pri' : ''}" data-net="${id}">${title}</button>`;
  const read = async (promise) => {
    const { data, error } = await promise;
    if (error) throw error;
    return data;
  };
  const current = () => store.get('binding', null);
  const linked = () => me && current()?.user === me.id;
  addEventListener('storage', (e) => {
    if (e.key === prefix + 'binding' && e.newValue !== e.oldValue && current()) {
      conflict = true;
      toast('Another tab synced this player. Reopen before continuing.', 5000);
    }
  });
  const message = (err) => toast(err?.message || 'Connection unavailable. Try again.', 4200);
  const status = (t) => {
    if ($('#cloudStatus')) $('#cloudStatus').textContent = t;
  };
  function changed(key) {
    if (
      loading ||
      !['matches', 'deck', 'daily', 'training', 'drill', 'locker', 'settings', 'live'].includes(key) ||
      !current()
    )
      return;
    store.set('dirty', true);
    clearTimeout(timer);
    timer = setTimeout(() => sync().catch(message), 2000);
  }
  async function rewards() {
    const { count, error } = await db.from('bg_rewards').select('amount', { head: true, count: 'exact' });
    if (error) throw error;
    const earned = (count || 0) * 25;
    if (earned !== (locker.rankedCoins || 0) && !saveLocker({ ...locker, rankedCoins: earned }))
      throw Error('Unable to update wallet');
  }
  const portraits = db.storage.from('bg-portraits');
  async function upload(rev) {
    await rewards();
    const snapshot = JSON.parse(JSON.stringify(backup()));
    validateBackup(snapshot);
    store.set('dirty', false);
    try {
      const previous = store.get('portraitKey', null);
      let key = null;
      if (snapshot.locker.photo) {
        const bytes = Uint8Array.from(atob(snapshot.locker.photo.split(',')[1]), (c) => c.charCodeAt(0));
        const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) =>
          x.toString(16).padStart(2, '0'),
        ).join('');
        key = me.id + '/' + digest + '.jpg';
        if (key !== previous) {
          const result = await portraits.upload(key, bytes, { contentType: 'image/jpeg' });
          if (result.error && Number(result.error.statusCode) !== 409) throw result.error;
        }
        snapshot.portraitKey = key;
        snapshot.locker.photo = null;
      }

      if ((await read(db.auth.getSession())).session?.user.id !== me.id) throw Error('Please sign in again');
      const n = await read(
        db.rpc('bg_save', {
          expected: rev,
          payload: snapshot,
          nickname: S.names[0].trim().slice(0, 24) || 'Player',
        }),
      );
      store.set('binding', { user: me.id, rev: n });
      store.set('portraitKey', key);
      conflict = false;
      status('Saved to cloud');
    } catch (e) {
      store.set('dirty', true);
      if (e.message?.includes('changed')) {
        conflict = true;
        status('Save conflict · open Online club');
      }
      throw e;
    }
  }
  async function sync() {
    if (!linked() || saving || conflict || !navigator.onLine || !store.get('dirty', false)) return;
    saving = upload(current().rev);
    try {
      await saving;
      if (store.get('dirty', false)) {
        clearTimeout(timer);
        timer = setTimeout(() => sync().catch(message), 1000);
      }
    } finally {
      saving = null;
    }
  }
  function panelPage(html) {
    view = 'lobby';
    page('<h1>Online club</h1><div class="stack">' + html + '</div>', null, home);
  }
  function leave() {
    if (mode === 'online') {
      token++;
      U = M = L = null;
    }
    view = null;
    serial++;
    if (channel) {
      db.removeChannel(channel);
      channel = null;
    }
  }
  const fetchSave = () => read(db.from('bg_saves').select('*').eq('id', me.id).maybeSingle());
  async function lobby() {
    leave();
    const k = serial;
    panelPage('<p>Connecting…</p>');
    me = (await read(db.auth.getSession())).session?.user;
    if (k !== serial) return;
    if (!me)
      return panelPage(
        `<h2>Play across devices</h2><p>Sign in or create an account with your email. Open the link on this device in the same browser.</p><input required type="email" autocomplete="email" id="netEmail" aria-label="Email" placeholder="Email address" class="t">${btn('email', 'Send sign-in link', true)}
 <details class="earn"><summary>Use a password</summary><div class="stack"><input type="password" autocomplete="current-password" minlength="8" required id="netPassword" aria-label="Password" class="t" placeholder="At least 8 characters">${btn('password', 'Sign in')}${btn('register', 'Create account')}</div></details><p class="soft">Guest games stay on this device until you choose to sync.</p>`,
      );
    const account = `<p class="soft">${esc(me.email)} · ${esc(S.names[0])}</p>`;
    const logout = btn('logout', 'Sign out');
    if (current() && !linked())
      return panelPage(
        account +
          '<p>This player is linked to a different account. Switch local players or add a new one.</p>' +
          logout,
      );
    if (saving) await saving.catch(() => {});
    const remote = await fetchSave();
    if (k !== serial) return;
    if (!remote)
      return panelPage(
        account +
          `<h2>Save this player?</h2><p>Sync matches, training, settings, cosmetics and your profile picture. Your player name and rating will be visible to signed-in players. Your email and saves stay private.</p>${btn('first', 'Sync this player', true)}${logout}`,
      );
    if (!linked() || remote.rev !== current().rev || conflict) {
      conflict = true;
      return panelPage(
        account +
          `<h2>Cloud save available</h2><p>${esc(remote.data.settings.names[0])} · ${remote.data.matches.length} matches · ${esc(new Date(remote.changed).toLocaleString())}</p><p>Loading replaces this local player’s progress. Download a backup first or switch to an empty player to keep both.</p>${btn('export', 'Download local backup')}${btn('load', 'Load cloud save', true)}${linked() ? btn('replace-' + remote.rev, 'Replace cloud with this device') : ''}${logout}`,
      );
    }
    conflict = false;
    await rewards();
    await sync();
    const [games, top, profile] = await Promise.all([
      read(db.from('bg_games').select('*').order('changed', { ascending: false }).limit(100)),
      read(db.from('bg_profiles').select('*').order('rating', { ascending: false }).limit(10)),
      read(db.from('bg_profiles').select('*').eq('id', me.id).single()),
    ]);
    if (k !== serial) return;
    const code = sessionStorage.getItem(prefix + 'invite') || '';
    const rows = games
      .filter((g) => !g.winner)
      .map((g) =>
        btn(
          'open-' + g.id,
          `${g.ranked ? 'Ranked' : 'Private'} · ${!g.guest ? 'Waiting for player' : g.turn_id === me.id ? 'Your turn' : 'Their turn'}<small>${g.id.slice(0, 8)} · ${g.rev} turns</small>`,
        ),
      )
      .join('');
    panelPage(
      account +
        `<h2>${profile.rating} Elo · ${profile.wins}W / ${profile.losses}L</h2><small id="cloudStatus">Saved to cloud</small>
 ${btn('rank', 'Find ranked game', true)}${btn('invite', 'Invite a friend')}
 <input class="t" aria-label="Game link" id="joinCode" placeholder="Paste invite link or game ID" value="${esc(code)}">${btn('join', 'Join private game', !!code)}
 <p class="soft">Single games without clocks. Return anytime to take your turn. Only ranked games change your rating.</p>
 ${rows ? '<h2>Your games</h2>' + rows : ''}
 <h2>Leaderboard</h2>${top.map((p, i) => `<div>${i + 1}. ${esc(p.nickname)} <b style="float:right">${p.rating}</b></div>`).join('')}
 <h2>Recent results</h2>${
   games
     .filter((g) => g.winner)
     .slice(0, 5)
     .map((g) =>
       btn('open-' + g.id, (g.winner === me.id ? 'Won' : 'Lost') + ' · ' + (g.ranked ? 'Ranked' : 'Private')),
     )
     .join('') || '<p>Finish a game to see it here.</p>'
 }
 ${btn('refresh', 'Refresh games and save')}${logout}`,
    );
    watch(k, () => {
      if (!$('#joinCode')?.value) lobby().catch(message);
    });
  }
  function watch(k, fn) {
    channel = db.channel('games-' + k);
    for (const col of ['host', 'guest'])
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bg_games', filter: col + '=eq.' + me.id },
        () => {
          if (k === serial) fn();
        },
      );
    channel.subscribe();
  }
  async function send(action, room, expected, moves) {
    const data = await read(db.functions.invoke('backgammon', { body: { action, room, expected, moves } }));
    return Array.isArray(data) ? data[0] : data;
  }
  let last = null,
    refreshing = false;
  async function open(id) {
    leave();
    const k = serial;
    last = null;
    view = id;
    await refresh();
    if (k === serial) watch(k, () => refresh().catch(message));
  }
  async function refresh() {
    if (!view || view === 'lobby' || refreshing === serial) return;
    refreshing = serial;
    const request = serial;
    try {
      const k = serial;
      const g = await read(db.from('bg_games').select('*').eq('id', view).single());
      if (k !== serial || last?.rev === g.rev) return;
      if (!g.guest) {
        page(
          `<h1>${g.ranked ? 'Finding a player' : 'Private game'}</h1><div class="stack"><p>You can leave this screen and return from Online club.</p>${g.ranked ? '' : `<input id="inviteURL" class="t" readonly aria-label="Invitation" value="${esc(location.origin + location.pathname + '?game=' + g.id)}">${btn('copy', 'Copy invitation', true)}`}${btn('cancel', 'Cancel game')}</div>`,
          null,
          () => lobby().catch(message),
        );
        last = g;
        return;
      }
      const seat = +(g.guest === me.id),
        mine = g.turn_id === me.id;
      const rival = await read(
        db
          .from('bg_profiles')
          .select('nickname')
          .eq('id', seat ? g.host : g.guest)
          .single(),
      );
      if (k !== serial) return;
      const pos = unp(g.state.pos, seat);
      const tk = trainingBoard('online', pos, g.ranked ? 'Ranked' : 'Private');
      M.names = ['You', rival.nickname];
      L.turn = mine ? 0 : 1;
      if (last?.state && last.rev + 1 === g.rev && last.turn_id !== me.id && g.state.moves?.length) {
        L.pos = unp(last.state.pos, seat);
        showPos();
        board.setDice(last.state.dice, 1);
        await playMoves(1, g.state.moves, last.state.dice);
        if (tk !== token || k !== serial) return;
      }
      last = g;
      L.pos = pos;
      showPos();
      plates(M.names, pos, null, L.turn);
      if (g.winner) {
        if (g.ranked && g.winner === me.id) rewards().catch(message);
        say((g.winner === me.id ? 'You won' : 'You lost') + (g.state.resigned ? ' · Resignation' : ''));
        acts([{ id: 'club', label: 'Online club', pri: 1 }]);
        return;
      }
      if (mine) {
        humanPlay(0, pos, g.state.dice).then(async (moves) => {
          if (k !== serial || tk !== token) return;
          acts([]);
          say('Submitting turn…');
          try {
            await send('move', g.id, g.rev, moves);
          } catch (e) {
            message(e);
            if (k === serial) last = null;
          }
          if (k === serial) refresh().catch(message);
        });
      } else {
        board.setDice(g.state.dice, 1);
        say(rival.nickname + ' to play');
        acts([
          { id: 'club', label: 'Online club' },
          { id: 'resignOnline', label: 'Resign' },
        ]);
      }
    } finally {
      if (request === refreshing) refreshing = false;
    }
  }
  async function action(id) {
    if (['email', 'password', 'register'].includes(id)) {
      const email = $('#netEmail').value.trim();
      if (!$('#netEmail').reportValidity()) return;
      if (id !== 'email') {
        const field = $('#netPassword');
        if (!field.reportValidity()) return;
        const password = field.value;
        if (id === 'register') {
          const res = await read(
            db.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: location.origin + location.pathname },
            }),
          );
          if (!res.session) return statusEmail();
        } else await read(db.auth.signInWithPassword({ email, password }));
        return lobby();
      }
      await read(
        db.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }),
      );
      return statusEmail();
    }
    if (id === 'logout') {
      await sync();
      await read(db.auth.signOut({ scope: 'local' }));
      me = null;
      return lobby();
    }
    if (id === 'export') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(backup())], { type: 'application/json' }));
      a.download = 'backgammon-local.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return;
    }
    if (id === 'load') {
      if (!confirm('Replace this local player with the cloud save?')) return;
      const row = await fetchSave();
      if (row.data.portraitKey) {
        const photo = await read(portraits.download(row.data.portraitKey));
        row.data.locker.photo =
          'data:image/jpeg;base64,' +
          btoa(Array.from(new Uint8Array(await photo.arrayBuffer()), (n) => String.fromCharCode(n)).join(''));
      }
      loading = true;
      try {
        restoreBackup(row.data);
        store.set('portraitKey', row.data.portraitKey || null);
        store.set('binding', { user: me.id, rev: row.rev });
        store.set('dirty', false);
      } finally {
        loading = false;
      }
      return location.reload();
    }
    if (id === 'first' || id.startsWith('replace-')) {
      if (id !== 'first' && !confirm('Overwrite the newer cloud save?')) return;
      await upload(id === 'first' ? 0 : Number(id.slice(8)));
      return lobby();
    }
    if (id === 'refresh' || id === 'club') return lobby();
    if (id === 'copy') {
      const x = $('#inviteURL');
      x.select();
      await navigator.clipboard.writeText(x.value);
      return toast('Invitation copied');
    }
    if (id.startsWith('open-')) return open(id.slice(5));
    if (id === 'cancel') {
      await send('cancel', view);
      return lobby();
    }
    if (id === 'resignOnline') {
      if (!last || last.winner || !confirm('Resign this game?')) return;
      await send('resign', last.id, last.rev);
      return refresh();
    }
    let room;
    if (id === 'join') {
      const value = $('#joinCode').value.trim();
      room = value.includes('?') ? new URL(value).searchParams.get('game') : value;
      if (!/^[a-f0-9-]{36}$/i.test(room)) throw Error('Paste a valid invite link');
    }
    if (['rank', 'invite', 'join'].includes(id)) {
      const g = await send(id, room);
      if (room) {
        sessionStorage.removeItem(prefix + 'invite');
        history.replaceState(null, '', location.pathname);
      }
      return open(g.id);
    }
  }
  function statusEmail() {
    panelPage(
      '<h2>Check your email</h2><p>Open the sign-in link in this browser. You can close this tab.</p>',
    );
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-net]');
    if (!b) return;
    b.disabled = true;
    try {
      await action(b.dataset.net);
    } catch (err) {
      message(err);
    } finally {
      b.disabled = false;
    }
  });
  setInterval(() => {
    if (!document.hidden && navigator.onLine && view && view !== 'lobby') refresh().catch(() => {});
  }, 12000);
  addEventListener('online', () => sync().catch(message));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sync().catch(message);
    else if (view && view !== 'lobby') refresh().catch(message);
  });
  const start = async () => {
    const url = new URL(location.href);
    const invite = url.searchParams.get('game');
    if (invite && /^[a-f0-9-]{36}$/i.test(invite)) sessionStorage.setItem(prefix + 'invite', invite);
    const callback = url.searchParams.has('code');
    me = (await read(db.auth.getSession())).session?.user;
    if ((callback || sessionStorage.getItem(prefix + 'invite')) && mode === 'home') await lobby();
    else if (linked()) {
      await sync();
      const remote = await read(db.from('bg_saves').select('rev').eq('id', me.id).single());
      if (remote.rev !== current().rev) {
        conflict = true;
        toast('New cloud save · open Online club to load it', 5000);
      }
    }
  };
  return {
    start: () => start().catch(message),
    leave,
    changed,
    lobby: () => lobby().catch(message),
    act: (id) => action(id).catch(message),
  };
})();
