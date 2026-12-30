import { useState, FormEvent } from 'react';
import { X, Trash2, UserPlus, LogOut, Pencil, Eye, Sun, Moon, SunMoon, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usernameToEmail, emailToUsername, isUsernameEmail, loginToEmail, displayName } from '../lib/username';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { useVisualViewport, ACCESSORY_BAR_INSET } from '../hooks/useVisualViewportHeight';
import ChangePin from './ChangePin';
import { getThemePreference, setThemePreference, type ThemePreference } from '../lib/theme';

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

export default function ShareModal({ onClose, canEdit, viewers, inviteViewer, revokeViewer, viewMode, onChangeViewMode, onOpenAdmin }: Props) {
  const { user, signOut, secureAccount } = useAuth();
  const isAnonymous = (user as any)?.is_anonymous === true;
  useLockBodyScroll(true);
  const { height: visualViewportHeight, top: visualViewportTop, keyboardOpen } = useVisualViewport();

  const [theme, setTheme] = useState<ThemePreference>(getThemePreference);
  const chooseTheme = (next: ThemePreference) => { setTheme(next); setThemePreference(next); };

  const [inviteUsername, setInviteUsername] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);

  const [secureUsername, setSecureUsername] = useState('');
  const [securePin, setSecurePin] = useState('');
  const [secureError, setSecureError] = useState<string | null>(null);
  const [secureInfo, setSecureInfo] = useState<string | null>(null);
  const [secureBusy, setSecureBusy] = useState(false);

  const handleInvite = async () => {
    setInviteError(null);
    if (!inviteUsername.trim()) {
      setInviteError('Enter their email or username');
      return;
    }
    setInviteBusy(true);
    const err = await inviteViewer(loginToEmail(inviteUsername));
    setInviteBusy(false);
    if (err) {
      setInviteError(err);
    } else {
      setInviteUsername('');
    }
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
    if (err) {
      setSecureError(err);
    } else {
      setSecureInfo('Account secured. Sign in with this username and PIN next time.');
    }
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
          className="pointer-events-auto flex max-h-full w-full max-w-md flex-col overflow-hidden glass glass-clear rounded-t-3xl sm:rounded-3xl"
          style={{ paddingBottom: keyboardOpen ? ACCESSORY_BAR_INSET : undefined }}
        >
         <div className="min-h-0 overflow-y-auto overscroll-contain p-5">
        <div className="mb-4 flex items-center justify-between">
          <h4 className="text-base font-semibold text-slate-900">Account</h4>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1 text-slate-400 hover:bg-white/60 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 truncate text-xs text-slate-500">
          Signed in as {displayName(user) ?? 'anonymous session'}
        </p>

        <div className="mb-5">
          <p className="mb-2 text-sm font-medium text-slate-800">Appearance</p>
          <p className="mb-3 text-xs text-slate-500">Choose a light or dark look, or let it follow your iPhone.</p>
          <div className="flex gap-1 rounded-full border border-white/40 bg-white/25 p-1 text-sm font-medium backdrop-blur-lg">
            {([['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'Auto', SunMoon]] as const).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => chooseTheme(value)}
                aria-pressed={theme === value}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors ${
                  theme === value ? 'bg-slate-900/85 text-white shadow-sm backdrop-blur-md' : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        {canEdit && (
          <div className="mb-5">
            <p className="mb-2 text-sm font-medium text-slate-800">Mode</p>
            <p className="mb-3 text-xs text-slate-500">
              Switch to View mode to browse this device without accidentally adding, editing, or deleting anything.
            </p>
            <div className="flex gap-1 rounded-full border border-white/40 bg-white/25 p-1 text-sm font-medium backdrop-blur-lg">
              <button
                type="button"
                onClick={() => onChangeViewMode(false)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors ${
                  !viewMode ? 'bg-slate-900/85 text-white shadow-sm backdrop-blur-md' : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" /> Edit mode
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode(true)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors ${
                  viewMode ? 'bg-slate-900/85 text-white shadow-sm backdrop-blur-md' : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> View mode
              </button>
            </div>
          </div>
        )}

        {isAnonymous && (
          <div className="mb-5 rounded-2xl border border-amber-200/50 bg-amber-50/40 p-4 backdrop-blur-lg">
            <p className="mb-3 text-sm font-medium text-amber-800">Secure your account</p>
            <p className="mb-3 text-xs text-amber-700">Pick a username and PIN so you can sign in from other devices and this data is never lost.</p>
            <form onSubmit={handleSecure} className="space-y-2">
              <input
                type="text"
                required
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="Username"
                value={secureUsername}
                onChange={(e) => setSecureUsername(e.target.value)}
                className="w-full rounded-xl border border-amber-200/60 bg-white/30 px-3 py-2 text-base text-slate-900 outline-none backdrop-blur-lg focus:border-amber-400 sm:text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                inputMode="numeric"
                placeholder="Choose a PIN (6+ digits)"
                value={securePin}
                onChange={(e) => setSecurePin(e.target.value)}
                className="w-full rounded-xl border border-amber-200/60 bg-white/30 px-3 py-2 text-base text-slate-900 outline-none backdrop-blur-lg focus:border-amber-400 sm:text-sm"
              />
              {secureError && <p className="text-xs text-red-600">{secureError}</p>}
              {secureInfo && <p className="text-xs text-emerald-600">{secureInfo}</p>}
              <button
                type="submit"
                disabled={secureBusy}
                className="w-full rounded-xl bg-amber-600/85 py-2 text-sm font-medium text-white backdrop-blur-md hover:bg-amber-700/85 disabled:opacity-60"
              >
                {secureBusy ? 'Saving…' : 'Secure account'}
              </button>
            </form>
          </div>
        )}

        {canEdit ? (
          <div className="mb-5">
            <p className="mb-2 text-sm font-medium text-slate-800">Share view-only access</p>
            <p className="mb-3 text-xs text-slate-500">Let someone see this budget without being able to edit it.</p>
            <div className="mb-3 flex gap-2">
              <input
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="Their email"
                value={inviteUsername}
                onChange={(e) => setInviteUsername(e.target.value)}
                className="flex-1 rounded-xl border border-white/40 bg-white/25 px-3 py-2 text-base text-slate-900 outline-none backdrop-blur-lg focus:border-slate-400 sm:text-sm"
              />
              <button
                onClick={handleInvite}
                disabled={inviteBusy}
                className="flex items-center gap-1 rounded-xl bg-slate-900/85 px-3 py-2 text-sm font-medium text-white backdrop-blur-md hover:bg-slate-800/85 disabled:opacity-60"
              >
                <UserPlus className="h-3.5 w-3.5" /> Invite
              </button>
            </div>
            {inviteError && <p className="mb-2 text-xs text-red-600">{inviteError}</p>}
            <p className="mb-3 text-xs text-slate-400">
              They sign up on their own device with this exact email. For an older username-only account, enter its username.
            </p>

            {viewers.length > 0 && (
              <div className="space-y-1.5">
                {viewers.map(v => (
                  <div key={v.id} className="flex items-center justify-between rounded-xl border border-white/40 bg-white/25 px-3 py-2 text-sm backdrop-blur-lg">
                    <span className="truncate text-slate-700">{isUsernameEmail(v.viewer_email) ? emailToUsername(v.viewer_email) : v.viewer_email}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[11px] font-medium ${v.viewer_id ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {v.viewer_id ? 'Active' : 'Pending'}
                      </span>
                      <button onClick={() => revokeViewer(v.id)} aria-label="Revoke access" className="text-slate-400 hover:text-red-500">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mb-5 rounded-2xl border border-white/40 bg-white/25 p-4 text-sm text-slate-600 backdrop-blur-lg">
            You have view-only access to this budget.
          </div>
        )}

        {!isAnonymous && user?.email && <ChangePin />}

        {/* Shown from the account's server-set role; the admin function checks it again on every request. */}
        {user?.app_metadata?.role === 'admin' && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900/85 py-2.5 text-sm font-medium text-white backdrop-blur-md"
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Administrator
          </button>
        )}

        <button
          onClick={signOut}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/40 bg-white/25 py-2.5 text-sm font-medium text-slate-600 backdrop-blur-lg hover:bg-white/40"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
         </div>
        </div>
      </div>
    </>
  );
}
