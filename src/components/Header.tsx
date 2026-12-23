import { useEffect, useRef } from 'react';
import { Wallet, Settings, Eye } from 'lucide-react';

interface Props {
  onOpenSettings: () => void;
  viewMode?: boolean;
  canToggleViewMode?: boolean;
  onToggleViewMode?: () => void;
}

export default function Header({ onOpenSettings, viewMode, canToggleViewMode, onToggleViewMode }: Props) {
  // Only animate when the mode actually changes, not when the app first opens.
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; }, []);
  const animate = mounted.current;

  return (
    <header className="px-4 pt-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-3xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <Wallet className="h-4.5 w-4.5" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-slate-900">TRAKMTRX</span>
          {/* The eye only shows while you can edit: dark red, open, and pulsing. Double-tap a tab to switch back. */}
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
        </div>
        <button
          onClick={onOpenSettings}
          aria-label="Account settings"
          className="flex h-9 w-9 items-center justify-center glass-soft rounded-full text-slate-600 hover:text-slate-800"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
