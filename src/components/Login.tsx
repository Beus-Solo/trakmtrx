import { useState, useRef, useEffect, FormEvent, ChangeEvent } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getThemeColor, setThemeColor } from '../lib/themeColor';
import { USERNAME_PATTERN } from '../lib/account';
import { linkError } from '../lib/supabase';

const PIN_LENGTH = 6;
// The email waiting for its code, remembered so that leaving the app to read the email does not lose the step.
const PENDING_KEY = 'trakmtrx-verify-email';
const readPending = () => { try { return localStorage.getItem(PENDING_KEY) ?? ''; } catch { return ''; } };
const writePending = (email: string) => { try { email ? localStorage.setItem(PENDING_KEY, email) : localStorage.removeItem(PENDING_KEY); } catch { /* private mode */ } };
const FIELD = 'w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400 focus:bg-white sm:text-sm';

export default function Login() {
  const { user, signIn, signUp, verifyCode, resendCode, sendResetLink, resetting, saveNewPin } = useAuth();
  const [chosenMode, setMode] = useState<'signin' | 'signup' | 'verify' | 'forgot'>(() => (readPending() ? 'verify' : 'signin'));
  // Arriving from a reset link signs the person in just far enough to choose a new PIN.
  const mode = resetting && user ? 'reset' : chosenMode;
  const [email, setEmail] = useState(readPending);
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [pinFocused, setPinFocused] = useState(false);
  const [pinVisible, setPinVisible] = useState(false);
  const [error, setError] = useState<string | null>(linkError);
  const [submitting, setSubmitting] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const pinInputRef = useRef<HTMLInputElement>(null);

  // The six boxes are only a display: the PIN lives in one real password field laid over them.
  // Six separate one-character inputs meant a password manager (iOS Passwords, 1Password…) saw the
  // first box as "the password" and could only put one digit into it.
  const handlePinChange = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setPin(next);
    setError(null);
    // A completed PIN signs in on its own — whether typed, pasted or autofilled. Never for sign-up,
    // where a mistyped PIN would create an account with it. Read the username from the DOM after a
    // beat: an autofill sets both fields in one go and React's state can lag a field behind.
    if (mode === 'signin' && next.length === PIN_LENGTH) {
      window.setTimeout(() => {
        const typedUsername = usernameRef.current?.value ?? '';
        if (pinInputRef.current?.value.length === PIN_LENGTH && typedUsername.trim()) {
          void attempt(next, typedUsername);
        }
      }, 150);
    }
  };

  const goTo = (next: 'signin' | 'signup' | 'verify' | 'forgot') => {
    setMode(next);
    if (next !== 'verify') writePending('');
    setPin('');
    setCode('');
    setError(null);
    setNotice(null);
  };
  const toggleMode = () => goTo(mode === 'signin' ? 'signup' : 'signin');
  const needsUsername = mode === 'signin' || mode === 'signup' || mode === 'forgot';
  const needsPin = mode !== 'forgot' && mode !== 'verify';

  const askForCode = (address: string, message: string) => {
    goTo('verify');
    setEmail(address);
    writePending(address);
    setNotice(message);
  };

  const resend = async () => {
    setError(null);
    const message = await resendCode(email);
    setNotice(message ? null : 'A new code is on its way.');
    setError(message);
  };

  // The hero is dark and the rest of the page is white, so everything framing it should be dark
  // too: an iOS elastic overscroll at the very top should reveal more dark rather than the app's
  // usual light background, and on a Home Screen install the status bar strip — which the system
  // paints from theme-color — should continue the hero instead of sitting above it as a pale band.
  useEffect(() => {
    const prevBody = document.body.style.background;
    const prevHtml = document.documentElement.style.background;
    const prevTheme = getThemeColor();
    // The sign-in screen has its own dark look in either mode.
    const wasDark = document.documentElement.classList.contains('dark');
    document.documentElement.classList.remove('dark');
    document.body.style.background = '#0f172a';
    document.documentElement.style.background = '#0f172a';
    setThemeColor('#0f172a');
    return () => {
      document.body.style.background = prevBody;
      document.documentElement.style.background = prevHtml;
      if (wasDark) document.documentElement.classList.add('dark');
      if (prevTheme !== undefined) setThemeColor(prevTheme);
    };
  }, []);

  const attempt = async (pinValue: string, usernameValue: string) => {
    if (submitting) return;
    setError(null);
    setNotice(null);
    if (needsUsername && !usernameValue.trim()) {
      setError(mode === 'signup' ? 'Enter a username' : 'Enter your email or username');
      return;
    }
    if (mode === 'forgot' && !usernameValue.includes('@')) {
      setError('Enter the email you signed up with. Username-only accounts have no email to send to.');
      return;
    }
    if (mode === 'signup' && !USERNAME_PATTERN.test(usernameValue.trim())) {
      setError('Username: 3 to 30 letters, numbers, dots, dashes or underscores');
      return;
    }
    if (needsPin && pinValue.length < PIN_LENGTH) {
      setError('Enter all 6 digits of your PIN');
      return;
    }
    if (mode === 'signup' && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid email address');
      return;
    }
    if (mode === 'verify' && code.length < 6) {
      setError('Enter the code from your email');
      return;
    }
    setSubmitting(true);
    let message: string | null = null;
    if (mode === 'signin') {
      message = await signIn(usernameValue, pinValue);
      if (message === 'Email not confirmed') {
        // Signed up but never entered the code: send a fresh one and finish that step.
        const address = usernameValue.trim().toLowerCase();
        message = await resendCode(address);
        askForCode(address, 'Enter the code we just emailed you to finish signing up.');
      }
    } else if (mode === 'forgot') {
      message = await sendResetLink(usernameValue.trim().toLowerCase());
      if (!message) setNotice('If that email has an account, a reset link is on its way. Open it to choose a new PIN.');
    } else if (mode === 'reset') {
      message = await saveNewPin(pinValue);
    } else if (mode === 'verify') {
      message = await verifyCode(email, code);
      if (!message) writePending('');
    } else {
      const address = email.trim().toLowerCase();
      const result = await signUp(usernameValue.trim().toLowerCase(), address, pinValue);
      message = result.error;
      if (result.needsCode) askForCode(address, `We emailed a code to ${address}. Enter it to verify your account.`);
    }
    setSubmitting(false);
    if (message) {
      setError(message);
      // After a wrong PIN, start the PIN over rather than leaving six digits to delete.
      if (mode === 'signin') {
        setPin('');
        pinInputRef.current?.focus();
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void attempt(pin, username);
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="relative overflow-hidden bg-slate-900 px-6 pb-16 pt-14 animate-hero-drop">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">TRAKMTRX</h1>
        <p className="mt-2 text-sm text-slate-300">
          {{ signin: 'Welcome back — sign in to continue.', signup: 'Create an account to get started.', verify: 'Check your email for the code.', forgot: 'We will email you a link to choose a new PIN.', reset: 'Choose a new PIN for your account.' }[mode]}
        </p>
        <svg
          viewBox="0 0 400 56"
          preserveAspectRatio="none"
          className="absolute inset-x-0 -bottom-px h-12 w-full text-white"
        >
          <path d="M0,56 C110,0 290,56 400,8 L400,56 Z" fill="currentColor" className="animate-wave-rise" />
        </svg>
      </div>

      <div className="mx-auto w-full max-w-sm px-6 pb-10 pt-2">
        <h2 className="text-2xl font-bold text-slate-900 animate-rise-in" style={{ animationDelay: '160ms' }}>
          {{ signin: 'Login', signup: 'Sign up', verify: 'Verify email', forgot: 'Forgot PIN', reset: 'New PIN' }[mode]}
        </h2>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {needsUsername && (
          <div className="animate-rise-in" style={{ animationDelay: '220ms' }}>
            <label htmlFor="username" className="mb-1.5 block text-xs font-medium text-slate-500">
              {mode === 'signin' ? 'Email or username' : mode === 'forgot' ? 'Email' : 'Username'}
            </label>
            <input
              id="username"
              name="username"
              ref={usernameRef}
              type="text"
              inputMode={mode === 'forgot' || mode === 'signin' ? 'email' : 'text'}
              autoComplete="username"
              required
              autoCapitalize="none"
              autoCorrect="off"
              placeholder={mode === 'signin' ? 'Enter your email or username' : mode === 'forgot' ? 'you@example.com' : 'Choose a username'}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400 focus:bg-white sm:text-sm"
            />
          </div>
          )}

          {needsPin && (
          <div className="animate-rise-in" style={{ animationDelay: '280ms' }}>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{mode === 'reset' ? 'New PIN' : 'PIN'}</span>
              <button
                type="button"
                onClick={() => setPinVisible(v => !v)}
                aria-label={pinVisible ? 'Hide PIN' : 'Show PIN'}
                className="flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-600"
              >
                {pinVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {pinVisible ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="relative">
              <div className="flex justify-between gap-2" aria-hidden="true">
                {Array.from({ length: PIN_LENGTH }, (_, i) => {
                  const active = pinFocused && i === Math.min(pin.length, PIN_LENGTH - 1);
                  return (
                    <div
                      key={i}
                      className={`flex h-14 w-full items-center justify-center rounded-2xl border text-lg text-slate-900 ${
                        active ? 'border-slate-400 bg-white' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      {pin[i] ? (pinVisible ? pin[i] : '•') : ''}
                    </div>
                  );
                })}
              </div>
              <input
                id="pin"
                name="password"
                ref={pinInputRef}
                aria-label="PIN"
                type={pinVisible ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                maxLength={PIN_LENGTH}
                value={pin}
                onChange={handlePinChange}
                onFocus={() => setPinFocused(true)}
                onBlur={() => setPinFocused(false)}
                className="absolute inset-0 h-full w-full cursor-text opacity-0"
              />
            </div>
          </div>
          )}

          {mode === 'signup' && (
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-slate-500">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={FIELD}
              />
            </div>
          )}

          {mode === 'verify' && (
            <div>
              <label htmlFor="code" className="mb-1.5 block text-xs font-medium text-slate-500">
                Verification code
              </label>
              <input
                id="code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                placeholder="Code from your email"
                value={code}
                onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError(null); }}
                className={`${FIELD} text-center tracking-[0.4em] placeholder:tracking-normal`}
              />
              <div className="mt-2 flex justify-between text-xs font-medium text-slate-500">
                <button type="button" onClick={() => goTo('signup')} className="hover:text-slate-900">Change email</button>
                <button type="button" onClick={() => void resend()} className="hover:text-slate-900">Resend code</button>
              </div>
            </div>
          )}

          {mode === 'signin' && (
            <div className="-mt-2 text-right">
              <button type="button" onClick={() => goTo('forgot')} className="text-xs font-medium text-slate-500 hover:text-slate-900">Forgot PIN?</button>
            </div>
          )}

          {notice && <p role="status" className="rounded-2xl bg-slate-100 px-4 py-3 text-center text-xs text-slate-700">{notice}</p>}

          {error && <p className="text-center text-xs text-red-600">{error}</p>}

          <div className="animate-rise-in" style={{ animationDelay: '340ms' }}>
            <button
              type="submit"
              disabled={submitting}
              style={{ width: submitting ? '3.5rem' : '100%' }}
              className="mx-auto flex items-center justify-center gap-2 rounded-full bg-slate-900 py-3.5 text-sm font-semibold text-white transition-[width,transform] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] hover:bg-slate-800 active:scale-[0.97] disabled:opacity-100"
            >
              {submitting ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : { signin: 'Login', signup: 'Create account', verify: 'Verify', forgot: 'Send reset link', reset: 'Save new PIN' }[mode]}
            </button>
          </div>
        </form>

        {mode !== 'reset' && (
        <p className="mt-8 text-center text-sm text-slate-500 animate-rise-in" style={{ animationDelay: '400ms' }}>
          {mode === 'signin' ? (
            <>Don't have an account? <button onClick={toggleMode} className="font-semibold text-slate-900">Sign up</button></>
          ) : (
            <>Already have an account? <button onClick={toggleMode} className="font-semibold text-slate-900">Login</button></>
          )}
        </p>
        )}
      </div>
    </div>
  );
}
