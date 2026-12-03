// Warranty Keeper: sends the morning phone reminders, and test reminders from the app.
// Deploy in Supabase > Edge Functions > Deploy a new function > Via Editor, name it send-reminders.
// Then turn OFF "Verify JWT" for this function (it checks access itself).
// Secrets it needs (Edge Functions > Secrets): VAPID_PRIVATE_KEY, VAPID_CONTACT, CRON_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildPushHTTPRequest } from 'npm:@pushforge/builder@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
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

// ---- calendar dates as YYYY-MM-DD ----
const toUTC = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(toUTC(s) + n * 86400000);
const addMonths = (s: string, n: number) => {
  const [y, m, d] = s.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return iso(Date.UTC(y, m - 1 + n, Math.min(d, last)));
};
const diff = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
const months = (n: unknown, unit: unknown) => (Number(n) || 0) * (unit === 'years' ? 12 : 1);
const valid = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const when = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

// deno-lint-ignore no-explicit-any
type Item = Record<string, any>;
function dueEvents(items: Item[], today: string) {
  const out: { id: string; text: string }[] = [];
  for (const it of items) {
    if (!it || it.sample || !valid(it.purchaseDate)) continue;
    const end = addDays(addMonths(it.purchaseDate, months(it.warrantyN, it.warrantyUnit) + months(it.extN, it.extUnit)), -1);
    const left = diff(today, end);
    if ([15, 7, 1, 0].includes(left)) out.push({ id: it.id, text: `Warranty on ${it.name} ends ${when(left)}` });
    for (const p of it.parts ?? []) {
      const pLeft = diff(today, addDays(addMonths(it.purchaseDate, months(p.n, p.unit)), -1));
      if ([15, 7, 1, 0].includes(pLeft)) out.push({ id: it.id, text: `${p.name} warranty on ${it.name} ends ${when(pLeft)}` });
    }
    if (valid(it.returnBy)) {
      const rLeft = diff(today, it.returnBy);
      if ([2, 1, 0].includes(rLeft)) out.push({ id: it.id, text: `Last day to return ${it.name} is ${rLeft === 0 ? 'today' : rLeft === 1 ? 'tomorrow' : 'in 2 days'}` });
    }
    for (const u of it.upkeep ?? []) {
      let base = it.purchaseDate;
      if (valid(u.lastDone)) base = u.lastDone;
      else if (valid(u.since) && u.since > it.purchaseDate) base = u.since;
      const n = Number(u.everyN) || 1;
      const next = u.everyUnit === 'weeks' ? addDays(base, n * 7) : addMonths(base, n * (u.everyUnit === 'years' ? 12 : 1));
      const uLeft = diff(today, next);
      if (uLeft === 0) out.push({ id: it.id, text: `${u.task} for ${it.name} is due today` });
      else if (uLeft < 0 && -uLeft % 7 === 0) out.push({ id: it.id, text: `${u.task} for ${it.name} is ${-uLeft} days overdue` });
    }
    for (const c of it.complaints ?? []) {
      if (c.status === 'fixed' || c.status === 'closed') continue;
      if (c.followUp === today) out.push({ id: it.id, text: `Follow up on ${c.number ? `complaint ${c.number}` : 'the complaint'} for ${it.name} today` });
    }
  }
  return out;
}

function todayIn(tz: string) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch (_) {
    return new Date().toISOString().slice(0, 10);
  }
}

// deno-lint-ignore no-explicit-any
async function send(sub: { endpoint: string; keys: any }, payload: Record<string, unknown>) {
  try {
    return await sendOne(sub, payload);
  } catch (e) {
    // one broken device must not stop reminders for everyone else
    console.error('Could not send to a device:', (e as Error)?.message ?? e);
    return 0;
  }
}
// deno-lint-ignore no-explicit-any
async function sendOne(sub: { endpoint: string; keys: any }, payload: Record<string, unknown>) {
  const { endpoint, headers, body } = await buildPushHTTPRequest({
    privateJWK: JSON.parse(Deno.env.get('VAPID_PRIVATE_KEY') ?? '{}'),
    subscription: { endpoint: sub.endpoint, keys: sub.keys },
    message: {
      payload,
      adminContact: Deno.env.get('VAPID_CONTACT') ?? 'mailto:owner@example.com',
      options: { ttl: 86400, urgency: 'normal', topic: 'warranty-keeper' },
    },
  });
  const res = await fetch(endpoint, { method: 'POST', headers, body });
  if (res.status === 404 || res.status === 410) await admin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  return res.status;
}

async function dailyRun() {
  const { data: subs, error } = await admin.from('push_subscriptions').select('endpoint, keys, user_id, tz');
  if (error) throw error;
  if (!subs?.length) return { sent: 0, devices: 0 };
  const userIds = [...new Set(subs.map((s) => s.user_id))];
  const { data: members } = await admin.from('household_members').select('household_id, user_id').in('user_id', userIds);
  const homeIds = [...new Set((members ?? []).map((m) => m.household_id))];
  const rows: { household_id: string; data: Item }[] = [];
  for (let from = 0; homeIds.length; from += 1000) {
    const { data } = await admin.from('items').select('household_id, data').eq('deleted', false).in('household_id', homeIds).range(from, from + 999);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  let sent = 0;
  for (const sub of subs) {
    const today = todayIn(sub.tz || 'UTC');
    const homes = (members ?? []).filter((m) => m.user_id === sub.user_id).map((m) => m.household_id);
    const events = dueEvents(rows.filter((r) => homes.includes(r.household_id)).map((r) => r.data), today);
    if (!events.length) continue;
    const { error: dup } = await admin.from('sent_reminders').insert({ key: `${today}|${sub.endpoint.slice(-150)}` });
    if (dup) continue; // already sent today
    const title = events.length === 1 ? events[0].text : `${events.length} things need your attention`;
    const body = events.length === 1
      ? 'Open Warranty Keeper for the details.'
      : events.slice(0, 3).map((e) => e.text).join('\n') + (events.length > 3 ? `\nand ${events.length - 3} more` : '');
    const status = await send(sub, { title, body, url: events.length === 1 ? `./?open=${encodeURIComponent(events[0].id)}` : './' });
    if (status >= 200 && status < 300) sent++;
  }
  await admin.from('sent_reminders').delete().lt('sent_at', new Date(Date.now() - 30 * 86400000).toISOString());
  return { sent, devices: subs.length };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    // the daily run, started by the cron job
    const cron = req.headers.get('x-cron-secret');
    if (cron && cron === Deno.env.get('CRON_SECRET')) return json(await dailyRun());

    // a test reminder for the signed-in person
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    const user = data?.user;
    if (!user) return json({ error: 'Not allowed' }, 401);
    const { data: subs } = await admin.from('push_subscriptions').select('endpoint, keys').eq('user_id', user.id);
    let sent = 0;
    for (const s of subs ?? []) {
      const status = await send(s, { title: 'Warranty Keeper', body: 'Reminders are working. You will get them here on the mornings something needs attention.', url: './' });
      if (status >= 200 && status < 300) sent++;
    }
    return json({ sent, devices: (subs ?? []).length });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
