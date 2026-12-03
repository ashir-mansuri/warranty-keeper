// Warranty Keeper: receives bill emails from your Gmail script and puts them in the app's inbox.
// Deploy in Supabase > Edge Functions > Deploy a new function > Via Editor, name it email-inbox.
// Then turn OFF "Verify JWT" for this function (it checks the email key itself).
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (keys.default) return keys.default;
    const first = Object.values(keys)[0];
    if (typeof first === 'string') return first;
  } catch (_) { /* use the older key below */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

const ALLOWED = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  try {
    const { token, messages } = await req.json();
    if (!token || typeof token !== 'string') return json({ error: 'The email key is missing.' }, 401);
    const { data: owner } = await admin.from('email_tokens').select('user_id').eq('token', token).maybeSingle();
    if (!owner) return json({ error: 'Unknown email key. Copy it again from the app.' }, 401);

    let added = 0;
    for (const m of (Array.isArray(messages) ? messages : []).slice(0, 20)) {
      const messageId = String(m?.id ?? '').slice(0, 200);
      if (!messageId) continue;
      const { data: seen } = await admin.from('inbox').select('id').eq('user_id', owner.user_id).eq('message_id', messageId).maybeSingle();
      if (seen) continue;

      const files: { name: string; type: string; path: string }[] = [];
      const list = Array.isArray(m.files) ? m.files.slice(0, 4) : [];
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        if (!f || typeof f.data !== 'string' || !ALLOWED.test(String(f.type))) continue;
        try {
          const bytes = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0));
          if (bytes.length > 15_000_000) continue;
          const safe = String(f.name ?? 'file').replace(/[^\w.\-]+/g, '_').slice(0, 80) || 'file';
          const path = `${owner.user_id}/${crypto.randomUUID()}/${i}-${safe}`;
          const { error } = await admin.storage.from('inbox').upload(path, bytes, { contentType: f.type, upsert: false });
          if (!error) files.push({ name: String(f.name ?? 'file').slice(0, 120), type: f.type, path });
        } catch (_) {
          // a damaged attachment is skipped; the email itself still arrives
        }
      }

      const { error } = await admin.from('inbox').insert({
        user_id: owner.user_id,
        message_id: messageId,
        subject: String(m.subject ?? '').slice(0, 300),
        sender: String(m.from ?? '').slice(0, 300),
        body: String(m.body ?? '').slice(0, 20000),
        files,
      });
      if (!error) added++;
    }
    return json({ added });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
