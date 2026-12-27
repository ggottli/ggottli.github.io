import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { advance, opening } from '../supabase/functions/backgammon/turn.js';
import { flip, legalSteps } from '../supabase/functions/backgammon/rules.js';
const db = new PGlite();
const [a, b, c] = Array.from({ length: 3 }, () => crypto.randomUUID());
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
create publication supabase_realtime;
insert into auth.users values('${a}'),('${b}'),('${c}');`);
await db.exec(readFileSync('supabase/migrations/20261226000100_backgammon.sql', 'utf8'));
await db.exec(`create schema storage;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select,insert,delete on storage.objects to authenticated;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;`);
await db.exec(readFileSync('supabase/migrations/20261226000200_portraits.sql', 'utf8'));
await db.exec(readFileSync('supabase/migrations/20261226000300_friends.sql', 'utf8'));
const sql = async (s, p = []) => (await db.query(s, p)).rows;
for (const u of [a, b, c]) {
  await db.exec(`set role authenticated;set test.uid='${u}'`);
  await sql("insert into storage.objects values ('bg-portraits',$1)", [u + '/test.jpg']);
  assert.equal((await sql('select * from storage.objects')).length, 1);
  await assert.rejects(
    sql("insert into storage.objects values ('bg-portraits','invalid/test.jpg')"),
    /row-level/,
  );
  await sql(`select bg_save(0,'{"tabula":2}','Guest')`);
  await assert.rejects(sql(`select bg_save(0,'{"tabula":2}','Guest')`), /changed/);
  assert.equal((await sql('select * from bg_saves')).length, 1);
  await assert.rejects(sql('update bg_profiles set rating=9999'), /permission/);
  await assert.rejects(sql("select bg_play(auth.uid(),'rank',null,0,null)"), /permission/);
  await db.exec('reset role');
}
const saveSQL = "select bg_save(1,$1,'Player')";
const buy = (item) =>
  sql(saveSQL, [JSON.stringify({ tabula: 2, matches: [], locker: { owned: [item], awards: [] } })]);
await assert.rejects(buy('aurora'), /balance/);
await buy('reef');
assert.equal((await sql('select * from bg_inventory')).length, 1);
await db.exec('set role service_role');
const play = async (user, action, game = {}, payload = opening()) =>
  (
    await sql('select * from bg_play($1,$2,$3,$4,$5)', [
      user,
      action,
      game.id || null,
      game.rev || 0,
      JSON.stringify(payload),
    ])
  )[0];
const asUser = async (u) => db.exec(`reset role;set role authenticated;set test.uid='${u}'`);
const friend = async (peer, op) => (await sql('select bg_friend($1,$2) as room', [peer, op]))[0].room;
await asUser(a);
await sql('select bg_save(1,$1,$2)', [
  JSON.stringify({
    tabula: 2,
    locker: { face: { hair: 1 }, mode: 'photo', sharePhoto: true, awards: [], owned: [] },
    portraitKey: a + '/test.jpg',
  }),
  'Alice',
]);
await friend(b, 'request');
await assert.rejects(friend(b, 'accept'));
await assert.rejects(friend(b, 'invite'));
await asUser(b);
assert.equal((await sql('select bg_friend_card($1) card', [a]))[0].card, null);
await friend(a, 'accept');
assert.equal((await sql('select bg_friend_card($1) card', [a]))[0].card.picture, a + '/test.jpg');
assert.equal((await sql('select * from storage.objects')).length, 2);
const reserved = { id: await friend(a, 'invite') };
await asUser(c);
assert.equal((await sql('select * from bg_friends')).length, 0);
assert.equal((await sql('select * from storage.objects')).length, 1);
await db.exec('reset role;set role service_role');
await assert.rejects(play(c, 'join', reserved), /Reserved/);
await play(a, 'join', reserved);
await asUser(a);
assert.equal((await sql('select invitation from bg_friends'))[0].invitation, null);
await friend(b, 'invite');
await asUser(b);
await friend(a, 'decline');
await friend(a, 'remove');
assert.equal((await sql('select * from storage.objects')).length, 1);
await db.exec('reset role;set role service_role');
console.log('Mutual requests, private cards, photo opt-in, reserved games and removal passed');
const room = await play(a, 'invite');
await assert.rejects(play(a, 'join', room));
const joined = await play(b, 'join', room);
await assert.rejects(play(c, 'join', room));
await play(a, 'resign', joined);
await play(a, 'rank');
let g = await play(b, 'rank');
assert.throws(() => advance(g, c, g.rev, []));
assert.throws(() => advance(g, g.turn_id, g.rev, []));
assert.throws(() => advance(g, g.turn_id, g.rev, [[25, 1, 5]]));
while (!g.winner) {
  const actor = g.turn_id;
  const [x, y] = g.state.dice;
  let rest = x === y ? Array(4).fill(x) : [x, y],
    pos = Int8Array.from(g.state.pos);
  if (actor === b) pos = flip(pos);
  const moves = [];
  for (;;) {
    const s = legalSteps(pos, rest)[0];
    if (!s) break;
    moves.push([s.from, s.to, s.die]);
    pos = s.pos;
    rest = s.rest;
  }
  const next = advance(g, actor, g.rev, moves);
  const old = g;
  g = await play(actor, 'move', g, next);
  if (g.rev === 2 || g.winner) await assert.rejects(play(actor, 'move', old, next));
  assert(g.rev < 2000);
}
assert.equal((await sql('select * from bg_rewards')).length, 1);
assert.equal((await sql('select * from bg_profiles where rating=1216')).length, 1);
await db.exec(`reset role; set role authenticated;set test.uid='${c}'`);
for (const table of ['bg_games', 'bg_events', 'bg_rewards'])
  assert.equal((await sql('select * from ' + table)).length, 0);
console.log(
  'Postgres RLS, save conflicts, private rooms, ranked game, duplicate turns, Elo and payout passed',
  g.rev,
);
await db.close();
