import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { supabase, openedFromResetLink } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import { isHomeScreenApp } from '../lib/themeColor';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  /** Sign up with a real email address. needsConfirmation: nothing is signed in until the link in the email is opened. */
  signUpWithEmail: (username: string, email: string, password: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  sendResetLink: (email: string) => Promise<string | null>;
  /** True after arriving from a reset link, until a new PIN has been saved. */
  resetting: boolean;
  saveNewPin: (password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  secureAccount: (email: string, password: string) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => 'Not ready',
  signUp: async () => 'Not ready',
  signUpWithEmail: async () => ({ error: 'Not ready', needsConfirmation: false }),
  sendResetLink: async () => 'Not ready',
  resetting: false,
  saveNewPin: async () => 'Not ready',
  signOut: async () => {},
  secureAccount: async () => 'Not ready',
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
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

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error?.message ?? null;
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return error?.message ?? null;
  };

  const signUpWithEmail = async (username: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username }, emailRedirectTo: window.location.origin },
    });
    return { error: error?.message ?? null, needsConfirmation: !error && !data.session };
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

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const secureAccount = async (email: string, password: string) => {
    const { error } = await supabase.auth.updateUser({ email, password });
    return error?.message ?? null;
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signUpWithEmail, sendResetLink, resetting, saveNewPin, signOut, secureAccount }}>
      {children}
    </AuthContext.Provider>
  );
};
