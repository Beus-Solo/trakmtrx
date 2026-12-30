import { useState, FormEvent } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { displayName } from '../lib/username';

const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400 sm:text-sm';
const digits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

export default function ChangePin() {
  const { user, changePin } = useAuth();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (current.length < 6 || next.length < 6) return setError('A PIN has 6 digits');
    if (next !== again) return setError('The new PINs do not match');
    if (next === current) return setError('Choose a PIN that is different from the current one');
    setBusy(true);
    const message = await changePin(current, next);
    setBusy(false);
    if (message) return setError(message);
    setCurrent('');
    setNext('');
    setAgain('');
    setOpen(false);
    setSaved(true);
  };

  const field = (id: string, label: string, value: string, set: (v: string) => void, autoComplete: string) => (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-500">{label}</label>
      <input id={id} type="password" inputMode="numeric" autoComplete={autoComplete} value={value} onChange={e => { set(digits(e.target.value)); setError(null); }} className={INPUT} />
    </div>
  );

  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-medium text-slate-800">Security</p>
      {!open ? (
        <>
          <button type="button" onClick={() => { setOpen(true); setSaved(false); }} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/40 bg-white/25 py-2.5 text-sm font-medium text-slate-600 backdrop-blur-lg hover:bg-white/40">
            <KeyRound className="h-3.5 w-3.5" /> Change PIN
          </button>
          {saved && <p role="status" className="mt-2 text-xs font-medium text-emerald-600">Your PIN was changed.</p>}
        </>
      ) : (
        <form onSubmit={submit} className="space-y-2.5 rounded-2xl border border-white/40 bg-white/25 p-3 backdrop-blur-lg">
          {/* Lets a password manager save the new PIN against the right account. */}
          <input type="text" autoComplete="username" value={displayName(user) ?? ''} readOnly hidden />
          {field('pin-current', 'Current PIN', current, setCurrent, 'current-password')}
          {field('pin-new', 'New PIN', next, setNext, 'new-password')}
          {field('pin-again', 'New PIN again', again, setAgain, 'new-password')}
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => { setOpen(false); setError(null); setCurrent(''); setNext(''); setAgain(''); }} className="flex-1 rounded-xl py-2 text-sm font-medium text-slate-500">Cancel</button>
            <button type="submit" disabled={busy} className="flex flex-1 items-center justify-center rounded-xl bg-slate-900/85 py-2 text-sm font-medium text-white disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save PIN'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
