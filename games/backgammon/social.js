// Only accepted friends may read a portrait or badge count. Member search uses the existing leaderboard fields.
function createSocial({ db, read, linked, account, open, send, message }) {
  let generation = 0,
    links = new Map(),
    people = new Map();
  const button = (action, id, label, main = false) =>
    `<button class="btn ${main ? 'pri' : ''}" data-social="${action}" data-peer="${esc(id)}">${esc(label)}</button>`;
  const rpc = (peer, operation) => read(db.rpc('bg_friend', { peer, operation }));
  function panel() {
    if (!accountID) return '';
    return `<section class="friendsBox"><div class="friendsTitle"><h2>Friends</h2><button class="txt" data-social="find">+ Add friend</button></div><div id="friendRows">Loading friends…</div></section>`;
  }
  const row = (p, actions, subtitle) =>
    `<div class="friendRow"><button class="peer" data-social="view" data-peer="${esc(p.id)}"><i>${esc(p.nickname.slice(0, 1).toUpperCase())}</i><span>${esc(p.nickname)}<small>${esc(subtitle || p.rating + ' Elo · ' + p.id.slice(0, 8))}</small></span></button>${actions}</div>`;
  function actions(id) {
    const f = links.get(id);
    if (!f) return button('request', id, 'Add', true);
    if (!f.accepted)
      return f.sender === accountID
        ? button('remove', id, 'Cancel')
        : button('accept', id, 'Accept', true) + button('remove', id, 'Decline');
    if (f.invitation)
      return f.out
        ? button('open', id, 'Waiting')
        : button('join', id, 'Join', true) + button('decline', id, 'Decline');
    return button('invite', id, 'Play', true);
  }
  async function update() {
    const el = $('#page.on #friendRows');
    if (!el || !accountID) return;
    const gen = ++generation;
    const rows = await read(db.from('bg_friends').select('*'));
    const peer = (f) => (f.sender === accountID ? f.recipient : f.sender);
    const rooms = rows.map((f) => f.invitation).filter(Boolean);
    const [users, hosted] = await Promise.all([
      rows.length ? read(db.from('bg_profiles').select('*').in('id', rows.map(peer))) : [],
      rooms.length ? read(db.from('bg_games').select('id').in('id', rooms)) : [],
    ]);
    if (gen !== generation || !el.isConnected) return;
    links = new Map(rows.map((f) => [peer(f), { ...f, out: hosted.some((g) => g.id === f.invitation) }]));
    for (const p of users) people.set(p.id, p);
    el.innerHTML =
      users
        .sort((a, b) => a.nickname.localeCompare(b.nickname))
        .map((p) => {
          const f = links.get(p.id);
          return row(
            p,
            actions(p.id),
            f.accepted
              ? f.invitation
                ? f.out
                  ? 'Invite sent'
                  : 'Wants to play'
                : null
              : f.sender === accountID
                ? 'Request sent'
                : 'Friend request',
          );
        })
        .join('') || '<p class="soft">Find a player by name to start a game together.</p>';
  }
  function refresh() {
    update().catch(() => {
      const el = $('#friendRows');
      if (el) el.innerHTML = button('retry', '', 'Retry friends');
    });
  }
  function find() {
    sheet(
      `<h2>Find friends</h2><p class="soft">Search by player name or paste a player ID.</p><p class="myID">Your ID · ${esc(accountID.slice(0, 8))} <button class="txt" data-social="copy">Copy full ID</button></p>
 <form id="friendSearch"><input class="t" type="search" aria-label="Player name or ID" placeholder="Name or player ID" required maxlength="36"><button class="btn pri">Find</button></form>
 <div id="foundPlayers"></div><button class="btn wide" data-act="close">Done</button>`,
      closeSheet,
    );
    const form = $('#friendSearch'),
      output = $('#foundPlayers');
    form.onsubmit = async (e) => {
      e.preventDefault();
      const term = form.querySelector('input').value.trim();
      if (!term) return;
      let query = db.from('bg_profiles').select('*').neq('id', accountID);
      query = /^[a-f0-9-]{36}$/i.test(term)
        ? query.eq('id', term)
        : query.ilike('nickname', '%' + term.replace(/[%_]/g, '') + '%');
      try {
        const results = await read(query.order('nickname').limit(15));
        for (const p of results) people.set(p.id, p);
        output.innerHTML = results.map((p) => row(p, actions(p.id))).join('') || '<p>No players found.</p>';
      } catch (e) {
        message(e);
      }
    };
    form.querySelector('input').focus();
  }
  async function card(id) {
    const p = people.get(id),
      f = links.get(id);
    if (!p) return;
    const details = f?.accepted ? await read(db.rpc('bg_friend_card', { peer: id })) : null;
    let picture = '';
    if (details) {
      // Never insert untrusted SVG, colors, paths or class names supplied by another player.
      const face = cleanFace(details.face);
      const look = {
        face,
        mode: 'face',
        frame: byID(details.frame)?.group === 'Frames' ? details.frame : null,
      };
      picture = playerPicture(look);
    }
    sheet(
      `<div class="peerCard"><div id="peerPortrait">${picture}</div><h2>${esc(p.nickname)}</h2><small>${esc(id.slice(0, 8))} · ${p.rating} Elo</small>
 <div class="big totals"><div><b>${p.wins}</b><span>Ranked wins</span></div><div><b>${p.losses}</b><span>Losses</span></div>${details ? `<div><b>${Number(details.badges)}</b><span>Badges</span></div>` : ''}</div>
 <div class="stack">${actions(id)}${f?.accepted ? button('remove', id, 'Remove friend') : ''}<button class="btn" data-act="close">Close</button></div></div>`,
      closeSheet,
    );
    if (details?.picture?.startsWith(id + '/')) {
      const slot = $('#peerPortrait');
      const { data } = await db.storage.from('bg-portraits').download(details.picture);
      if (data && slot.isConnected) {
        const img = new Image(),
          url = URL.createObjectURL(data);
        img.onload = img.onerror = () => URL.revokeObjectURL(url);
        img.alt = '';
        img.src = url;
        slot.firstElementChild.replaceChildren(img);
      }
    }
  }
  async function handle(action, id) {
    if (!linked()) return account();
    if (action === 'find') return find();
    if (action === 'retry') return refresh();
    if (action === 'copy') {
      await navigator.clipboard.writeText(accountID);
      return toast('Player ID copied');
    }
    if (action === 'view') return card(id);
    const f = links.get(id);
    if (
      action === 'remove' &&
      f?.accepted &&
      !confirm('Remove this friend and cancel any pending invitation?')
    )
      return;
    if (action === 'open' || action === 'join') {
      if (action === 'join') await send('join', f.invitation);
      closeSheet();
      return open(f.invitation);
    }
    if (action === 'invite') {
      const room = await rpc(id, 'invite');
      f.invitation = room;
      f.out = true;
      closeSheet();
      toast('Game invitation sent');
      return open(room);
    }
    await rpc(id, action);
    closeSheet();
    await update();
    toast(
      {
        request: 'Friend request sent',
        accept: 'Friend added',
        decline: 'Invitation declined',
        remove: 'Connection removed',
      }[action],
    );
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-social]');
    if (!b) return;
    b.disabled = true;
    try {
      await handle(b.dataset.social, b.dataset.peer);
    } catch (error) {
      message(error);
      refresh();
    } finally {
      b.disabled = false;
    }
  });
  function listen() {
    const channel = db.channel('friend-list-' + accountID);
    for (const col of ['sender', 'recipient'])
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bg_friends', filter: col + '=eq.' + accountID },
        async (e) => {
          refresh();
          if (e.eventType === 'INSERT' && e.new.recipient === accountID)
            toast('New friend request · Open your profile');
          if (e.new?.invitation && e.eventType === 'UPDATE') {
            const { data } = await db.from('bg_games').select('id').eq('id', e.new.invitation).maybeSingle();
            if (!data) toast('New invitation · Open Online club');
          }
        },
      );
    channel.subscribe();
    addEventListener('focus', refresh);
  }
  return {
    panel,
    refresh,
    listen,
    reserved: (room) => Array.from(links.values()).some((f) => f.invitation === room),
  };
}
