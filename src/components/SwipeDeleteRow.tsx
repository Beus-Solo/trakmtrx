import { useRef } from 'react';
import type { CSSProperties, Key, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { Pencil, Trash2 } from 'lucide-react';

const OPEN_WIDTH = 88; // how far a half-swipe parks the row, revealing the Delete button
const EDIT_REVEAL = 96; // furthest a row can be pulled right
const EDIT_TRIGGER = 64; // pulled this far right, letting go starts editing
const MOVE_SLOP = 8; // movement before we decide whether the gesture is horizontal or vertical

interface Props {
  key?: Key;
  children: ReactNode;
  onDelete: () => void;
  /** Swiping right and letting go calls this (and the row springs back). */
  onEdit?: () => void;
  /** Ignore swipes, e.g. while the row is being edited. */
  locked?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * A row you delete by swiping left: a short swipe parks it open with a Delete button underneath,
 * a long swipe deletes straight away, and tapping the row (or swiping back) closes it again.
 * The page's tab-swipe listens on a parent, so the row claims its own pointer-down to keep a row
 * swipe from also flipping tabs. Vertical scrolling and taps on inputs inside are left alone.
 */
export default function SwipeDeleteRow({ children, onDelete, onEdit, locked, disabled, className = '', style }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; base: number; intent: 'h' | 'v' | null; id: number } | null>(null);
  const offset = useRef(0);
  const dragged = useRef(false);

  if (disabled) return <div className={className} style={style}>{children}</div>;

  const apply = (x: number, animate: boolean) => {
    offset.current = x;
    const content = contentRef.current;
    const action = actionRef.current;
    if (!content || !action) return;
    const t = animate ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    content.style.transition = t;
    content.style.transform = x === 0 ? '' : `translateX(${x}px)`;
    action.style.transition = animate ? 'width 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    action.style.width = `${Math.max(-x, 0)}px`;
    action.style.visibility = x >= 0 && !animate ? 'hidden' : 'visible';
    const edit = editRef.current;
    if (edit) {
      edit.style.transition = animate ? 'width 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
      edit.style.width = `${Math.max(x, 0)}px`;
      edit.style.visibility = x <= 0 && !animate ? 'hidden' : 'visible';
    }
  };

  const fullWidth = () => wrapRef.current?.offsetWidth ?? 320;

  const finishDelete = () => {
    apply(-fullWidth(), true);
    window.setTimeout(onDelete, 200);
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    e.stopPropagation();
    dragged.current = false;
    if (locked) return;
    gesture.current = { x: e.clientX, y: e.clientY, base: offset.current, intent: null, id: e.pointerId };
    dragged.current = false;
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.intent === null && (Math.abs(dx) > MOVE_SLOP || Math.abs(dy) > MOVE_SLOP)) {
      g.intent = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'h' : 'v';
      if (g.intent === 'h') e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (g.intent !== 'h') return;
    dragged.current = true;
    apply(Math.max(-fullWidth(), Math.min(onEdit ? EDIT_REVEAL : 0, g.base + dx)), false);
  };

  const onPointerEnd = (e: ReactPointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.intent !== 'h') return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const x = offset.current;
    if (x > EDIT_TRIGGER && onEdit) {
      apply(0, true);
      navigator.vibrate?.(10);
      onEdit();
    } else if (x < -fullWidth() * 0.55) finishDelete();
    else if (x < -OPEN_WIDTH / 2) apply(-OPEN_WIDTH, true);
    else apply(0, true);
  };

  return (
    <div
      ref={wrapRef}
      className={`relative overflow-hidden ${className}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <div ref={editRef} className="absolute inset-y-0 left-0 overflow-hidden bg-slate-700" style={{ width: 0, visibility: 'hidden' }}>
        <div className="absolute inset-y-0 left-0 flex items-center justify-center gap-1.5 text-xs font-semibold text-white" style={{ width: OPEN_WIDTH }}>
          <Pencil className="h-4 w-4" /> Edit
        </div>
      </div>
      <div ref={actionRef} className="keep-light-colors absolute inset-y-0 right-0 overflow-hidden bg-red-500" style={{ width: 0, visibility: 'hidden' }}>
        <button
          type="button"
          onClick={finishDelete}
          aria-label="Delete item"
          className="absolute inset-y-0 right-0 flex items-center justify-center gap-1.5 text-xs font-semibold text-white"
          style={{ width: OPEN_WIDTH }}
        >
          <Trash2 className="h-4 w-4" /> Delete
        </button>
      </div>
      <div
        ref={contentRef}
        onClickCapture={(e) => {
          if (dragged.current) {
            e.preventDefault();
            e.stopPropagation();
            dragged.current = false;
          } else if (offset.current !== 0) {
            e.preventDefault();
            e.stopPropagation();
            apply(0, true);
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}
