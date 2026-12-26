// Both online transports deliver a board plus a predetermined roll.
// A live roll signal is cosmetic. The submitted turn is sufficient to replay it.
const onlineTurns = (() => {
  let waiting;
  function signal(id, rev) {
    if (waiting?.id === id && waiting.rev === rev && waiting.tk === token && mode === 'online')
      waiting.roll();
  }
  async function present({
    id,
    rev,
    pos,
    title,
    rival = 'Friend',
    mine,
    dice,
    result,
    replay,
    announce,
    submit,
  }) {
    const start = replay?.pos || pos;
    // Keep the mounted canvas, focus and board layout through turn changes.
    if (mode !== 'online' || M?.tableID !== id) {
      trainingBoard('online', start, title);
      M.tableID = id;
    } else {
      ++token;
      wait = U = null;
      board.clear();
      if (!replay?.seen) board.dice = [];
      L.pos = start;
      showPos();
      acts([]);
    }
    const tk = token;
    const current = () => mode === 'online' && tk === token;
    M.names = ['You', rival];
    L.turn = replay ? 1 : mine ? 0 : 1;
    plates(M.names, start, null, L.turn);
    waiting = null;
    if (replay) {
      say(rival + ' rolls');
      // If the live roll already played, keep the dice still during the handoff.
      if (!replay.seen) {
        snd.dice();
        await board.rollDice(replay.dice, 1);
      }
      if (!current()) return;
      say(replay.moves.length ? rival + ' plays ' + replay.dice.join('–') : rival + ' has no legal moves');
      await sleep(280 / S.speed);
      if (!current()) return;
      await playMoves(1, replay.moves, replay.dice);
      if (!current()) return;
      await sleep((replay.moves.length ? 400 : 800) / S.speed);
      if (!current()) return;
      L.pos = pos;
      L.turn = 0;
      showPos();
      plates(M.names, pos, null, result ? -1 : 0);
    }
    if (result) {
      store.del('roll.' + id);
      say(result);
      acts([{ id: 'club', label: 'Online club', pri: 1 }]);
      return;
    }
    if (!mine) {
      say(rival + ' to roll');
      const w = (waiting = { id, rev, tk, animation: null });
      w.roll = () => {
        if (w.animation) return;
        say(rival + ' rolls');
        snd.dice();
        w.animation = board.rollDice(dice, 1).then(() => {
          if (current()) say(rival + ' is moving');
        });
      };
      acts([
        { id: 'club', label: 'Online club' },
        { id: 'resignOnline', label: 'Resign' },
      ]);
      return;
    }
    const key = 'roll.' + id;
    if (store.get(key, null) !== rev) {
      say('Your turn · Roll the dice');
      acts([{ id: 'roll', label: 'Roll', pri: 1 }]);
      if ((await ask('onlineRoll')) !== 'roll' || !current()) return;
      acts([]);
      say('Rolling…');
      board.last = [];
      store.set(key, rev);
      announce();
      snd.dice();
      await board.rollDice(dice, 0);
      if (!current()) return;
    } else announce();
    const moves = await humanPlay(0, L.pos, dice);
    if (!current()) return;
    acts([]);
    say('Submitting turn…');
    await submit(moves);
  }
  async function show(options) {
    const previous = waiting;
    if (
      options.replay &&
      previous?.tk === token &&
      previous.id === options.id &&
      previous.rev === options.rev - 1 &&
      previous.animation
    ) {
      await previous.animation;
      if (previous.tk !== token) return;
      options.replay.seen = true;
    }
    return present(options);
  }
  return { show, signal };
})();
