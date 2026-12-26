// Exercise the Edge request boundary with the real SDK and a local HTTP fixture.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
const sdk = import.meta.resolve('@supabase/supabase-js');
registerHooks({
  resolve(name, context, next) {
    if (name === 'npm:@supabase/supabase-js@2.121.0') return { url: sdk, shortCircuit: true };
    return next(name, context);
  },
});
let handler, record;
globalThis.Deno = {
  env: { get: (key) => (key === 'SUPABASE_URL' ? 'https://spec.invalid' : 'test-service') },
  serve: (fn) => {
    handler = fn;
  },
};
globalThis.fetch = async (input, init) => {
  const r = new Request(input, init);
  const path = new URL(r.url).pathname;
  if (path === '/auth/v1/user') {
    if (r.headers.get('authorization') !== 'Bearer player-session')
      return Response.json({ message: 'invalid' }, { status: 401 });
    return Response.json({ id: 'player' });
  }
  assert.equal(path, '/rest/v1/rpc/bg_play');
  assert.equal(r.headers.get('authorization'), 'Bearer test-service');
  record = await r.json();
  return Response.json({ id: 'room' });
};
await import('../supabase/functions/backgammon/index.ts');
const invoke = (token, body) =>
  handler(
    new Request('https://spec.invalid/functions/v1/backgammon', {
      method: 'POST',
      headers: token ? { authorization: 'Bearer ' + token } : {},
      body: JSON.stringify(body),
    }),
  );
assert.equal((await invoke(null, {})).status, 401);
assert.equal((await invoke('bad', { action: 'invite' })).status, 401);
assert.equal((await invoke('player-session', { action: 'edit' })).status, 400);
assert.equal(
  (await invoke('player-session', { action: 'invite', actor_id: 'other', payload: { dice: [6, 6] } })).status,
  200,
);
assert.equal(record.actor_id, 'player');
assert.notEqual(...record.payload.dice);
assert.equal(record.payload.pos.length, 52);
console.log('Edge authentication, player identity and opening dice passed');
