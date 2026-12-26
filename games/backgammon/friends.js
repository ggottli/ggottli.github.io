// Unrated tables use a random, link-only Realtime topic. No identity, save or wallet is broadcast.
const friendTable = (() => {
  let active;
  function stop() {
    if (!active) return;
    clearInterval(active.timer);
    active.db.removeChannel(active.ch);
    active = null;
    if (location.hash.startsWith('#friend='))
      history.replaceState(null, '', location.pathname + location.search);
  }
  function open(db, id, host, back) {
    stop();
    if (!/^[a-f0-9-]{36}$/i.test(id)) return back();
    const saved = store.get('friend', null);
    const state = saved?.id === id ? saved : { id, seat: host ? 0 : 1, game: null };
    const seat = state.seat;
    const link = location.origin + location.pathname + '#friend=' + id;
    const ch = db.channel('friendly-' + id);
    const session = (active = { db, ch });
    const save = () => store.set('friend', state);
    save();
    const tell = () =>
      ch.send({ type: 'broadcast', event: 'table', payload: { seat, game: state.game } }).catch(() => {});
    const check = (g) =>
      g &&
      Number.isSafeInteger(g.n) &&
      g.n >= 1 &&
      validPosition(g.pos) &&
      [0, 1].includes(g.turn) &&
      Array.isArray(g.dice) &&
      g.dice.length === 2 &&
      g.dice.every((x) => Number.isInteger(x) && x >= 1 && x <= 6);
    function play() {
      const g = state.game;
      save();
      const pos = seat ? [g.pos[1], g.pos[0]] : g.pos;
      const tk = trainingBoard(
        'online',
        pos.map((a) => a.slice()),
        'Friendly',
      );
      const mine = seat === g.turn;
      L.turn = mine ? 0 : 1;
      plates(M.names, pos, null, L.turn);
      if (g.winner != null) {
        say(g.winner === seat ? 'You won!' : 'Your friend won');
        acts([{ id: 'club', label: 'Online club', pri: 1 }]);
        return;
      }
      if (!mine) {
        board.setDice(g.dice, 1);
        say('Your friend’s turn');
        acts([
          { id: 'club', label: 'Online club' },
          { id: 'resignOnline', label: 'Resign' },
        ]);
        return;
      }
      humanPlay(0, L.pos, g.dice).then((moves) => {
        if (active !== session || tk !== token || state.game !== g) return;
        state.game = {
          n: g.n + 1,
          turn: 1 - seat,
          pos: seat ? [L.pos[1], L.pos[0]] : L.pos,
          moves,
          dice: [die(), die()],
          winner: L.pos[0][0] === 15 ? seat : null,
        };
        play();
        tell();
      });
    }
    session.resign = () => {
      const g = state.game;
      if (g && g.winner == null && confirm('Resign this friendly game?')) {
        state.game = { ...g, n: g.n + 1, winner: 1 - seat, resigned: true };
        play();
        tell();
      }
    };
    function receive({ payload }) {
      if (active !== session || payload?.seat !== 1 - seat) return;
      const next = payload.game,
        g = state.game;
      if (!g && !next && !seat) {
        const a = die();
        let b;
        do b = die();
        while (a === b);
        state.game = { pos: unp(E.start(), 0), n: 1, turn: a > b ? 0 : 1, dice: [a, b] };
        play();
        tell();
        return;
      }
      if (g && (!next || next.n < g.n)) {
        tell();
        return;
      }
      if (!check(next) || (g && (g.winner != null || next.n <= g.n))) return;
      if (g) {
        if (next.n !== g.n + 1) return;
        if (next.resigned) {
          if (next.winner !== seat) return;
        } else {
          if (g.turn === seat || next.turn !== seat || !Array.isArray(next.moves) || next.moves.length > 4)
            return;
          let pos = p52(g.turn, g.pos),
            rest = g.dice[0] === g.dice[1] ? Array(4).fill(g.dice[0]) : g.dice;
          for (const m of next.moves) {
            const step = E.legalSteps(pos, rest).find(
              (s) => s.from === m?.[0] && s.to === m?.[1] && s.die === m?.[2],
            );
            if (!step) return;
            ({ pos, rest } = step);
          }
          if (
            E.legalSteps(pos, rest).length ||
            JSON.stringify(unp(pos, g.turn)) !== JSON.stringify(next.pos) ||
            next.winner !== (pos[0] === 15 ? g.turn : null)
          )
            return;
        }
      }
      state.game = next;
      play();
    }
    page(
      `<h1>Friendly game</h1><div class="velvet"><div class="clubDice"><i>⚄</i><i>⚂</i></div><small>LIVE · UNRATED</small><h2>${seat ? 'Joining your friend' : 'Invite a friend'}</h2><p id="friendStatus">Connecting…</p></div><div class="stack">${seat ? '' : `<input readonly class="t" id="inviteURL" aria-label="Invitation" value="${esc(link)}"><button class="btn pri" data-net="copy">Copy invitation</button>${navigator.share ? '<button class="btn" id="shareFriend">Share link</button>' : ''}`}<p class="soft">Keep this table open. Anyone with the link can play. Return on this browser from Online club.</p></div>`,
      null,
      back,
    );
    if ($('#shareFriend'))
      $('#shareFriend').onclick = () =>
        navigator.share({ title: 'Play Backgammon', url: link }).catch(() => {});
    if (state.game) play();
    ch.on('broadcast', { event: 'table' }, receive).subscribe((status) => {
      if (active !== session) return;
      const node = $('#page.on #friendStatus');
      if (node)
        node.textContent =
          status === 'SUBSCRIBED'
            ? seat
              ? 'Waiting for the host…'
              : 'Send this link to start playing.'
            : 'Reconnecting…';
      if (status === 'SUBSCRIBED') tell();
    });
    session.timer = setInterval(() => {
      if (ch.state === 'joined') tell();
    }, 4500);
  }
  return { stop, open, active: () => !!active, resign: () => active?.resign() };
})();
