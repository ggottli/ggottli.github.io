const onlineClub = (() => {
  if (!bgCloudConfig) return null;
  const db = supabase.createClient(bgCloudConfig.url, bgCloudConfig.key, {
    auth: { storageKey: authKey, flowType: 'pkce' },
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
  const linked = () => me && accountID === me.id && current()?.user === me.id;

  function badge() {
    const stats = store.get('elo', null);
    return `<button class="accountBar" data-net="account"><span class="cloudMark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 18a5 5 0 1 1 0-10 6 6 0 0 1 11 2 4 4 0 0 1 0 8H7Z"/><path d="m9 13 2 2 4-4"/></svg></span><span>${accountID ? (stats ? stats.rating + ' Elo · ' + stats.wins + 'W ' + stats.losses + 'L' : 'My account') : 'Guest player'}<small class="syncLabel">${accountID ? (conflict ? 'Review saves' : store.get('dirty', false) ? 'Changes pending' : 'Cloud saves') : 'Saved on this device'}</small></span><b>${accountID ? 'Account' : 'Sign in'} ›</b></button>`;
  }
  function account(register = false) {
    const hero = `<div class="velvet"><div class="clubDice" aria-hidden="true"><i>⚄</i><i>⚂</i></div><small>BACKGAMMON</small><h2>${me ? 'Your account' : register ? 'Join the club' : 'Welcome back'}</h2></div>`;
    sheet(
      `<div class="member">${hero}<button class="netClose" aria-label="Close" data-act="close">×</button>
 ${
   me
     ? `<p>${esc(me.email)}<br><span class="soft" id="cloudStatus">${conflict ? 'Two saves need your attention' : linked() ? (store.get('dirty', false) ? 'Changes pending' : 'Cloud saves enabled') : 'Finish connecting your player'}</span></p>
 <div class="stack">${conflict ? btn('export', 'Download local backup') + btn('load', 'Load account save', true) + btn('replace-' + pendingRev, 'Keep this device’s save') : btn('sync', 'Sync now', true)}${btn('logout', 'Sign out')}</div>`
     : `<div class="signTabs"><button data-net="signin" aria-pressed="${!register}">Sign in</button><button data-net="signup" aria-pressed="${register}">Create account</button></div>
 <p class="soft">${register ? 'Your current player, picture and progress will be copied to a new account. Your player name and Elo are visible to members.' : 'Take your stats, coins and collection to any device.'}</p>
 <label>Email<input class="t" type="email" required id="netEmail" autocomplete="email" placeholder="you@example.com"></label>
 <label>Password<input class="t" type="password" required minlength="${register ? 8 : 1}" id="netPassword" autocomplete="${register ? 'new-password' : 'current-password'}" placeholder="${register ? 'At least 8 characters' : 'Enter your password'}"></label>
 <div class="stack">${btn(register ? 'register' : 'password', register ? 'Create account' : 'Sign in', true)}<button class="txt" data-net="email">Email me a sign-in link</button></div>`
 }
 <div role="alert" id="accountError"></div></div>`,
      closeSheet,
    );
  }
  let pendingRev = 0,
    changeNumber = 0;

  addEventListener('storage', (e) => {
    if (e.key === prefix + 'binding' && e.newValue !== e.oldValue && current()) {
      pendingRev = current().rev;
      conflict = true;
      toast('Another tab synced this player. Reopen before continuing.', 5000);
    }
  });
  const message = (err) => {
    const msg = err?.message || 'Connection unavailable. Try again.';
    const label = $('#shade.on #accountError');
    if (label) label.textContent = msg;
    else toast(msg, 4200);
  };
  const status = (t) => {
    if (accountID) $$('.syncLabel').forEach((el) => (el.textContent = t));
    if ($('#cloudStatus')) $('#cloudStatus').textContent = t;
  };
  function changed(key) {
    if (
      loading ||
      !['matches', 'deck', 'daily', 'training', 'drill', 'locker', 'settings', 'live'].includes(key) ||
      !accountID ||
      !current()
    )
      return;
    changeNumber++;
    store.set('dirty', true);
    status('Changes pending');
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
    const stamp = changeNumber;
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
      store.set('dirty', stamp !== changeNumber);
      store.set('portraitKey', key);
      conflict = false;
      status('Saved to cloud');
    } catch (e) {
      store.set('dirty', true);
      if (e.message?.includes('changed')) {
        conflict = true;
        pendingRev = (await fetchSave())?.rev;
        status('Review saves in Account');
      }
      throw e;
    }
  }
  async function sync() {
    if (saving) return saving;
    if (!linked() || conflict || !navigator.onLine || !store.get('dirty', false)) return;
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
    page('<h1>Online club</h1><div class="netList">' + html + '</div>', null, home);
  }
  function leave() {
    friendTable.stop();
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
    const code = sessionStorage.getItem('bg.invite') || '';
    const options = `<div class="velvet"><div class="clubDice" aria-hidden="true"><i>⚄</i><i>⚂</i></div><small>UNRATED · LIVE</small><h2>Play a friend</h2><p>One link. No accounts needed.</p>${btn('friendly', 'Create invite link', true)}</div>
 ${store.get('friend', null) ? btn('resumeFriend', 'Return to friendly game') : ''}
 <details class="joinFriend" ${code ? 'open' : ''}><summary>Have an invitation?</summary><input class="t" id="joinCode" aria-label="Game link" placeholder="Paste the game link" value="${esc(code)}">${btn('join', 'Join game', true)}</details>
 <button class="matchOption" data-net="rank"><i>♛</i><span>Ranked match<small>${linked() ? 'Find an opponent · Rated single game' : 'Sign in to play for Elo'}</small></span>›</button>
 ${linked() ? btn('invite', 'Private match · Both players signed in') : ''}
 <button class="matchOption" data-a="postal"><i>✉</i><span>Play by link<small>Exchange a link after each turn</small></span>›</button>`;
    panelPage(options);
    if (!linked()) return;
    const [games, top, profile] = await Promise.all([
      read(db.from('bg_games').select('*').order('changed', { ascending: false }).limit(100)),
      read(db.from('bg_profiles').select('*').order('rating', { ascending: false }).limit(10)),
      read(db.from('bg_profiles').select('*').eq('id', me.id).single()),
    ]);
    if (k !== serial) return;
    store.set('elo', { rating: profile.rating, wins: profile.wins, losses: profile.losses });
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
      options +
        `<div class="eloBand"><strong>${profile.rating} Elo</strong> ${profile.wins} wins · ${profile.losses} losses</div>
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
 ${btn('refresh', 'Refresh games')}`,
    );
    watch(k, () => {
      if (!$('#joinCode')?.value) lobby().catch(message);
    });
  }
  function watch(k, fn) {
    channel = db.channel(view === 'lobby' ? 'games-' + k : 'roll-' + view);
    if (view !== 'lobby')
      channel.on('broadcast', { event: 'rolling' }, ({ payload }) => {
        if (k === serial) onlineTurns.signal(view, payload?.rev);
      });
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
      let replay = null;
      if (
        (mine || (g.winner && g.winner !== me.id)) &&
        !g.state.resigned &&
        Array.isArray(g.state.moves) &&
        store.get('roll.' + g.id, null) !== g.rev
      ) {
        // A player may have missed a turn while the tab was closed.
        let previous = last?.rev === g.rev - 1 ? last.state : null;
        if (!previous) {
          const { data } = await db
            .from('bg_events')
            .select('event')
            .eq('game', g.id)
            .eq('rev', g.rev - 1)
            .maybeSingle();
          if (k !== serial) return;
          previous = data?.event;
        }
        if (previous) replay = { pos: unp(previous.pos, seat), dice: previous.dice, moves: g.state.moves };
      }
      last = g;
      if (g.winner) {
        if (g.ranked) {
          read(db.from('bg_profiles').select('rating,wins,losses').eq('id', me.id).single())
            .then((p) => store.set('elo', p))
            .catch(message);
          if (g.winner === me.id) rewards().catch(message);
        }
      }
      onlineTurns
        .show({
          id: g.id,
          rev: g.rev,
          pos,
          title: g.ranked ? 'Ranked' : 'Private',
          mine,
          dice: g.state.dice,
          rival: rival.nickname,
          replay,
          result: g.winner
            ? (g.winner === me.id ? 'You won' : 'You lost') + (g.state.resigned ? ' · Resignation' : '')
            : null,
          announce: () =>
            channel?.send({ type: 'broadcast', event: 'rolling', payload: { rev: g.rev } }).catch(() => {}),
          submit: async (moves) => {
            if (k !== serial || last !== g) return;
            try {
              await send('move', g.id, g.rev, moves);
            } catch (e) {
              message(e);
              if (k === serial && last === g) last = null;
            }
            if (k === serial) refresh().catch(message);
          },
        })
        .catch(message);
    } finally {
      if (request === refreshing) refreshing = false;
    }
  }
  async function action(id) {
    if (id === 'account' || id === 'signin' || id === 'signup') return account(id === 'signup');
    if (id === 'sync') {
      if (!navigator.onLine) throw Error('Go online to sync.');
      return reconcile(true);
    }
    if (id === 'friendly' || id === 'resumeFriend') {
      leave();
      return friendTable.open(
        db,
        id === 'friendly' ? crypto.randomUUID() : store.get('friend', null)?.id,
        id === 'friendly',
        lobby,
      );
    }
    if (id === 'rank' && !linked()) return account();
    if (id === 'resignOnline' && friendTable.active()) return friendTable.resign();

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
        return location.reload();
      }
      await read(
        db.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }),
      );
      return statusEmail();
    }
    if (id === 'logout') {
      if (saving) await saving;
      if (!conflict) await sync().catch(message);
      if (
        store.get('dirty', false) &&
        !confirm('Some changes are only on this device. Sign out and keep them here for the next sign-in?')
      )
        return;
      await read(db.auth.signOut({ scope: 'local' }));
      me = null;
      return location.reload();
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
      await applyRow(await fetchSave());
      return location.reload();
    }
    if (id.startsWith('replace-')) {
      if (!confirm('Replace the cloud save with this device’s progress?')) return;
      await upload(Number(id.slice(8)));
      return location.reload();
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
      const friendly = value.match(/#friend=([a-f0-9-]{36})$/i);
      if (friendly) {
        leave();
        return friendTable.open(db, friendly[1], false, lobby);
      }
      if (!linked()) {
        const match = value.match(/[a-f0-9-]{36}/i);
        if (match) sessionStorage.setItem('bg.invite', match[0]);
        return account();
      }
      room = value.includes('?') ? new URL(value).searchParams.get('game') : value;
      if (!/^[a-f0-9-]{36}$/i.test(room)) throw Error('Paste a valid invite link');
    }
    if (['rank', 'invite', 'join'].includes(id)) {
      const g = await send(id, room);
      if (room) {
        sessionStorage.removeItem('bg.invite');
        history.replaceState(null, '', location.pathname);
      }
      return open(g.id);
    }
  }
  function statusEmail() {
    sheet(
      '<h2>Check your email</h2><p>Open the sign-in link in this browser. You can close this tab.</p><button class="btn wide pri" data-act="ok">Done</button>',
      closeSheet,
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
  addEventListener('online', () => reconcile().catch(message));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sync().catch(message);
    else if (view && view !== 'lobby') refresh().catch(message);
  });
  async function applyRow(row) {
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
  }
  let checking = false,
    pendingRefresh = false;
  async function reconcile(manual = false) {
    if (!me || accountID !== me.id || checking || !navigator.onLine) return;
    checking = true;
    try {
      if (saving) await saving;
      const row = await fetchSave();
      if (!row && current()?.rev === 0) {
        await upload(0);
        return location.reload();
      }
      if (!row && !current()) {
        // Copy the selected guest once. Its original library stays intact on sign-out.
        const data = backup();
        for (const key of ['settings', 'locker', 'matches', 'deck', 'training', 'daily', 'drill', 'live']) {
          const value = localStorage.getItem(guestPrefix + key);
          if (value != null) data[key] = JSON.parse(value);
        }
        restoreBackup(data);
        store.set('binding', { user: me.id, rev: 0 });
        store.set('dirty', true);
        await upload(0);
        return location.reload();
      }
      if (row && (!linked() || row.rev !== current().rev)) {
        if (store.get('dirty', false) && current()) {
          conflict = true;
          pendingRev = row.rev;
          status('Review saves');
          return account();
        }
        if (mode !== 'home' && !manual && linked()) {
          status('New save · return home');
          pendingRefresh = true;
          return;
        }
        await applyRow(row);
        return location.reload();
      }
      if (!linked()) return;
      const stats = await read(db.from('bg_profiles').select('rating,wins,losses').eq('id', me.id).single());
      store.set('elo', stats);
      await rewards();
      await sync();
      status('Saved to cloud');
      if (mode === 'home' && $('.accountBar')) $('.accountBar').outerHTML = badge();
    } finally {
      checking = false;
    }
  }
  const start = async () => {
    const url = new URL(location.href);
    const invite = url.searchParams.get('game');
    if (invite && /^[a-f0-9-]{36}$/i.test(invite)) sessionStorage.setItem('bg.invite', invite);
    me = (await read(db.auth.getSession())).session?.user;
    if ((me?.id || null) !== accountID) return location.reload();
    if (me) {
      const boot = !linked();
      if (boot) {
        $('#home').inert = true;
        status('Loading your account…');
      }
      try {
        await reconcile();
      } finally {
        $('#home').inert = false;
      }
    }
    const friendly = location.hash.match(/^#friend=([a-f0-9-]{36})$/i);
    if (friendly && mode === 'home') return friendTable.open(db, friendly[1], false, lobby);
    if (sessionStorage.getItem('bg.invite') && mode === 'home') await lobby();
  };
  addEventListener('storage', (e) => {
    if (e.key === authKey && JSON.parse(e.newValue || 'null')?.user?.id !== accountID) location.reload();
  });
  addEventListener('focus', () => {
    if (mode === 'home' && linked()) reconcile().catch(message);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('#netPassword,#netEmail')) {
      e.preventDefault();
      $('#sheet .btn.pri')?.click();
    }
  });
  return {
    badge,
    start: () => start().catch(message),
    onHome() {
      if (pendingRefresh) {
        pendingRefresh = false;
        reconcile().catch(message);
      }
    },
    leave,
    changed,
    lobby: () => lobby().catch(message),
    act: (id) => action(id).catch(message),
  };
})();
