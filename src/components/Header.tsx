import { Wallet, Settings, Eye } from 'lucide-react';

interface Props {
  onOpenSettings: () => void;
  viewMode?: boolean;
  canToggleViewMode?: boolean;
  onToggleViewMode?: () => void;
}

export default function Header({ onOpenSettings, viewMode, canToggleViewMode, onToggleViewMode }: Props) {
  // A dark bar that continues the status bar strip above it (same colour, set in index.html), so the
  // top of the screen reads as one piece.
  return (
    <header className="rounded-b-3xl bg-zinc-900 px-4 pb-4 pt-5 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-3xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-zinc-900">
            <Wallet className="h-4.5 w-4.5" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-white">TRAKMTRX</span>
          {canToggleViewMode && (
            <button
              onClick={onToggleViewMode}
              aria-pressed={viewMode}
              aria-label={viewMode ? 'Turn off View mode' : 'Turn on View mode'}
              title={viewMode ? 'View mode is on — tap to switch back to editing' : 'Tap to browse in View mode'}
              className={`flex h-6 w-6 items-center justify-center rounded-full ${
                viewMode ? 'bg-white/20 text-white' : 'text-white/50 hover:bg-white/10 hover:text-white/80'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={onOpenSettings}
          aria-label="Account settings"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
