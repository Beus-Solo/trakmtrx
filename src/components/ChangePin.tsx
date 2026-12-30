import { useState, ChangeEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const STEPS = ['Current PIN', 'New PIN', 'New PIN again'];

// One row of six dots that walks through current → new → repeat, moving on by itself when a step is full. The dots are
// only a display: a single real input sits over them, so the keyboard stays up from the first step to the last.
export default function ChangePin({ onDone }: { onDone: () => void }) {
  const { changePin } = useAuth();
  const [step, setStep] = useState(0);
  const [value, setValue] = useState('');
  const [kept, setKept] = useState({ current: '', next: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const backTo = (to: number, message: string) => {
    setStep(to);
    setValue('');
    setError(message);
    navigator.vibrate?.(30);
  };

  const onChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
    setValue(digits);
    setError(null);
    if (digits.length < 6 || busy) return;
    if (step === 0) {
      setKept({ current: digits, next: '' });
    } else if (step === 1) {
      if (digits === kept.current) return backTo(1, 'Pick a different PIN');
      setKept(k => ({ ...k, next: digits }));
    } else {
      if (digits !== kept.next) return backTo(1, "Those didn't match");
      setBusy(true);
      const message = await changePin(kept.current, digits);
      setBusy(false);
      if (message) return backTo(0, message);
      return onDone();
    }
    setStep(step + 1);
    setValue('');
  };

  return (
    <div className="px-4 pb-4 text-center">
      <div className="mb-2 flex justify-center gap-1" aria-hidden>
        {STEPS.map((label, i) => (
          <span key={label} className={`h-1 rounded-full transition-all duration-300 ${i === step ? 'w-6 bg-slate-900' : i < step ? 'w-3 bg-slate-900' : 'w-3 bg-slate-300'}`} />
        ))}
      </div>
      <label htmlFor="pin-step" className="block text-xs font-medium text-slate-500">{STEPS[step]}</label>
      <div className="relative mx-auto mt-2 flex h-11 w-52 items-center justify-center gap-3">
        {busy ? (
          <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
        ) : (
          Array.from({ length: 6 }, (_, i) => (
            <span key={i} aria-hidden className={`h-3.5 w-3.5 rounded-full transition-transform duration-200 ${i < value.length ? 'scale-110 bg-slate-900' : 'bg-slate-300'}`} />
          ))
        )}
        <input
          id="pin-step"
          autoFocus
          type="password"
          inputMode="numeric"
          autoComplete={step === 0 ? 'current-password' : 'new-password'}
          value={value}
          onChange={onChange}
          className="absolute inset-0 h-full w-full text-base opacity-0"
        />
      </div>
      {error && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
