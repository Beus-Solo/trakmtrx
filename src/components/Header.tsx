import { useEffect, useRef } from 'react';
import { Eye, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { displayName } from '../lib/username';
import Avatar from './Avatar';

interface Props {
  onOpenSettings: () => void;
  viewMode?: boolean;
  canToggleViewMode?: boolean;
  onToggleViewMode?: () => void;
  /** 'owner' while your budget is shared with someone; 'viewing' while you are looking at someone else's. */
  sharing?: 'owner' | 'viewing' | null;
}

export default function Header({ onOpenSettings, viewMode, canToggleViewMode, onToggleViewMode, sharing }: Props) {
  // Only animate when the mode actually changes, not when the app first opens.
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; }, []);
  const animate = mounted.current;

  // "Good Afternoon / Sam!": the chosen username, or the part of an email before the @, or a friendly stand-in.
  const { user, avatar } = useAuth();
  const raw = (displayName(user) ?? 'there').split('@')[0];
  const name = raw.charAt(0).toUpperCase() + raw.slice(1);
  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 12 ? 'Good Morning' : hour >= 12 && hour < 17 ? 'Good Afternoon' : 'Good Evening';

  return (
    <header className="px-4 pt-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
        <h1 className="min-w-0 text-[22px] leading-[1.2] tracking-tight">
          <span className="block font-medium text-slate-400">{greeting}</span>
          <span className="block truncate font-semibold text-slate-900">{name}!</span>
        </h1>
        <div className="flex shrink-0 items-center gap-3">
          {/* The eye only shows while you can edit: dark red, open, and pulsing. Hold a tab to switch back. */}
          {canToggleViewMode && !viewMode && (
            <button
              onClick={onToggleViewMode}
              aria-label="Switch to View mode"
              title="Edit mode: tap to browse in View mode"
              className="eye-edit flex h-6 w-6 items-center justify-center rounded-full text-rose-800 hover:text-rose-900"
            >
              <span className="relative flex">
                <span aria-hidden className="animate-eye-ring-loop absolute inset-[-2px] rounded-full border border-rose-800/45" />
                <span className={`flex ${animate ? 'animate-eye-open' : ''}`}>
                  <span className="animate-eye-pulse flex">
                    <Eye className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </span>
                </span>
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={sharing === 'owner' ? 'Profile and settings. Sharing is on.' : sharing === 'viewing' ? "Profile and settings. Viewing a shared budget." : 'Profile and settings'}
            className="relative shrink-0 rounded-full shadow-sm transition-transform active:scale-90"
          >
            <Avatar id={avatar} name={name} className="h-16 w-16 text-2xl" />
            {/* Sharing is on: a little "people" badge sits on the corner of the profile icon. */}
            {sharing && (
              <span aria-hidden className="animate-pop absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-zinc-100 bg-emerald-500 text-black">
                <Users className="h-3 w-3" strokeWidth={2.6} />
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
