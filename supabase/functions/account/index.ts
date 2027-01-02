// Account helpers for email sign-up:
//   available  is this username free?
//   register   (signed in, email verified) record the username and email it to its owner, once
//   login      log in with a username and PIN, without ever revealing the account's email
//   share      (signed in) give a username view-only access to your budget, again without revealing their email
// Email is sent only when the SMTP_USER and SMTP_PASS secrets are set (SMTP_HOST defaults to Gmail).
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, noSession);

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } });

const VALID = /^[a-z0-9._-]{3,30}$/;
const BAD_LOGIN = 'Invalid username or PIN';

async function sendUsername(to: string, username: string) {
  const user = Deno.env.get('SMTP_USER');
  const pass = Deno.env.get('SMTP_PASS');
  if (!user || !pass) return false;
  const mail = nodemailer.createTransport({
    host: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com',
    port: 465, // functions may not use 25 or 587
    secure: true,
    auth: { user, pass },
  });
  await mail.sendMail({
    from: `TRAKMTRX <${user}>`,
    to,
    subject: 'Your TRAKMTRX username',
    text: `Your account is verified.\n\nYour username is: ${username}\n\nLog in with this username and your PIN.\n`,
  });
  return true;
}

async function register(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user?.email || !user.email_confirmed_at || user.email.endsWith('@household.local')) return { error: 'Not signed in' };

  let { data: row } = await admin.from('usernames').select('username, welcome_sent_at').eq('user_id', user.id).maybeSingle();
  if (!row) {
    const username = String(user.user_metadata?.username ?? '').trim().toLowerCase();
    if (!VALID.test(username)) return { error: 'No valid username' };
    const { data: taken } = await admin.rpc('username_taken', { name: username, except_user: user.id });
    if (taken) return { error: 'taken' };
    const { error } = await admin.from('usernames').insert({ username, user_id: user.id });
    if (error) return { error: error.code === '23505' ? 'taken' : 'Could not save username' };
    row = { username, welcome_sent_at: null };
  }
  if (row.welcome_sent_at) return { ok: true };

  // Claim the send first, so two calls at once cannot email twice; give it back if sending fails.
  const { data: claimed } = await admin.from('usernames')
    .update({ welcome_sent_at: new Date().toISOString() })
    .eq('user_id', user.id).is('welcome_sent_at', null).select('user_id');
  if (!claimed?.length) return { ok: true };
  let sent = false;
  try {
    sent = await sendUsername(user.email, row.username);
  } catch (err) {
    console.error('welcome email failed', err instanceof Error ? err.message : err);
  }
  if (!sent) await admin.from('usernames').update({ welcome_sent_at: null }).eq('user_id', user.id);
  return { ok: true, emailed: sent };
}

// Older username-only accounts have no row in `usernames`; their sign-in address is the username.
async function accountIdFor(username: string): Promise<string | null> {
  const { data: row } = await admin.from('usernames').select('user_id').eq('username', username).maybeSingle();
  if (row) return row.user_id;
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const found = data.users.find(u => u.email === `${username}@household.local`);
    if (found) return found.id;
    if (data.users.length < 200) return null;
  }
}

async function share(req: Request, username: string) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return { error: 'Not signed in' };
  const viewer = VALID.test(username) ? await accountIdFor(username) : null;
  if (!viewer) return { error: 'No account with that username' };
  if (viewer === user.id) return { error: 'That is your own username' };
  const { data: already } = await admin.from('shared_access').select('id').eq('owner_id', user.id).eq('viewer_id', viewer);
  if (already?.length) return { error: 'Already shared with them' };
  // Linked straight to their account. The address column just records the username, for your list.
  const { error } = await admin.from('shared_access').insert({ owner_id: user.id, viewer_id: viewer, viewer_email: `${username}@household.local` });
  if (error) return { error: 'Could not share. Try again.' };
  return { ok: true };
}

async function login(username: string, pin: string) {
  const { data } = await admin.rpc('claim_login_attempt', { name: username });
  const claim = data?.[0];
  if (!claim) return { error: BAD_LOGIN };
  if (!claim.allowed) return { error: 'Too many wrong PINs. Try again in 15 minutes.' };
  const { data: found } = await admin.auth.admin.getUserById(claim.account_id);
  if (!found.user?.email) return { error: BAD_LOGIN };
  const visitor = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, noSession);
  const { data: signedIn, error } = await visitor.auth.signInWithPassword({ email: found.user.email, password: pin });
  if (error || !signedIn.session) return { error: BAD_LOGIN };
  await admin.from('usernames').update({ failed_attempts: 0, locked_until: null }).eq('user_id', claim.account_id);
  const { access_token, refresh_token } = signedIn.session;
  return { access_token, refresh_token };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = await req.json();
    const username = String(body.username ?? '').trim().toLowerCase();
    if (body.action === 'available') {
      if (!VALID.test(username)) return reply({ available: false });
      const { data, error } = await admin.rpc('username_taken', { name: username });
      if (error) return reply({ error: 'Could not check that username' });
      return reply({ available: !data });
    }
    if (body.action === 'register') return reply(await register(req));
    if (body.action === 'share') return reply(await share(req, username));
    if (body.action === 'login') return reply(await login(username, String(body.pin ?? '')));
    return reply({ error: 'Unknown action' });
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    return reply({ error: 'Something went wrong' });
  }
});
