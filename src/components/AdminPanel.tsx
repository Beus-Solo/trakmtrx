import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Loader2, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';

interface Account {
  id: string;
  kind: 'email' | 'username' | 'anonymous';
  username: string | null;
  email: string | null;
  verified: boolean;
  disabled: boolean;
  isAdmin: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  items: number;
}

type Action = 'disable' | 'enable' | 'set_pin' | 'send_reset' | 'delete';

// The server function checks that the caller really is an administrator; this screen only asks it.
const callAdmin = async (body: Record<string, string>): Promise<{ error?: string; accounts?: Account[] }> => {
  const { data, error } = await supabase.functions.invoke<{ error?: string; accounts?: Account[] }>('admin', { body });
  return error || !data ? { error: 'Could not reach the server, or you are not an administrator.' } : data;
};

const FILTERS = [['all', 'All'], ['email', 'Email'], ['username', 'Username'], ['anonymous', 'Anonymous']] as const;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'never');
const nameOf = (a: Account) => a.username ?? a.email ?? 'Anonymous';
const BUTTON = 'rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-50';
const INPUT = 'min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 outline-none sm:text-sm';

function Badge({ tone, children }: { tone: string; children: string }) {
  return <span className={`rounded-full px-1.5 text-[10px] font-medium ${tone}`}>{children}</span>;
}

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  useLockBodyScroll(true);
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');

  const load = useCallback(async () => {
    setBusy(true);
    const reply = await callAdmin({ action: 'list' });
    setBusy(false);
    if (reply.accounts) setAccounts(reply.accounts);
    setError(reply.error ?? null);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (account: Account, action: Action, done: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const reply = await callAdmin({ action, id: account.id, pin, redirectTo: window.location.origin });
    setBusy(false);
    if (reply.error) return setError(reply.error);
    setPin('');
    setConfirm('');
    setNotice(done);
    if (action === 'delete') setOpenId(null);
    await load();
  };

  const q = query.trim().toLowerCase();
  const shown = (accounts ?? []).filter(a =>
    (filter === 'all' || a.kind === filter) && (!q || `${a.username ?? ''} ${a.email ?? ''}`.toLowerCase().includes(q)));
  const count = (kind: Account['kind']) => (accounts ?? []).filter(a => a.kind === kind).length;

  return (
    <div role="dialog" aria-label="Administrator" className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-zinc-100">
      <div className="mx-auto max-w-md px-4 pb-16" style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}>
        <div className="flex items-center justify-between py-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><ShieldCheck className="h-5 w-5" /> Administrator</h2>
          <div className="flex gap-1">
            <button type="button" onClick={() => void load()} aria-label="Refresh" className="rounded-full p-2 text-slate-500">
              <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
            </button>
            <button type="button" onClick={onClose} aria-label="Close administrator" className="rounded-full p-2 text-slate-500"><X className="h-5 w-5" /></button>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-2">
          {([['Accounts', accounts?.length], ['Email', count('email')], ['Username', count('username')], ['Anonymous', count('anonymous')]] as const).map(([label, value]) => (
            <div key={label} className="glass rounded-2xl px-2 py-2.5 text-center">
              <p className="text-lg font-bold text-slate-900">{accounts ? value : '–'}</p>
              <p className="text-[10px] text-slate-500">{label}</p>
            </div>
          ))}
        </div>

        <label className="glass mt-3 flex items-center gap-2 rounded-full px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search username or email" autoCapitalize="none" autoCorrect="off" className="w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 sm:text-sm" />
        </label>
        <div className="mt-2 flex gap-1.5">
          {FILTERS.map(([value, label]) => (
            <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${filter === value ? 'bg-slate-900 text-white' : 'glass-soft text-slate-600'}`}>
              {label}
            </button>
          ))}
        </div>

        {error && <p role="alert" className="mt-3 rounded-2xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">{error}</p>}
        {notice && <p role="status" className="mt-3 rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">{notice}</p>}
        {!accounts && !error && <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-slate-400" />}

        <ul className="mt-3 space-y-1.5">
          {shown.map(a => {
            const open = openId === a.id;
            const word = a.username ?? a.email ?? 'delete';
            return (
              <li key={a.id} className="glass-item rounded-2xl">
                <button type="button" aria-expanded={open} onClick={() => { setOpenId(open ? null : a.id); setPin(''); setConfirm(''); setError(null); }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left">
                  <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[13px] font-semibold text-slate-700">
                    {nameOf(a).charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-slate-900">{nameOf(a)}</span>
                      {a.isAdmin && <Badge tone="bg-indigo-50 text-indigo-700">Admin</Badge>}
                      {a.disabled && <Badge tone="bg-rose-50 text-rose-600">Disabled</Badge>}
                      {a.kind === 'email' && !a.verified && <Badge tone="bg-amber-50 text-amber-700">Unverified</Badge>}
                    </span>
                    <span className="block truncate text-[11px] text-slate-400">{a.email ?? (a.kind === 'username' ? 'Username only' : 'No sign-in details')}</span>
                  </span>
                  <span className="shrink-0 text-right text-[11px] text-slate-400">{a.items} item{a.items === 1 ? '' : 's'}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>

                {open && (
                  <div className="space-y-3 px-3 pb-3 text-xs text-slate-500">
                    <p>Created {day(a.createdAt)} · last signed in {day(a.lastSignInAt)}</p>
                    {a.isAdmin ? (
                      <p>Administrator accounts cannot be changed here.</p>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" disabled={busy} className={BUTTON} onClick={() => void run(a, a.disabled ? 'enable' : 'disable', a.disabled ? `${nameOf(a)} can sign in again.` : `${nameOf(a)} can no longer sign in.`)}>
                            {a.disabled ? 'Enable sign-in' : 'Disable sign-in'}
                          </button>
                          {a.kind === 'email' && (
                            <button type="button" disabled={busy} className={BUTTON} onClick={() => void run(a, 'send_reset', `Reset link sent to ${a.email}.`)}>Email a PIN reset</button>
                          )}
                        </div>
                        {a.kind === 'username' && (
                          <div className="flex gap-2">
                            <input value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="off" placeholder="New 6-digit PIN" aria-label="New PIN" className={INPUT} />
                            <button type="button" disabled={busy || pin.length < 6} className={BUTTON} onClick={() => void run(a, 'set_pin', `New PIN saved for ${nameOf(a)}.`)}>Set PIN</button>
                          </div>
                        )}
                        <div className="space-y-2 rounded-xl border border-slate-200 p-2.5">
                          <p>Delete this account and its {a.items} item{a.items === 1 ? '' : 's'}. This cannot be undone. Type <span className="font-semibold text-slate-700">{word}</span> to confirm.</p>
                          <div className="flex gap-2">
                            <input value={confirm} onChange={e => setConfirm(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off" aria-label="Confirm delete" className={INPUT} />
                            <button type="button" disabled={busy || confirm.trim().toLowerCase() !== word.toLowerCase()} className="rounded-full bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 disabled:opacity-40" onClick={() => void run(a, 'delete', `${nameOf(a)} was deleted.`)}>Delete</button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {accounts && shown.length === 0 && <p className="mt-6 text-center text-sm text-slate-400">No accounts match.</p>}
      </div>
    </div>
  );
}
