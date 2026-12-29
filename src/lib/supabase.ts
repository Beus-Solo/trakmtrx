import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables. Check your .env file.');
}

// A "reset your PIN" or confirmation link lands here with its details after the #. Read them before the client is
// created, because it takes the tokens out of the address as soon as it starts.
const linkParams = new URLSearchParams(window.location.hash.slice(1));
export const openedFromResetLink = linkParams.get('type') === 'recovery';
export const linkError = linkParams.get('error_description');

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
