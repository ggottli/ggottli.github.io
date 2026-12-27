// Public-only smoke test. No user account is created or email sent.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const cfg = readFileSync('cloud-config.js', 'utf8').match(/const bgCloudConfig = (.*);/);
const { url, key } = JSON.parse(cfg[1]);
assert.equal(url, 'https://bwbpreahgjuflhekxwec.supabase.co');
assert.match(key, /^sb_publishable_/);
const headers = { apikey: key, 'Content-Type': 'application/json' };
const req = (path, body) =>
  fetch(url + path, {
    headers,
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
  });
const auth = await req('/auth/v1/settings');
assert.equal(auth.status, 200);
const settings = await auth.json();
assert.equal(settings.external.email, true);
assert.equal(settings.disable_signup, false);
const edge = await req('/functions/v1/backgammon', { action: 'invite' });
assert.equal(edge.status, 401);
assert.deepEqual(await edge.json(), {});
for (const name of ['bg_saves', 'bg_games', 'bg_events', 'bg_inventory', 'bg_rewards', 'bg_friends']) {
  const res = await req('/rest/v1/' + name + '?select=*&limit=0');
  assert.ok([401, 403].includes(res.status), name + ' unexpected status ' + res.status);
}
console.log('Hosted auth enabled. Anonymous Edge requests and private reads denied.');
