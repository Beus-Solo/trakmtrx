// Calls to the `account` server function (supabase/functions/account).
import { supabase } from './supabase';
import { isUsernameEmail } from './username';
import type { User } from '@supabase/supabase-js';

export const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/i;

interface Reply {
  error?: string;
  available?: boolean;
  access_token?: string;
  refresh_token?: string;
}

export const callAccount = async (action: 'available' | 'register' | 'login' | 'share', body: Record<string, string> = {}): Promise<Reply> => {
  const { data, error } = await supabase.functions.invoke<Reply>('account', { body: { action, ...body } });
  return error || !data ? { error: 'Could not reach the server. Try again.' } : data;
};

// Once an email account is verified, the server records its username and emails it. Safe to call on every visit:
// it only does anything the first time.
const registered = new Set<string>();
export const registerUsername = (user: User) => {
  if (!user.email || isUsernameEmail(user.email) || !user.user_metadata?.username || registered.has(user.id)) return;
  registered.add(user.id);
  // Deferred: supabase-js must not be called from inside its own auth callback.
  window.setTimeout(() => void callAccount('register'), 0);
};
