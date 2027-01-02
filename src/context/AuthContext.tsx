import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { supabase, openedFromResetLink } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import { isHomeScreenApp } from '../lib/themeColor';
import { callAccount, registerUsername } from '../lib/account';
import { usernameToEmail } from '../lib/username';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  /** Log in with a username or an email address. */
  signIn: (identifier: string, password: string) => Promise<string | null>;
  /** needsCode: nothing is signed in until the code sent to the email is entered. */
  signUp: (username: string, email: string, password: string) => Promise<{ error: string | null; needsCode: boolean }>;
  verifyCode: (email: string, code: string) => Promise<string | null>;
  resendCode: (email: string) => Promise<string | null>;
  sendResetLink: (email: string) => Promise<string | null>;
  /** True after arriving from a reset link, until a new PIN has been saved. */
  resetting: boolean;
  saveNewPin: (password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  changePin: (current: string, next: string) => Promise<string | null>;
  secureAccount: (email: string, password: string) => Promise<string | null>;
  /** The chosen profile face (an id from the Avatar set), or null for the initial. */
  avatar: string | null;
  chooseAvatar: (id: string | null) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => 'Not ready',
  signUp: async () => ({ error: 'Not ready', needsCode: false }),
  verifyCode: async () => 'Not ready',
  resendCode: async () => 'Not ready',
  sendResetLink: async () => 'Not ready',
  resetting: false,
  saveNewPin: async () => 'Not ready',
  signOut: async () => {},
  changePin: async () => 'Not ready',
  secureAccount: async () => 'Not ready',
  avatar: null,
  chooseAvatar: async () => 'Not ready',
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  // Kept apart from `user`, which is deliberately not replaced when only its details change.
  const [avatar, setAvatar] = useState<string | null>(null);
  const [resetting, setResetting] = useState(openedFromResetLink);

  // Whether someone was signed in the last time we looked (null until the first answer arrives).
  const hadUser = useRef<boolean | null>(null);

  useEffect(() => {
    let mounted = true;

    const applySession = (nextUser: User | null) => {
      if (!mounted) return;
      const has = nextUser !== null;
      // A Home Screen app only re-reads the status bar colour when a document loads, never
      // mid-session, and that colour differs between the login and signed-in screens. So when
      // someone signs in or out there, start a fresh load instead of updating in place. The
      // session is already persisted, so the reload lands on the right screen.
      if (hadUser.current !== null && hadUser.current !== has && isHomeScreenApp()) {
        window.location.reload();
        return;
      }
      hadUser.current = has;
      if (nextUser) registerUsername(nextUser);
      setAvatar(nextUser?.user_metadata?.avatar ?? null);
      // supabase-js announces the session again every time the app comes back to the foreground. If it is the same
      // person, keep the existing user object, so nothing downstream reloads or re-renders for no reason.
      setUser(prev => (prev && nextUser && prev.id === nextUser.id ? prev : nextUser));
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data: { session } }) => applySession(session?.user ?? null));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setResetting(true);
      applySession(session?.user ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (identifier: string, password: string) => {
    const value = identifier.trim();
    if (value.includes('@')) {
      const { error } = await supabase.auth.signInWithPassword({ email: value.toLowerCase(), password });
      return error?.message ?? null;
    }
    // Older username-only accounts first, so they never depend on the server function.
    const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(value), password });
    if (!error) return null;
    const reply = await callAccount('login', { username: value, pin: password });
    if (!reply.access_token || !reply.refresh_token) return reply.error ?? 'Invalid username or PIN';
    const { error: sessionError } = await supabase.auth.setSession({ access_token: reply.access_token, refresh_token: reply.refresh_token });
    return sessionError?.message ?? null;
  };

  const signUp = async (username: string, email: string, password: string) => {
    const check = await callAccount('available', { username });
    if (check.error) return { error: check.error, needsCode: false };
    if (!check.available) return { error: 'That username is taken', needsCode: false };
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { username } } });
    return { error: error?.message ?? null, needsCode: !error && !data.session };
  };

  const verifyCode = async (email: string, code: string) => {
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    return error?.message ?? null;
  };

  const resendCode = async (email: string) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    return error?.message ?? null;
  };

  const sendResetLink = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    return error?.message ?? null;
  };

  const saveNewPin = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) setResetting(false);
    return error?.message ?? null;
  };

  const changePin = async (current: string, next: string) => {
    if (!user?.email) return 'This session has no PIN to change';
    // Signing in again proves whoever holds the phone knows the current PIN, not just that it is unlocked.
    const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
    if (wrong) return wrong.message === 'Invalid login credentials' ? 'Your current PIN is not right' : wrong.message;
    const { error } = await supabase.auth.updateUser({ password: next });
    return error?.message ?? null;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const chooseAvatar = async (id: string | null) => {
    const previous = avatar;
    setAvatar(id);
    // Stored on the account, so it follows the person to their other devices.
    const { error } = await supabase.auth.updateUser({ data: { avatar: id } });
    if (error) setAvatar(previous);
    return error?.message ?? null;
  };

  const secureAccount = async (email: string, password: string) => {
    const { error } = await supabase.auth.updateUser({ email, password });
    return error?.message ?? null;
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, verifyCode, resendCode, sendResetLink, resetting, saveNewPin, signOut, changePin, secureAccount, avatar, chooseAvatar }}>
      {children}
    </AuthContext.Provider>
  );
};
