// Account administration. Every request must carry the token of a signed-in user whose app_metadata.role is
// "admin". app_metadata can only be written with the service key or SQL, so nobody can make themselves admin.
//   list        every account, with how many items each holds (never the items themselves)
//   disable / enable
//   set_pin     username-only accounts (they have no email to reset through)
//   send_reset  email accounts
//   delete      the account and everything it owns
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, noSession);

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const OWNED_TABLES = ['transactions', 'budget_configs', 'custom_categories', 'hidden_categories', 'recurring_stops'];
const isLocal = (email?: string) => !!email && email.endsWith('@household.local');

async function list() {
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 200) break;
  }
  const { data: names, error: nameError } = await admin.from('usernames').select('user_id, username');
  if (nameError) throw nameError;
  const nameOf = new Map((names ?? []).map(n => [n.user_id, n.username]));

  const accounts = [];
  for (let i = 0; i < users.length; i += 10) {
    accounts.push(...await Promise.all(users.slice(i, i + 10).map(async u => {
      const { count, error } = await admin.from('transactions').select('id', { count: 'exact', head: true }).eq('user_id', u.id);
      if (error) throw error;
      const local = isLocal(u.email);
      return {
        id: u.id,
        kind: !u.email ? 'anonymous' : local ? 'username' : 'email',
        username: nameOf.get(u.id) ?? (local ? u.email!.split('@')[0] : u.user_metadata?.username ?? null),
        email: u.email && !local ? u.email : null,
        verified: !!u.email_confirmed_at,
        disabled: !!u.banned_until && new Date(u.banned_until) > new Date(),
        isAdmin: u.app_metadata?.role === 'admin',
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        items: count ?? 0,
      };
    })));
  }
  return accounts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function remove(id: string, email: string | undefined) {
  // The budget tables hold the owner as text with no cascade, so their rows are removed first.
  for (const table of OWNED_TABLES) {
    const { error } = await admin.from(table).delete().eq('user_id', id);
    if (error) throw error;
  }
  for (const [column, value] of [['owner_id', id], ['viewer_id', id], ['viewer_email', email]]) {
    if (!value) continue;
    const { error } = await admin.from('shared_access').delete().eq(column!, value);
    if (error) throw error;
  }
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    const { data: { user: caller } } = await admin.auth.getUser(token);
    if (caller?.app_metadata?.role !== 'admin') return reply({ error: 'Administrators only' }, 403);

    const body = await req.json();
    if (body.action === 'list') return reply({ accounts: await list() });

    const { data: found } = await admin.auth.admin.getUserById(String(body.id ?? ''));
    const target = found?.user;
    if (!target) return reply({ error: 'That account no longer exists' });
    // An administrator cannot be locked out or removed from here, including yourself.
    if (target.app_metadata?.role === 'admin') return reply({ error: 'Administrator accounts cannot be changed here' });

    if (body.action === 'disable' || body.action === 'enable') {
      const { error } = await admin.auth.admin.updateUserById(target.id, { ban_duration: body.action === 'disable' ? '876000h' : 'none' });
      if (error) return reply({ error: error.message });
    } else if (body.action === 'set_pin') {
      if (!isLocal(target.email)) return reply({ error: 'Email accounts reset their own PIN by email' });
      const pin = String(body.pin ?? '');
      if (!/^\d{6}$/.test(pin)) return reply({ error: 'The PIN must be 6 digits' });
      const { error } = await admin.auth.admin.updateUserById(target.id, { password: pin });
      if (error) return reply({ error: error.message });
    } else if (body.action === 'send_reset') {
      if (!target.email || isLocal(target.email)) return reply({ error: 'This account has no email' });
      const visitor = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, noSession);
      const { error } = await visitor.auth.resetPasswordForEmail(target.email, { redirectTo: String(body.redirectTo ?? '') || undefined });
      if (error) return reply({ error: error.message });
    } else if (body.action === 'delete') {
      await remove(target.id, target.email);
    } else {
      return reply({ error: 'Unknown action' });
    }
    console.log(`admin ${caller.id} ${body.action} ${target.id}`);
    return reply({ ok: true });
  } catch (err) {
    console.error(err instanceof Error ? err.message : JSON.stringify(err));
    return reply({ error: 'Something went wrong' });
  }
});
