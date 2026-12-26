import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { advance, opening } from './turn.js';
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
};
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply({}, 405);
  try {
    const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return reply({}, 401);
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const {
      data: { user },
      error,
    } = await db.auth.getUser(token);
    if (error || !user) return reply({}, 401);
    const { action, room = null, expected = 0, moves } = await req.json();
    if (!['join', 'rank', 'invite', 'move', 'resign', 'cancel'].includes(action)) return reply({}, 400);
    let payload = opening();
    if (action === 'move' || action === 'resign') {
      const { data } = await db.from('bg_games').select('*').eq('id', room).single();
      payload = advance(data, user.id, expected, moves, action === 'resign');
    }
    const result = await db.rpc('bg_play', { actor_id: user.id, action, room, expected, payload });
    if (result.error) return reply({}, 409);
    return reply(result.data);
  } catch {
    return reply({}, 400);
  }
});
