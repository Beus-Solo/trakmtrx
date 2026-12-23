// Icons for the compact tab bar: a check that leaves its circle (Checklist), a banknote (Spending) and a
// stack of layers (By Category).
interface IconProps { className?: string }

export function ChecklistIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M17.4 14.5A6.5 6.5 0 1 1 17.2 8.3" />
      <path d="M9 10.7l2.6 3.4L21.7 5.8" />
    </svg>
  );
}

export function SpendingIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 6.6c2.3-.9 4.6-.5 6.2.1 1.8.6 3.5.9 5.6.2 2.2-.7 4.3-.7 6.2 0v10.4c-2-.7-4-.7-6.2 0-2.1.7-3.9.4-5.6-.2-1.6-.6-3.9-1-6.2-.1z" />
      <path d="M13.3 10.1c-.5-.7-1.5-1-2.2-.7-.9.4-1 1.4-.2 1.9.7.5 1.8.6 2.3 1.3.5.7.1 1.6-.8 1.8-.8.2-1.6-.1-2-.8" />
      <path d="M11.9 9v6" />
    </svg>
  );
}

export function CategoryIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M11.2 3.1c.5-.2 1.1-.2 1.6 0l7.8 3.5c.8.4.8 1.4 0 1.8l-7.8 3.5c-.5.2-1.1.2-1.6 0L3.4 8.4c-.8-.4-.8-1.4 0-1.8z" />
      <path d="M3.7 11.4c.2-.1.5-.1.7 0l6.8 3.1c.5.2 1.1.2 1.6 0l6.8-3.1c.2-.1.5-.1.7 0 .6.3.6 1.1 0 1.4l-7.8 3.6c-.5.2-1.1.2-1.6 0L3.7 12.8c-.6-.3-.6-1.1 0-1.4z" />
      <path d="M3.7 15.6c.2-.1.5-.1.7 0l6.8 3.1c.5.2 1.1.2 1.6 0l6.8-3.1c.2-.1.5-.1.7 0 .6.3.6 1.1 0 1.4l-7.8 3.6c-.5.2-1.1.2-1.6 0L3.7 17c-.6-.3-.6-1.1 0-1.4z" />
    </svg>
  );
}

export function DashboardIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <rect x="3.5" y="3.5" width="7.5" height="9" rx="2.2" />
      <rect x="13" y="3.5" width="7.5" height="5.5" rx="2.2" />
      <rect x="3.5" y="14.5" width="7.5" height="6" rx="2.2" />
      <rect x="13" y="11" width="7.5" height="9.5" rx="2.2" />
    </svg>
  );
}
