import { useState, FormEvent, ReactNode } from 'react';
import { X, LogOut, Eye, Users, KeyRound, ShieldCheck, ChevronRight, ArrowUp, Check, Lock, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usernameToEmail, emailToUsername, isUsernameEmail, loginToEmail, displayName } from '../lib/username';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { useVisualViewport, ACCESSORY_BAR_INSET } from '../hooks/useVisualViewportHeight';
import { getThemePreference, setThemePreference, type ThemePreference } from '../lib/theme';
import ChangePin from './ChangePin';

interface Viewer {
  id: string;
  viewer_email: string;
  viewer_id: string | null;
}

interface Props {
  onClose: () => void;
  canEdit: boolean;
  viewers: Viewer[];
  inviteViewer: (email: string) => Promise<string | null>;
  revokeViewer: (id: string) => Promise<void>;
  viewMode: boolean;
  onChangeViewMode: (viewMode: boolean) => void;
  onOpenAdmin: () => void;
}

const CARD = 'rounded-2xl border border-slate-500/10 bg-white/25 backdrop-blur-lg';
const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400 sm:text-sm';
const viewerName = (email: string) => (isUsernameEmail(email) ? emailToUsername(email) : email);

// The little pictures of each look. Plain colours on purpose, so they show the same in either mode.
const LIGHT = { page: '#eef0f3', card: '#ffffff', line: '#94a3b8' };
const DARK = { page: '#000000', card: '#1b1b1f', line: '#52525b' };
function Preview({ look }: { look: typeof LIGHT }) {
  return (
    <span className="flex h-full w-full flex-col gap-1 p-1.5" style={{ background: look.page }}>
      <span className="h-4 rounded" style={{ background: look.card }} />
      <span className="h-2 rounded-sm" style={{ background: look.card }} />
      <span className="mt-auto flex items-center gap-1">
        <span className="h-1.5 w-3 rounded-full" style={{ background: '#cdff4d' }} />
        <span className="h-1 flex-1 rounded-full" style={{ background: look.line }} />
      </span>
    </span>
  );
}

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Auto' },
];

