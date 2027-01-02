import { useState, FormEvent, ReactNode } from 'react';
import { X, ChevronRight, ArrowUp, Check, Loader2, Pencil } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usernameToEmail, emailToUsername, isUsernameEmail, loginToEmail, displayName } from '../lib/username';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { useVisualViewport, ACCESSORY_BAR_INSET } from '../hooks/useVisualViewportHeight';
import { getThemePreference, setThemePreference, type ThemePreference } from '../lib/theme';
import ChangePin from './ChangePin';
import Avatar, { AVATARS, type AvatarGroup } from './Avatar';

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

const INPUT = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400 sm:text-sm';
const viewerName = (email: string) => (isUsernameEmail(email) ? emailToUsername(email) : email);

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex w-full items-center gap-3 py-3.5 text-left">
      <span className="flex-1 text-[15px] text-slate-800">{label}</span>
      <span aria-hidden className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-300 ${on ? 'bg-slate-900' : 'bg-slate-300'}`}>
        {/* Off: a plain white knob in either mode. On: it takes the sheet colour, so it stands out on the accent. */}
        <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full transition-transform duration-300 ${on ? 'translate-x-4 bg-white' : ''}`} style={on ? undefined : { background: '#fff' }} />
      </span>
    </button>
  );
}

function Row({ title, end, open, onClick }: { title: string; end?: ReactNode; open?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open} className="flex w-full items-center gap-3 py-3.5 text-left">
      <span className="flex-1 text-[15px] text-slate-800">{title}</span>
      {end}
      <ChevronRight className={`h-4 w-4 shrink-0 text-slate-300 transition-transform duration-300 ${open ? 'rotate-90' : ''}`} />
    </button>
  );
}

export default function ShareModal({ onClose, canEdit, viewers, inviteViewer, revokeViewer, viewMode, onChangeViewMode, onOpenAdmin }: Props) {
  const { user, signOut, secureAccount, avatar, chooseAvatar } = useAuth();
  const isAnonymous = (user as any)?.is_anonymous === true;
  const isAdmin = user?.app_metadata?.role === 'admin';
  const name = displayName(user) ?? 'Guest';
  useLockBodyScroll(true);
  const { height: visualViewportHeight, top: visualViewportTop, keyboardOpen } = useVisualViewport();

  const [theme, setTheme] = useState<ThemePreference>(getThemePreference);
  const chooseTheme = (next: ThemePreference) => { setTheme(next); setThemePreference(next); };

  const [picking, setPicking] = useState(false);
  // Opens on the group of the face already chosen.
  const [faces, setFaces] = useState<AvatarGroup>(() => AVATARS.find(a => a.id === avatar)?.group ?? 'female');
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const pick = async (id: string | null) => {
    setAvatarError(null);
    const message = await chooseAvatar(id);
    if (message) setAvatarError(message);
  };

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
          <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-4" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <button type="button" onClick={() => setPicking(p => !p)} aria-expanded={picking} aria-label="Change profile icon" className="relative rounded-full active:scale-95">
                <Avatar id={avatar} name={name} className="h-16 w-16 text-2xl" />
                <span aria-hidden className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-700 ring-1 ring-slate-500/20">
                  <Pencil className="h-2.5 w-2.5" />
                </span>
              </button>
              <p className="min-w-0 flex-1 truncate text-lg font-semibold text-slate-900">
                {name}
                {!canEdit && <span className="ml-2 text-xs font-normal text-slate-400">View only</span>}
              </p>
              <button type="button" onClick={onClose} aria-label="Close" className="-mr-1.5 p-1.5 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            {picking && (
              <div className="mb-3">
                <div role="tablist" aria-label="Faces" className="mb-3 flex rounded-full bg-slate-100 p-1">
                  {(['female', 'male'] as const).map(group => (
                    <button key={group} type="button" role="tab" aria-selected={faces === group} onClick={() => setFaces(group)}
                      className={`flex-1 rounded-full py-1.5 text-[13px] capitalize ${faces === group ? 'bg-slate-900 font-semibold text-white' : 'text-slate-500'}`}>
                      {group}
                    </button>
                  ))}
                </div>
                <div role="radiogroup" aria-label="Profile icon" className="grid grid-cols-4 gap-3">
                  {[null, ...AVATARS.filter(a => a.group === faces).map(a => a.id)].map(id => {
                    const chosen = (avatar ?? null) === id;
                    return (
                      <button key={id ?? 'initial'} type="button" role="radio" aria-checked={chosen} aria-label={id ? AVATARS.find(a => a.id === id)!.name : 'Initial'}
                        onClick={() => void pick(id)}
                        className={`rounded-full border-2 p-0.5 transition-transform active:scale-90 ${chosen ? 'border-slate-900' : 'border-transparent'}`}>
                        <Avatar id={id} name={name} className="aspect-square w-full text-lg" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {avatarError && <p role="alert" className="mb-2 text-xs text-red-600">{avatarError}</p>}

            {isAnonymous && (
              <form onSubmit={handleSecure} className="space-y-2 py-3">
                <p className="text-[15px] text-slate-800">Save your account</p>
                <input type="text" required autoCapitalize="none" autoCorrect="off" placeholder="Username" value={secureUsername} onChange={e => setSecureUsername(e.target.value)} className={INPUT} />
                <input type="password" required minLength={6} inputMode="numeric" placeholder="6-digit PIN" value={securePin} onChange={e => setSecurePin(e.target.value)} className={INPUT} />
                {secureError && <p className="text-xs text-red-600">{secureError}</p>}
                {secureInfo && <p className="text-xs text-emerald-600">{secureInfo}</p>}
                <button type="submit" disabled={secureBusy} className="w-full rounded-xl bg-slate-900 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {secureBusy ? 'Saving…' : 'Save'}
                </button>
              </form>
            )}

            <div className="divide-y divide-slate-500/10">
              <Toggle label="Dark mode" on={theme === 'dark'} onClick={() => chooseTheme(theme === 'dark' ? 'light' : 'dark')} />
              {canEdit && <Toggle label="View mode" on={viewMode} onClick={() => onChangeViewMode(!viewMode)} />}

              {canEdit && (
                <div>
                  <Row
                    title="Sharing"
                    open={open === 'share'}
                    onClick={() => toggle('share')}
                    end={viewers.length > 0 ? <span className="text-sm text-slate-400">{viewers.length}</span> : undefined}
                  />
                  {open === 'share' && (
                    <div className="space-y-2 pb-3">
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
                    title="Change PIN"
                    open={open === 'pin'}
                    onClick={() => toggle('pin')}
                    end={pinSaved ? <span role="status" className="flex items-center gap-1 text-xs font-medium text-emerald-600"><Check className="h-3.5 w-3.5" strokeWidth={3} /> Saved</span> : undefined}
                  />
                  {open === 'pin' && <ChangePin onDone={() => { setOpen(null); setPinSaved(true); }} />}
                </div>
              )}

              {/* Shown from the account's server-set role; the admin function checks it again on every request. */}
              {isAdmin && <Row title="Administrator" onClick={onOpenAdmin} />}

              <button
                type="button"
                onClick={() => (confirmingOut ? void signOut() : setConfirmingOut(true))}
                className={`block w-full py-3.5 text-left text-[15px] ${confirmingOut ? 'font-semibold text-rose-600' : 'text-rose-500'}`}
              >
                {confirmingOut ? 'Tap again to sign out' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
