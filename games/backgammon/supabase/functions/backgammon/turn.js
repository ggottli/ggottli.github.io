import { start, flip, legalSteps } from './rules.js';
function die() {
  let n;
  do n = crypto.getRandomValues(new Uint8Array(1))[0];
  while (n >= 252);
  return 1 + (n % 6);
}
export function opening() {
  const a = die();
  let b;
  do b = die();
  while (b === a);
  return { pos: Array.from(start()), first: a > b ? 0 : 1, dice: [a, b] };
}
export function advance(g, user, rev, moves, resign = false) {
  if (!g.guest || g.winner || ![g.host, g.guest].includes(user) || rev !== g.rev) throw Error('Unavailable');
  if (resign) return { ...g.state, resigned: true, moves: [] };
  if (g.turn_id !== user || !Array.isArray(moves) || moves.length > 4) throw Error('Wrong turn');
  const seat = g.host === user ? 0 : 1;
  let pos = Int8Array.from(g.state.pos);
  if (seat) pos = flip(pos);
  const [a, b] = g.state.dice;
  let rest = a === b ? Array(4).fill(a) : [a, b];
  for (const [from, to, die] of moves) {
    const step = legalSteps(pos, rest).find((s) => s.from === from && s.to === to && s.die === die);
    if (!step) throw Error('Illegal move');
    ({ pos, rest } = step);
  }
  if (legalSteps(pos, rest).length) throw Error('Incomplete turn');
  const won = pos[0] === 15;
  return {
    pos: Array.from(seat ? flip(pos) : pos),
    moves: moves.map(([x, y, z]) => [x, y, z]),
    won,
    dice: won ? [] : [die(), die()],
  };
}