function Row({ icon, title, end, open, onClick }: { icon: ReactNode; title: string; end?: ReactNode; open?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-3 text-left active:scale-[0.99]">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">{icon}</span>
      <span className="flex-1 text-sm font-medium text-slate-800">{title}</span>
      {end}
      <ChevronRight className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${open ? 'rotate-90' : ''}`} />
    </button>
  );
}

export default function ShareModal({ onClose, canEdit, viewers, inviteViewer, revokeViewer, viewMode, onChangeViewMode, onOpenAdmin }: Props) {
  const { user, signOut, secureAccount } = useAuth();
  const isAnonymous = (user as any)?.is_anonymous === true;
  const isAdmin = user?.app_metadata?.role === 'admin';
  const name = displayName(user) ?? 'Guest';
  useLockBodyScroll(true);
  const { height: visualViewportHeight, top: visualViewportTop, keyboardOpen } = useVisualViewport();

  const [theme, setTheme] = useState<ThemePreference>(getThemePreference);
  const chooseTheme = (next: ThemePreference) => { setTheme(next); setThemePreference(next); };

  const [open, setOpen] = useState<'share' | 'pin' | null>(null);
  const toggle = (section: 'share' | 'pin') => { setOpen(open === section ? null : section); setPinSaved(false); setRemoving(null); };
  const [pinSaved, setPinSaved] = useState(false);
  // Removing someone takes two taps: the first one arms the button.
  const [removing, setRemoving] = useState<string | null>(null);
  const [confirmingOut, setConfirmingOut] = useState(false);

  const [invite, setInvite] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);

  const [secureUsername, setSecureUsername] = useState('');
  const [securePin, setSecurePin] = useState('');
  const [secureError, setSecureError] = useState<string | null>(null);
  const [secureInfo, setSecureInfo] = useState<string | null>(null);
  const [secureBusy, setSecureBusy] = useState(false);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!invite.trim()) return;
    setInviteError(null);
    setInviteBusy(true);
    const err = await inviteViewer(loginToEmail(invite));
    setInviteBusy(false);
    if (err) setInviteError(err);
    else setInvite('');
  };

  const handleSecure = async (e: FormEvent) => {
    e.preventDefault();
    setSecureError(null);
    setSecureInfo(null);
    if (!secureUsername.trim()) {
      setSecureError('Enter a username');
      return;
    }
    setSecureBusy(true);
    const err = await secureAccount(usernameToEmail(secureUsername), securePin);
    setSecureBusy(false);
    if (err) setSecureError(err);
    else setSecureInfo('Saved. Sign in with this username and PIN next time.');
  };

  return (
    <>
      {/* Frosted glass backdrop: always the full layout viewport, independent of the keyboard-aware
          positioning below, so a transient mismatch between visualViewport height/top while
          the keyboard animates can never leave a gap of undimmed page showing through — any such
          gap shows this translucent blur, never raw page content. */}
      <div className="fixed inset-0 z-30 bg-zinc-100/25 backdrop-blur-md" onClick={onClose} />
      {/* The sheet stays sized to its own content, positioned within the keyboard-aware visual
          viewport, so any empty space above a short sheet shows the glass backdrop above — not a
          solid box stretched to fill the screen. ACCESSORY_BAR_INSET reserves space at the bottom
          so content doesn't sit behind iOS's translucent keyboard accessory bar. */}
      <div
        className="pointer-events-none fixed inset-x-0 z-30 flex items-end justify-center motion-safe:transition-[top,height] motion-safe:duration-200 motion-safe:ease-out sm:items-center"
        style={{ top: visualViewportTop, height: visualViewportHeight ?? '100dvh' }}
      >
        <div
          role="dialog"
          aria-label="Settings"
          className="settings-sheet pointer-events-auto flex max-h-full w-full max-w-md flex-col overflow-hidden glass glass-clear rounded-t-3xl sm:rounded-3xl"
          style={{ paddingBottom: keyboardOpen ? ACCESSORY_BAR_INSET : undefined }}
        >
          <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain p-4" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
            {/* Who is signed in */}
            <div className="flex items-center gap-3 px-1">
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900 text-lg font-bold text-white">
                {name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-slate-900">{name}</p>
                <span className="inline-block rounded-full bg-slate-100 px-2 text-[10px] font-medium text-slate-500">
                  {isAdmin ? 'Administrator' : canEdit ? 'Owner' : 'View only'}
                </span>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-slate-100 p-2 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Look: tap a picture */}
            <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-2">
              {THEMES.map(({ value, label }) => {
                const active = theme === value;
                return (
                  <button key={value} type="button" role="radio" aria-checked={active} onClick={() => chooseTheme(value)} className={`${CARD} p-1.5 transition-transform active:scale-95`}>
                    <span className={`flex h-14 overflow-hidden rounded-xl border-2 ${active ? 'border-slate-900' : 'border-transparent'}`}>
                      {value === 'system' ? (
                        <><span className="flex w-1/2 overflow-hidden"><Preview look={LIGHT} /></span><span className="flex w-1/2 overflow-hidden"><Preview look={DARK} /></span></>
                      ) : (
                        <Preview look={value === 'light' ? LIGHT : DARK} />
                      )}
                    </span>
                    <span className={`mt-1 flex items-center justify-center gap-1 text-xs ${active ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>
                      {active && <Check className="h-3 w-3" strokeWidth={3} />}
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            {isAnonymous && (
              <form onSubmit={handleSecure} className={`${CARD} space-y-2 p-3`}>
                <p className="flex items-center gap-2 text-sm font-medium text-slate-800"><Lock className="h-4 w-4" /> Save your account</p>
                <input type="text" required autoCapitalize="none" autoCorrect="off" placeholder="Username" value={secureUsername} onChange={e => setSecureUsername(e.target.value)} className={INPUT} />
                <input type="password" required minLength={6} inputMode="numeric" placeholder="6-digit PIN" value={securePin} onChange={e => setSecurePin(e.target.value)} className={INPUT} />
                {secureError && <p className="text-xs text-red-600">{secureError}</p>}
                {secureInfo && <p className="text-xs text-emerald-600">{secureInfo}</p>}
                <button type="submit" disabled={secureBusy} className="w-full rounded-xl bg-slate-900 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {secureBusy ? 'Saving…' : 'Save'}
                </button>
              </form>
            )}

            <div className={`${CARD} divide-y divide-slate-500/10`}>
              {canEdit && (
                <button type="button" role="switch" aria-checked={viewMode} onClick={() => onChangeViewMode(!viewMode)} className="flex w-full items-center gap-3 px-3 py-3 text-left">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><Eye className="h-4 w-4" /></span>
                  <span className="flex-1">
                    <span className="block text-sm font-medium text-slate-800">View mode</span>
                    <span className="block text-[11px] text-slate-400">No accidental changes</span>
                  </span>
                  <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ${viewMode ? 'bg-slate-900' : 'bg-slate-300'}`}>
                    {/* Off: a plain white knob in either mode. On: it takes the sheet colour, so it stands out on the accent. */}
                    <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full shadow transition-transform duration-300 ${viewMode ? 'translate-x-5 bg-white' : ''}`} style={viewMode ? undefined : { background: '#fff' }} />
                  </span>
                </button>
              )}

              {canEdit && (
                <div>
                  <Row
                    icon={<Users className="h-4 w-4" />}
                    title="Sharing"
                    open={open === 'share'}
                    onClick={() => toggle('share')}
                    end={viewers.length > 0 ? (
                      <span className="flex -space-x-1.5">
                        {viewers.slice(0, 3).map(v => (
                          <span key={v.id} className="flex h-6 w-6 items-center justify-center rounded-full border border-white bg-slate-100 text-[10px] font-semibold text-slate-700">
                            {viewerName(v.viewer_email).charAt(0).toUpperCase()}
                          </span>
                        ))}
                      </span>
                    ) : undefined}
                  />
                  {open === 'share' && (
                    <div className="space-y-2 px-3 pb-3">
                      <form onSubmit={handleInvite} className="flex gap-2">
                        <input type="text" autoCapitalize="none" autoCorrect="off" aria-label="Invite by email" placeholder="Invite by email" value={invite} onChange={e => { setInvite(e.target.value); setInviteError(null); }} className={INPUT} />
                        <button type="submit" disabled={inviteBusy || !invite.trim()} aria-label="Send invite" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white disabled:opacity-30">
                          {inviteBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
                        </button>
                      </form>
                      {inviteError && <p className="text-xs text-red-600">{inviteError}</p>}
                      {viewers.map(v => (
                        <div key={v.id} className="flex items-center gap-2 py-0.5">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${v.viewer_id ? 'bg-emerald-400' : 'bg-slate-300'}`} title={v.viewer_id ? 'Active' : 'Pending'} />
                          <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                            {viewerName(v.viewer_email)}
                            {!v.viewer_id && <span className="ml-1.5 text-[10px] text-slate-400">pending</span>}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${viewerName(v.viewer_email)}`}
                            onClick={() => (removing === v.id ? (setRemoving(null), void revokeViewer(v.id)) : setRemoving(v.id))}
                            className={`rounded-full px-2 py-1 text-[11px] font-semibold transition-colors ${removing === v.id ? 'bg-rose-50 text-rose-600' : 'text-slate-400'}`}
                          >
                            {removing === v.id ? 'Remove?' : <X className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!isAnonymous && user?.email && (
                <div>
                  <Row
                    icon={<KeyRound className="h-4 w-4" />}
                    title="Change PIN"
                    open={open === 'pin'}
                    onClick={() => toggle('pin')}
                    end={pinSaved ? <span role="status" className="flex items-center gap-1 text-xs font-medium text-emerald-600"><Check className="h-3.5 w-3.5" strokeWidth={3} /> Saved</span> : undefined}
                  />
                  {open === 'pin' && <ChangePin onDone={() => { setOpen(null); setPinSaved(true); }} />}
                </div>
              )}

              {/* Shown from the account's server-set role; the admin function checks it again on every request. */}
              {isAdmin && <Row icon={<ShieldCheck className="h-4 w-4" />} title="Administrator" onClick={onOpenAdmin} />}
            </div>

            <button
              type="button"
              onClick={() => (confirmingOut ? void signOut() : setConfirmingOut(true))}
              className={`flex w-full items-center justify-center gap-1.5 rounded-2xl py-3 text-sm font-semibold transition-colors ${confirmingOut ? 'bg-rose-50 text-rose-600' : `${CARD} text-slate-600`}`}
            >
              <LogOut className="h-4 w-4" /> {confirmingOut ? 'Tap again to sign out' : 'Sign out'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
