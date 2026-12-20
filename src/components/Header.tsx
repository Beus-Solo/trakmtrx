import { useEffect, useRef } from 'react';
import { Wallet, Settings, Eye, EyeOff } from 'lucide-react';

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
      <div data-wave className="mx-auto flex max-w-3xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <Wallet className="h-4.5 w-4.5" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-slate-900">TRAKMTRX</span>
          {canToggleViewMode && (
            <button
              onClick={onToggleViewMode}
              aria-pressed={!viewMode}
              aria-label={viewMode ? 'Switch to Edit mode' : 'Switch to View mode'}
              title={viewMode ? 'View mode: tap to edit' : 'Edit mode: tap to browse in View mode'}
              className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors duration-300 ${
                viewMode ? 'text-slate-400 hover:text-slate-600' : 'text-rose-800 hover:text-rose-900'
              }`}
            >
              {/* Open dark-red eye while you can edit, a closed grey eye while you are only viewing. */}
              <span key={viewMode ? 'view' : 'edit'} className="relative flex">
                {!viewMode && animate && <span aria-hidden className="animate-eye-ring absolute inset-[-2px] rounded-full border border-rose-800/50" />}
                <span className={`flex ${animate ? (viewMode ? 'animate-eye-shut' : 'animate-eye-open') : ''}`}>
                  {viewMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" strokeWidth={2.2} />}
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
