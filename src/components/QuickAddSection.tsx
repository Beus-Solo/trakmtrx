import { useCallback, useEffect, useState } from 'react';
import { Copy, Check, KeyRound, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

interface KeyRow { id: string; created_at: string; last_used_at: string | null }

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/quick-add`;

// A random key, shown once. Only its SHA-256 hash is stored, so a lost key can't be read back, only replaced.
const randomKey = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const sha256Hex = async (text: string) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
};

const when = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function QuickAddSection() {
  const { user } = useAuth();
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('quick_add_keys').select('id, created_at, last_used_at').order('created_at', { ascending: false });
    setKeys((data as KeyRow[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const generate = async () => {
    if (!user || busy) return;
    setBusy(true);
    setError(null);
    try {
      const key = randomKey();
      const { error: insertError } = await supabase.from('quick_add_keys').insert({ user_id: user.id, key_hash: await sha256Hex(key), label: 'iPhone Shortcut' });
      if (insertError) throw insertError;
      setFresh(key);
      await load();
    } catch {
      setError('Could not create a key. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    await supabase.from('quick_add_keys').delete().eq('id', id);
    setFresh(null);
    await load();
  };

  const copy = async (label: string, text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* the text is selectable as a fallback */ }
    setCopied(label);
    window.setTimeout(() => setCopied(c => (c === label ? null : c)), 1600);
  };

  const Row = ({ label, value }: { label: string; value: string }) => (
    <div className="mb-2">
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <div className="flex items-center gap-2 rounded-xl border border-white/40 bg-white/30 px-3 py-2">
        <code className="min-w-0 flex-1 select-all break-all text-[11px] text-slate-700">{value}</code>
        <button onClick={() => copy(label, value)} aria-label={`Copy ${label}`} className="shrink-0 text-slate-400 hover:text-slate-700">
          {copied === label ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-medium text-slate-800">Quick add from your iPhone</p>
      <p className="mb-3 text-xs text-slate-500">
        Log a Spending item from the lock screen with an iPhone Shortcut. It uses a personal key that you can turn off at any time.
      </p>

      {fresh && (
        <div className="mb-3 rounded-2xl border border-amber-200/60 bg-amber-50/50 p-3">
          <p className="mb-2 text-xs font-medium text-amber-800">Copy your key now. It is shown only once.</p>
          <Row label="Key" value={fresh} />
          <Row label="Address" value={ENDPOINT} />
        </div>
      )}

      {keys.length === 0 ? (
        <button
          onClick={generate}
          disabled={busy}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900/85 py-2.5 text-sm font-medium text-white hover:bg-slate-800/85 disabled:opacity-60"
        >
          <KeyRound className="h-3.5 w-3.5" /> Create quick-add key
        </button>
      ) : (
        <div className="space-y-1.5">
          {keys.map(k => (
            <div key={k.id} className="flex items-center justify-between rounded-xl border border-white/40 bg-white/25 px-3 py-2 text-sm">
              <span className="text-slate-700">
                Key made {when(k.created_at)}
                <span className="ml-2 text-[11px] text-slate-400">{k.last_used_at ? `last used ${when(k.last_used_at)}` : 'not used yet'}</span>
              </span>
              <button onClick={() => revoke(k.id)} className="flex shrink-0 items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700">
                <Trash2 className="h-3.5 w-3.5" /> Turn off
              </button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

      <details className="mt-3 rounded-xl border border-white/40 bg-white/20 px-3 py-2 text-xs text-slate-600">
        <summary className="cursor-pointer font-medium text-slate-700">How to set up the Shortcut</summary>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4">
          <li>In the Shortcuts app, make a new shortcut named “Add expense”.</li>
          <li>Add <b>Get Contents of URL</b>. URL: your Address followed by <code>?action=categories&amp;format=text</code>. Under Headers add <code>x-quick-key</code> with your key.</li>
          <li>Add <b>Split Text</b> (New Lines), then <b>Choose from List</b> with the prompt “Which category?”.</li>
          <li>Add <b>Ask for Input</b> (Text): “What is the expense about?”. Add another (Number): “What is the amount?”.</li>
          <li>Add <b>Get Contents of URL</b> again. URL: your Address. Method: POST. Header <code>x-quick-key</code> with your key. Request Body: JSON with <code>name</code> (the text), <code>amount</code> (the number) and <code>category</code> (the chosen item).</li>
          <li>Add <b>Show Notification</b>: “Saved”.</li>
          <li>For the lock screen: touch and hold the lock screen, tap Customize, then Controls, and choose your shortcut.</li>
        </ol>
        <p className="mt-2 text-slate-500">To stop it for good, tap “Turn off” above and the key stops working straight away.</p>
      </details>
    </div>
  );
}
