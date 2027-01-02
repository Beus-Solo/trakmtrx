import { useState, useMemo, useEffect, useLayoutEffect, useRef, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import SwipeDeleteRow from './SwipeDeleteRow';
import DashboardView from './DashboardView';
import { DashboardIcon, ChecklistIcon, SpendingIcon, CategoryIcon } from './TabIcons';
import { Trash2, Plus, Check, Repeat, ChevronLeft, ChevronRight, ChevronDown, X, Wallet2, Download, Calendar, Delete, FileDown, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Transaction } from '../types';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import type { CustomCategory } from '../hooks/useCustomCategories';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { useVisualViewport, ACCESSORY_BAR_INSET } from '../hooks/useVisualViewportHeight';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

type TabKey = 'dashboard' | 'checklist' | 'shopping' | 'category';
const TAB_ORDER: TabKey[] = ['dashboard', 'checklist', 'shopping', 'category'];
// How many shares of the tab bar the open tab takes (the others take one each). Matches .tab-btn[data-open] in the CSS.
const OPEN_GROW = 2.7;

const CATEGORY_COLORS = [
  { dot: 'bg-emerald-400', bar: 'bg-emerald-400', chip: 'bg-emerald-50 text-emerald-700' },
  { dot: 'bg-indigo-400', bar: 'bg-indigo-400', chip: 'bg-indigo-50 text-indigo-700' },
  { dot: 'bg-orange-400', bar: 'bg-orange-400', chip: 'bg-orange-50 text-orange-700' },
  { dot: 'bg-rose-400', bar: 'bg-rose-400', chip: 'bg-rose-50 text-rose-700' },
  { dot: 'bg-sky-400', bar: 'bg-sky-400', chip: 'bg-sky-50 text-sky-700' },
  { dot: 'bg-amber-400', bar: 'bg-amber-400', chip: 'bg-amber-50 text-amber-700' },
  { dot: 'bg-fuchsia-400', bar: 'bg-fuchsia-400', chip: 'bg-fuchsia-50 text-fuchsia-700' },
];

// Hex equivalents of CATEGORY_COLORS, same order, for drawing PDF colors that match the UI dots/bars.
const CATEGORY_HEX: [number, number, number][] = [
  [52, 211, 153],  // emerald-400
  [129, 140, 248], // indigo-400
  [251, 146, 60],  // orange-400
  [251, 113, 133], // rose-400
  [56, 189, 248],  // sky-400
  [251, 191, 36],  // amber-400
  [232, 121, 249], // fuchsia-400
];

const categoryHash = (category: string) => {
  let hash = 0;
  for (let i = 0; i < category.length; i++) hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
  return hash;
};

const colorFor = (category: string) => CATEGORY_COLORS[categoryHash(category) % CATEGORY_COLORS.length];
const hexColorFor = (category: string) => CATEGORY_HEX[categoryHash(category) % CATEGORY_HEX.length];

// The round mark for a category, in the category's colour. It shows the first letter for now; this is the one place
// to swap in a chosen icon per category later.
function CategoryAvatar({ category, fallback = '' }: { category: string; fallback?: string }) {
  return (
    <span aria-hidden title={category} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${colorFor(category).chip}`}>
      {(category || fallback || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}

type NewTransaction = Omit<Transaction, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'checked'>;

interface Props {
  transactions: Transaction[];
  onAdd: (data: NewTransaction) => void;
  onDelete: (id: string) => void;
  onToggleChecked: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Pick<Transaction, 'name' | 'category' | 'amount' | 'recurring'>>) => void;
  canEdit: boolean;
  hiddenCategories: string[];
  onHideCategory: (category: string, kind: 'bill' | 'shopping') => void;
  onUnhideCategory: (category: string, kind: 'bill' | 'shopping') => void;
  customCategories: CustomCategory[];
  onAddCategory: (name: string, kind: 'bill' | 'shopping') => void;
  recurringStops: Map<string, number>;
  onStopRecurring: (itemKey: string, stopAbsolute: number) => void;
  /** Holding a tab flips between Edit and View mode, when this is set. */
  onToggleViewMode?: () => void;
}

const itemKey = (name: string, category: string) => `${name.trim().toLowerCase()}|${category.trim().toLowerCase()}`;

const MONTH_PILL_W = 56;
const MONTH_GAP = 10;
const MONTH_VISIBLE = 5;
const MONTH_STRIP_W = MONTH_VISIBLE * MONTH_PILL_W + (MONTH_VISIBLE - 1) * MONTH_GAP;
const MONTH_STEP = MONTH_PILL_W + MONTH_GAP;
// How many pills are rendered on each side of the active one. Rendering a continuous window of
// "absolute months" (year*12 + month) rather than always the same 12 Jan-Dec pills means dragging
// past December slides straight into next January instead of hitting a hard, stuck-feeling wall.
const MONTH_WINDOW = 4;
// The strip's translateX never depends on which month is active — the active pill always sits at
// a fixed index (MONTH_WINDOW) within the rendered window, so this offset is a constant. That's
// what lets a drag commit (which re-centers the window on the new month) land with zero visual
// jump: the same screen position holds the same pill before and after the state update.
const CAROUSEL_BASE_X = MONTH_STRIP_W / 2 - MONTH_PILL_W / 2 - MONTH_WINDOW * MONTH_STEP;

const toDateStr = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

const inMonthOf = (dateStr: string, ref: Date) => {
  const d = new Date(dateStr + 'T00:00:00');
  return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
};

// The line under a transaction's name: "14:32 · Today". The time is when it was logged, so it is only shown for
// an item logged on the day it is dated; a back-dated item just shows its date.
const loggedLabel = (dateStr: string, createdAt: unknown) => {
  const date = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysAgo = Math.round((today.getTime() - date.getTime()) / 86400000);
  const day = daysAgo === 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const logged = typeof createdAt === 'string' ? new Date(createdAt) : null;
  if (!logged || Number.isNaN(logged.getTime()) || logged.toDateString() !== date.toDateString()) return day;
  return `${logged.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · ${day}`;
};

// A single comparable integer for "which calendar month", used to tell whether a transaction's
// date falls on or after the month a recurring item was stopped in.
const absoluteMonthOf = (dateStr: string) => {
  const d = new Date(dateStr + 'T00:00:00');
  return d.getFullYear() * 12 + d.getMonth();
};

const shortDate = (dateStr: string) => {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const OPERATORS = '+−×÷';
const KEYPAD_KEYS = ['1', '2', '3', '÷', '4', '5', '6', '×', '7', '8', '9', '−', '.', '0', 'back', '+'];

// The amount field doubles as a small calculator, so "12+3.50" has to resolve to a number.
// Multiplication and division bind tighter than addition and subtraction, as on any keypad.
const evaluateAmount = (expr: string): number => {
  const tokens = expr.match(/\d+\.?\d*|[+−×÷]/g);
  if (!tokens) return 0;
  if (OPERATORS.includes(tokens[tokens.length - 1])) tokens.pop();
  if (!tokens.length) return 0;

  const terms: (number | string)[] = [Number(tokens[0]) || 0];
  for (let i = 1; i < tokens.length - 1; i += 2) {
    const value = Number(tokens[i + 1]) || 0;
    const last = terms[terms.length - 1] as number;
    if (tokens[i] === '×') terms[terms.length - 1] = last * value;
    else if (tokens[i] === '÷') terms[terms.length - 1] = value === 0 ? 0 : last / value;
    else terms.push(tokens[i], value);
  }

  let total = terms[0] as number;
  for (let i = 1; i < terms.length - 1; i += 2) {
    const value = terms[i + 1] as number;
    total = terms[i] === '+' ? total + value : total - value;
  }
  return Number.isFinite(total) ? total : 0;
};

// A circular progress ring used to show this month's total against a comparison month's total.
// The fill is capped at 100% visually (an overflowing ring reads as "full", not as broken math);
// the exact percentage — which can exceed 100 — is still shown as text in the middle.
function RingProgress({ pct, over, size = 108, stroke = 10 }: { pct: number; over: boolean; size?: number; stroke?: number }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, pct));
  // Starts empty and fills on the next frame, so the ring sweeps round to its value (and sweeps
  // again to a new one when the comparison changes) instead of just appearing.
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const offset = circumference * (1 - (drawn ? clamped : 0) / 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-slate-100" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        className={`motion-safe:transition-[stroke-dashoffset] motion-safe:duration-700 motion-safe:ease-out ${over ? 'text-rose-400' : 'text-emerald-400'}`}
      />
    </svg>
  );
}

export default function MonthlyChecklist({ transactions, onAdd, onDelete, onToggleChecked, onUpdate, canEdit, hiddenCategories, onHideCategory, onUnhideCategory, customCategories, onAddCategory, recurringStops, onStopRecurring, onToggleViewMode }: Props) {
  const now = new Date();
  const [activeMonth, setActiveMonth] = useState(now.getMonth());
  const [activeYear, setActiveYear] = useState(now.getFullYear());
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [tabDirection, setTabDirection] = useState<'left' | 'right'>('right');
  // The tab whose name is open in the bar (null: all icons). The ref lets the bar's measuring read it without re-subscribing.
  const [openTab, setOpenTab] = useState<TabKey | null>(null);
  const openTabRef = useRef<TabKey | null>(null);
  openTabRef.current = openTab;

  // Animate the content wrapper's height across a tab switch instead of snapping instantly:
  // an abrupt height change (e.g. a long "By Category" list -> a short empty state) can otherwise
  // make mobile Safari's chrome (address bar) jump, which looks like a brief zoom/flick.
  const tabContentRef = useRef<HTMLDivElement>(null);
  const [tabContentHeight, setTabContentHeight] = useState<number | undefined>(undefined);
  const heightResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const changeTab = (next: TabKey) => {
    if (next === activeTab) return;
    if (tabContentRef.current) {
      setTabContentHeight(tabContentRef.current.scrollHeight);
    }
    setTabDirection(TAB_ORDER.indexOf(next) > TAB_ORDER.indexOf(activeTab) ? 'right' : 'left');
    setActiveTab(next);
  };

  useEffect(() => {
    if (tabContentRef.current) {
      setTabContentHeight(tabContentRef.current.scrollHeight);
    }
    if (heightResetTimer.current) clearTimeout(heightResetTimer.current);
    heightResetTimer.current = setTimeout(() => setTabContentHeight(undefined), 440);
    return () => {
      if (heightResetTimer.current) clearTimeout(heightResetTimer.current);
    };
  }, [activeTab]);

  // Sliding pill indicator behind the active tab label, morphing position/width to match it.
  const tabButtonRefs = useRef<Partial<Record<TabKey, HTMLButtonElement>>>({});
  const [tabIndicator, setTabIndicator] = useState({ left: 0, width: 0 });

  // Where a tab sits once the bar has settled: the tabs share the bar equally, and the open one takes
  // OPEN_GROW shares. Worked out from the bar's width rather than read from the buttons, so the lens can
  // glide straight to its final spot while the tabs are still opening or closing.
  const dockTarget = (tab: TabKey, open: TabKey | null) => {
    const bar = tabBarRef.current;
    if (!bar) return null;
    const gap = 4;
    const shares = TAB_ORDER.reduce((sum, k) => sum + (k === open ? OPEN_GROW : 1), 0);
    const unit = (bar.clientWidth - gap * (TAB_ORDER.length - 1)) / shares;
    let left = 0;
    for (const k of TAB_ORDER) {
      const width = unit * (k === open ? OPEN_GROW : 1);
      if (k === tab) return { left, width };
      left += width + gap;
    }
    return null;
  };

  useLayoutEffect(() => {
    const measure = () => {
      const t = dockTarget(activeTab, openTabRef.current);
      if (!t) return;
      if (dockResizing.current && lensRef.current) {
        lensRef.current.style.transform = `translate3d(${t.left}px, 0, 0)`;
        lensRef.current.style.width = `${t.width}px`;
        return;
      }
      setTabIndicator(prev => (Math.abs(prev.left - t.left) < 0.5 && Math.abs(prev.width - t.width) < 0.5 ? prev : t));
    };
    measure();
    window.addEventListener('resize', measure);
    // The bar itself narrows and widens when it shrinks on scroll, so follow its size.
    const bar = tabBarRef.current;
    const observer = bar && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (bar) observer?.observe(bar);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, openTab]);

  const [showAddModal, setShowAddModal] = useState(false);
  // The Add sheet slides away before it unmounts, so closing it is a short animation rather than a cut.
  const [sheetClosing, setSheetClosing] = useState(false);
  // The item just ticked (or unticked): its checkbox pops once, rather than every checked row
  // popping whenever the list is drawn.
  const [popId, setPopId] = useState<string | null>(null);
  const toggleItem = (id: string) => {
    setPopId(id);
    window.setTimeout(() => setPopId(current => (current === id ? null : current)), 500);
    onToggleChecked(id);
  };
  const closeAddSheet = (afterClose?: () => void) => {
    if (sheetClosing) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShowAddModal(false);
      afterClose?.();
      return;
    }
    setSheetClosing(true);
    window.setTimeout(() => {
      setShowAddModal(false);
      setSheetClosing(false);
      afterClose?.();
    }, 240);
  };
  const [shopDate, setShopDate] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [sheetMode, setSheetMode] = useState<'category' | 'keypad'>('category');
  const [addKind, setAddKind] = useState<'bill' | 'shopping'>('bill');

  const [showCategoryInput, setShowCategoryInput] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [editingCategories, setEditingCategories] = useState(false);
  // While typing the description, collapse the category grid / keypad and the Bill/Spending +
  // Add-to-list controls out of the way — they'd otherwise sit hidden behind the keyboard anyway.
  // Leaving just the header, amount and description visible above the keyboard, with the
  // date/repeat chip pinned right below them, matches how a native iOS entry sheet behaves.
  const [descriptionFocused, setDescriptionFocused] = useState(false);
  const descriptionRef = useRef<HTMLInputElement>(null);

  const monthStripRef = useRef<HTMLDivElement>(null);
  const monthWrapperRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef({ x: 0, y: 0 });
  const dragX = useRef(0);
  const dragMoved = useRef(false);
  // null until a move confirms which way the gesture is going. Capturing the pointer and treating
  // every touch as a horizontal drag from pointerdown is what made this feel "stuck": an attempted
  // vertical scroll through the strip got hijacked into a drag instead of just scrolling the page,
  // and the sudden preventDefault fought the browser mid-gesture. Waiting for a few pixels of
  // movement to pick a direction — exactly like the tab swipe detector below — lets a vertical
  // touch pass straight through to the page.
  const dragIntent = useRef<'horizontal' | 'vertical' | null>(null);
  // Whether a pointer is actually down on the strip right now. Touch only ever generates move
  // events while a finger is in contact, so this guard is a no-op there — but a mouse/trackpad
  // generates hover moves with no button pressed, which (without this check) got misread as a
  // drag using a stale start position left over from the previous gesture.
  const pointerActive = useRef(false);

  const setStripTransform = (x: number) => {
    if (monthStripRef.current) monthStripRef.current.style.transform = `translateX(${CAROUSEL_BASE_X + x}px)`;
  };

  const setStripAnimated = (animated: boolean) => {
    if (monthStripRef.current) monthStripRef.current.style.transitionDuration = animated ? '300ms' : '0ms';
  };

  const handleCarouselPointerDown = (e: ReactPointerEvent) => {
    pointerActive.current = true;
    dragStart.current = { x: e.clientX, y: e.clientY };
    dragIntent.current = null;
    dragMoved.current = false;
    dragX.current = 0;
  };

  const handleCarouselPointerMove = (e: ReactPointerEvent) => {
    if (!pointerActive.current) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;

    if (dragIntent.current === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      dragIntent.current = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
      if (dragIntent.current === 'horizontal') {
        dragMoved.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setStripAnimated(false);
        if (monthWrapperRef.current) monthWrapperRef.current.style.cursor = 'grabbing';
      }
    }

    if (dragIntent.current !== 'horizontal') return;
    // Stops the browser's own horizontal pan from fighting the transform we're setting by hand —
    // only once we're sure this is our gesture, never on the first few pixels.
    e.preventDefault();
    dragX.current = dx;
    // Written straight to the DOM instead of through setState: a drag can fire pointermove dozens
    // of times a second, and routing that through React re-rendered this whole (large) component
    // on every frame, which is what made the motion stutter on slower phones.
    setStripTransform(dx);
  };

  const endCarouselDrag = (e: ReactPointerEvent) => {
    pointerActive.current = false;
    if (dragIntent.current !== 'horizontal') {
      dragIntent.current = null;
      return;
    }
    dragIntent.current = null;
    if (monthWrapperRef.current) monthWrapperRef.current.style.cursor = 'grab';
    setStripAnimated(true);
    setStripTransform(0);

    // Move by however many pill-widths were actually dragged, not always a single month — and
    // roll continuously across a year boundary instead of clamping dead at Jan/Dec, which used to
    // be the other half of the "stuck" feeling (a swipe past December simply went nowhere).
    const monthDelta = Math.round(-dragX.current / MONTH_STEP);
    dragX.current = 0;
    if (monthDelta !== 0) {
      const total = activeYear * 12 + activeMonth + monthDelta;
      setActiveYear(Math.floor(total / 12));
      setActiveMonth(((total % 12) + 12) % 12);
    }
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // Swipe left/right anywhere in the tabs section to switch between Checklist / Shopping / By Category,
  // without capturing the pointer so taps, checkboxes, inputs and vertical scrolling underneath still work normally.
  const tabTouchStart = useRef<{ x: number; y: number } | null>(null);
  const tabSwipeIntent = useRef<'horizontal' | 'vertical' | null>(null);

  const handleTabPointerDown = (e: ReactPointerEvent) => {
    tabTouchStart.current = { x: e.clientX, y: e.clientY };
    tabSwipeIntent.current = null;
  };

  const handleTabPointerMove = (e: ReactPointerEvent) => {
    if (!tabTouchStart.current) return;
    const dx = e.clientX - tabTouchStart.current.x;
    const dy = e.clientY - tabTouchStart.current.y;
    if (tabSwipeIntent.current === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      tabSwipeIntent.current = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
    }
  };

  const handleTabPointerEnd = (e: ReactPointerEvent) => {
    if (!tabTouchStart.current || tabSwipeIntent.current !== 'horizontal') {
      tabTouchStart.current = null;
      tabSwipeIntent.current = null;
      return;
    }
    const dx = e.clientX - tabTouchStart.current.x;
    const idx = TAB_ORDER.indexOf(activeTab);
    if (dx < -60 && idx < TAB_ORDER.length - 1) {
      changeTab(TAB_ORDER[idx + 1]);
    } else if (dx > 60 && idx > 0) {
      changeTab(TAB_ORDER[idx - 1]);
    }
    tabTouchStart.current = null;
    tabSwipeIntent.current = null;
  };

  // Checklist and Spending each offer only the categories used by their own items, and removing a
  // category in one never removes it from the other — so everything here follows the kind of item
  // the sheet is adding.
  // Every category name for the kind being added, whether or not it is currently hidden: those
  // used by existing items, plus the ones created by hand (which exist before any item uses them).
  const kindCategoryNames = useMemo(() => {
    const names = new Set<string>();
    transactions
      .filter(t => (t.kind === 'shopping' ? 'shopping' : 'bill') === addKind)
      .forEach(t => { if (t.category) names.add(t.category); });
    customCategories.filter(c => c.kind === addKind).forEach(c => names.add(c.name));
    return Array.from(names);
  }, [transactions, customCategories, addKind]);

  const isCategoryHidden = (name: string) =>
    hiddenCategories.includes(name) || hiddenCategories.includes(`${addKind}::${name}`);

  const knownCategories = useMemo(
    () => kindCategoryNames.filter(c => !hiddenCategories.includes(c) && !hiddenCategories.includes(`${addKind}::${c}`)),
    [kindCategoryNames, hiddenCategories, addKind]
  );

  // The most-used categories of this kind, offered as one-tap chips next to the description.
  const quickCategories = useMemo(() => {
    const counts = new Map<string, number>();
    transactions.forEach(t => {
      if ((t.kind === 'shopping' ? 'shopping' : 'bill') !== addKind) return;
      if (t.category) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
    });
    return [...knownCategories]
      .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
      .slice(0, 4);
  }, [transactions, knownCategories, addKind]);

  const monthTransactions = useMemo(() => {
    return transactions
      .filter(t => {
        const d = new Date(t.date + 'T00:00:00');
        return d.getMonth() === activeMonth && d.getFullYear() === activeYear;
      })
      .sort((a, b) => Number(a.checked) - Number(b.checked));
  }, [transactions, activeMonth, activeYear]);

  const billTransactions = useMemo(() => monthTransactions.filter(t => t.kind !== 'shopping'), [monthTransactions]);
  const shoppingTransactions = useMemo(() => monthTransactions.filter(t => t.kind === 'shopping'), [monthTransactions]);

  const uncheckedItems = useMemo(() => billTransactions.filter(t => !t.checked), [billTransactions]);
  const checkedItems = useMemo(() => billTransactions.filter(t => t.checked), [billTransactions]);

  const billsPaidTotal = billTransactions
    .filter(t => t.checked)
    .reduce((sum, t) => sum + t.amount, 0);

  const shoppingTotal = shoppingTransactions.reduce((sum, t) => sum + t.amount, 0);

  const unpaidTotal = billTransactions
    .filter(t => !t.checked)
    .reduce((sum, t) => sum + t.amount, 0);

  const unpaidCount = billTransactions.filter(t => !t.checked).length;
  const billsTotal = billsPaidTotal + unpaidTotal;
  const paidBillCount = billTransactions.length - unpaidCount;

  // Spending card: what was spent last month (for the comparison line), the biggest single item,
  // and a per-day average — over the days that have actually passed, so a month in progress isn't
  // diluted by days that haven't happened yet (and a future month has no average at all).
  const prevMonthDate = new Date(activeYear, activeMonth - 1, 1);
  const lastMonthShopping = useMemo(
    () => transactions.filter(t => t.kind === 'shopping' && inMonthOf(t.date, prevMonthDate)).reduce((sum, t) => sum + t.amount, 0),
    [transactions, activeYear, activeMonth] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const lastMonthBills = useMemo(
    () => transactions.filter(t => t.kind !== 'shopping' && inMonthOf(t.date, prevMonthDate)).reduce((sum, t) => sum + t.amount, 0),
    [transactions, activeYear, activeMonth] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const biggestUnpaid = uncheckedItems.reduce<Transaction | null>((best, t) => (!best || t.amount > best.amount ? t : best), null);
  const topSpendCategory = useMemo(() => {
    const sums = new Map<string, number>();
    shoppingTransactions.forEach(t => {
      const cat = t.category.trim() || 'Uncategorized';
      sums.set(cat, (sums.get(cat) ?? 0) + t.amount);
    });
    return Array.from(sums.entries()).sort((x, y) => y[1] - x[1])[0] ?? null;
  }, [shoppingTransactions]);
  const busiestSpendDay = useMemo(() => {
    const sums = new Map<string, number>();
    shoppingTransactions.forEach(t => sums.set(t.date, (sums.get(t.date) ?? 0) + t.amount));
    return Array.from(sums.entries()).sort((x, y) => y[1] - x[1])[0] ?? null;
  }, [shoppingTransactions]);
  // Only meaningful for the month in progress: the last 7 days up to and including today, which
  // can reach back into the previous month.
  const isCurrentMonth = activeYear === now.getFullYear() && activeMonth === now.getMonth();
  const last7DaysSpend = (() => {
    if (!isCurrentMonth) return null;
    const dateKey = (d: Date) => toDateStr(d.getFullYear(), d.getMonth(), d.getDate());
    const from = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
    const to = dateKey(now);
    return transactions
      .filter(t => t.kind === 'shopping' && t.date >= from && t.date <= to)
      .reduce((sum, t) => sum + t.amount, 0);
  })();
  const summaryValue = useAnimatedNumber(activeTab === 'shopping' ? shoppingTotal : unpaidTotal);
  const largestSpend = shoppingTransactions.reduce((max, t) => Math.max(max, t.amount), 0);
  const nowAbsolute = now.getFullYear() * 12 + now.getMonth();
  const activeAbsoluteMonth = activeYear * 12 + activeMonth;
  const daysSoFar =
    activeAbsoluteMonth === nowAbsolute ? now.getDate()
    : activeAbsoluteMonth < nowAbsolute ? daysInMonth(activeYear, activeMonth)
    : 0;
  const dailyAverage = daysSoFar > 0 ? shoppingTotal / daysSoFar : null;

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    monthTransactions.filter(t => t.checked).forEach(t => {
      const cat = t.category.trim() || 'Uncategorized';
      map.set(cat, (map.get(cat) ?? 0) + t.amount);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [monthTransactions]);

  const itemsByCategory = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    monthTransactions.filter(t => t.checked).forEach(t => {
      const cat = t.category.trim() || 'Uncategorized';
      map.set(cat, [...(map.get(cat) ?? []), t]);
    });
    return map;
  }, [monthTransactions]);

  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  // Every transaction's amount, bucketed by item identity (name + category) and by calendar
  // month, across the item's whole history — not just the active month. Lets a single checklist
  // row answer "how much was this last month" / "...this month last year" without re-scanning
  // transactions per row.
  const itemMonthTotals = useMemo(() => {
    const map = new Map<string, Map<string, number>>();
    transactions.forEach(t => {
      const key = itemKey(t.name, t.category);
      const d = new Date(t.date + 'T00:00:00');
      const monthKey = `${d.getFullYear()}-${d.getMonth()}`;
      const byMonth = map.get(key) ?? new Map<string, number>();
      byMonth.set(monthKey, (byMonth.get(monthKey) ?? 0) + t.amount);
      map.set(key, byMonth);
    });
    return map;
  }, [transactions]);

  // vs last calendar month and vs the same month a year ago, for one item. Returns null for
  // either side with no prior data, so a genuinely new item shows no trend rather than a
  // misleading "0%".
  const itemTrend = (t: Transaction) => {
    const key = itemKey(t.name, t.category);
    const history = itemMonthTotals.get(key);
    const lastMonthDate = new Date(activeYear, activeMonth - 1, 1);
    const lastMonth = history?.get(`${lastMonthDate.getFullYear()}-${lastMonthDate.getMonth()}`) ?? 0;
    const lastYear = history?.get(`${activeYear - 1}-${activeMonth}`) ?? 0;
    return {
      lastMonth: lastMonth > 0 ? { amount: lastMonth, changePct: ((t.amount - lastMonth) / lastMonth) * 100 } : null,
      lastYear: lastYear > 0 ? { amount: lastYear, changePct: ((t.amount - lastYear) / lastYear) * 100 } : null
    };
  };

  const [expandedTrendId, setExpandedTrendId] = useState<string | null>(null);

  // Whether to reserve a trend-badge column on the right of each row at all. Reserving it only
  // when at least one row in the list actually has a badge keeps a brand-new budget (nothing has
  // prior-month data yet) free of a pointless empty gap on every row; once any row does show a
  // badge, reserving the same width on every row keeps the amount column's right edge aligned
  // instead of jumping left and right depending on which rows happen to have one.
  const hasAnyUncheckedTrend = useMemo(
    () => uncheckedItems.some(t => { const tr = itemTrend(t); return tr.lastMonth || tr.lastYear; }),
    [uncheckedItems, itemMonthTotals, activeYear, activeMonth]
  );
  const hasAnyCheckedTrend = useMemo(
    () => checkedItems.some(t => { const tr = itemTrend(t); return tr.lastMonth || tr.lastYear; }),
    [checkedItems, itemMonthTotals, activeYear, activeMonth]
  );

  // How many months back from the active month to compare against — "Last month" by default.
  // Kept as an offset (rather than a fixed year/month) so it stays meaningful as the user
  // navigates the month carousel: "vs last month" always means last month, wherever they are.
  const [compareOffset, setCompareOffset] = useState(1);
  const compareDate = new Date(activeYear, activeMonth - compareOffset, 1);
  const compareYear = compareDate.getFullYear();
  const compareMonth = compareDate.getMonth();

  // By Category shows one kind at a time — Checklist (bills) or Spending — each with its own
  // totals, comparison and breakdown. Bills count whether or not they are ticked off, so a month's
  // planned bills are visible before anything is paid; spending is always counted as logged.
  const [categoryView, setCategoryView] = useState<'bill' | 'shopping'>('bill');
  const kindOf = (t: Transaction) => (t.kind === 'shopping' ? 'shopping' : 'bill');

  const { totals: viewTotals, items: viewItems, total: viewTotal } = useMemo(() => {
    const sums = new Map<string, number>();
    const items = new Map<string, Transaction[]>();
    let total = 0;
    monthTransactions.filter(t => kindOf(t) === categoryView).forEach(t => {
      const cat = t.category.trim() || 'Uncategorized';
      sums.set(cat, (sums.get(cat) ?? 0) + t.amount);
      items.set(cat, [...(items.get(cat) ?? []), t]);
      total += t.amount;
    });
    return { totals: Array.from(sums.entries()).sort((x, y) => y[1] - x[1]), items, total };
  }, [monthTransactions, categoryView]);

  const { map: compareCategoryTotals, total: compareTotal } = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    transactions.forEach(t => {
      if (kindOf(t) !== categoryView) return;
      const d = new Date(t.date + 'T00:00:00');
      if (d.getMonth() !== compareMonth || d.getFullYear() !== compareYear) return;
      const cat = t.category.trim() || 'Uncategorized';
      map.set(cat, (map.get(cat) ?? 0) + t.amount);
      total += t.amount;
    });
    return { map, total };
  }, [transactions, compareYear, compareMonth, categoryView]);

  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedExportCategories, setSelectedExportCategories] = useState<string[]>([]);

  useLockBodyScroll(showAddModal || showExportModal);
  const { height: visualViewportHeight, top: visualViewportTop, keyboardOpen } = useVisualViewport();

  const openExportModal = () => {
    setSelectedExportCategories(categoryTotals.map(([cat]) => cat));
    setShowExportModal(true);
  };

  const toggleExportCategory = (cat: string) => {
    setSelectedExportCategories(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]);
  };

  const allCategoriesSelected = selectedExportCategories.length === categoryTotals.length;
  const toggleSelectAllExport = () => {
    setSelectedExportCategories(allCategoriesSelected ? [] : categoryTotals.map(([cat]) => cat));
  };

  const selectedExportTotal = categoryTotals
    .filter(([cat]) => selectedExportCategories.includes(cat))
    .reduce((sum, [, amt]) => sum + amt, 0);

  const handleExportPdf = async () => {
    const selected = categoryTotals.filter(([cat]) => selectedExportCategories.includes(cat));
    if (selected.length === 0) return;

    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const marginX = 40;
    let y = 0;

    const ensureSpace = (needed: number) => {
      if (y + needed > pageH - 50) {
        doc.addPage();
        y = 50;
      }
    };

    // Header band
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 86, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('TRAKMTRX', marginX, 38);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(226, 232, 240);
    doc.text('Spending Report', marginX, 58);
    doc.setFontSize(11);
    doc.text(`${MONTHS[activeMonth]} ${activeYear}`, pageW - marginX, 38, { align: 'right' });
    doc.setFontSize(9);
    doc.text(
      `Generated ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
      pageW - marginX,
      58,
      { align: 'right' }
    );
    y = 86 + 36;

    // Total block
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(selected.length < categoryTotals.length ? 'TOTAL (SELECTED CATEGORIES)' : 'TOTAL', marginX, y);
    y += 28;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.text(fmt(selectedExportTotal), marginX, y);
    y += 24;
    doc.setDrawColor(241, 224, 208);
    doc.line(marginX, y, pageW - marginX, y);
    y += 30;

    selected.forEach(([cat, amt]) => {
      const [r, g, b] = hexColorFor(cat);
      const items = itemsByCategory.get(cat) ?? [];
      ensureSpace(26 + items.length * 15 + 20);

      doc.setFillColor(r, g, b);
      doc.circle(marginX + 4, y - 4, 4, 'F');
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(cat, marginX + 16, y);
      doc.text(fmt(amt), pageW - marginX, y, { align: 'right' });
      y += 10;

      const barW = pageW - marginX * 2;
      const pct = selectedExportTotal > 0 ? amt / selectedExportTotal : 0;
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(marginX, y, barW, 6, 3, 3, 'F');
      doc.setFillColor(r, g, b);
      doc.roundedRect(marginX, y, Math.max(barW * pct, 4), 6, 3, 3, 'F');
      y += 22;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      items.forEach(t => {
        ensureSpace(15);
        doc.text(t.name, marginX + 16, y);
        doc.text(fmt(t.amount), pageW - marginX, y, { align: 'right' });
        y += 15;
      });

      y += 20;
    });

    const suffix = selected.length < categoryTotals.length ? '-selected' : '';
    doc.save(`TRAKMTRX-${MONTHS[activeMonth]}-${activeYear}${suffix}.pdf`);
    setShowExportModal(false);
  };

  const fmt = (n: number) => `Rf ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Auto-copy recurring items into the active month if they aren't there yet.
  const seededMonths = useRef(new Set<string>());
  useEffect(() => {
    if (!canEdit) return;
    const monthKey = `${activeYear}-${activeMonth}`;
    if (seededMonths.current.has(monthKey)) return;

    const byKey = new Map<string, Transaction[]>();
    transactions.filter(t => t.recurring).forEach(t => {
      const key = itemKey(t.name, t.category);
      byKey.set(key, [...(byKey.get(key) ?? []), t]);
    });

    const recurringTemplates = new Map<string, { tx: Transaction; earliestDate: string }>();
    byKey.forEach((txs, key) => {
      const latest = txs.reduce((a, b) => (b.date > a.date ? b : a));
      const earliestDate = txs.reduce((min, t) => (t.date < min ? t.date : min), txs[0].date);
      recurringTemplates.set(key, { tx: latest, earliestDate });
    });

    const presentKeys = new Set(monthTransactions.map(t => itemKey(t.name, t.category)));
    const activeMonthStart = toDateStr(activeYear, activeMonth, 1);
    const activeAbsolute = activeYear * 12 + activeMonth;

    recurringTemplates.forEach(({ tx, earliestDate }, key) => {
      if (presentKeys.has(key)) return;
      if (activeMonthStart < earliestDate) return;
      const stop = recurringStops.get(key);
      if (stop !== undefined && activeAbsolute >= stop) return;
      onAdd({
        amount: tx.amount,
        date: activeMonthStart,
        category: tx.category,
        name: tx.name,
        type: 'expense',
        kind: 'bill',
        recurring: true,
        note: ''
      });
    });

    seededMonths.current.add(monthKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMonth, activeYear, transactions]);

  // Deleting a recurring item means "stop this series from this month on", not just "remove this
  // one row" — otherwise copies already auto-seeded into later months (from having browsed ahead
  // before deleting) kept existing, and the item looked like it "came back" in the future even
  // though it had just been deleted. Past months are left untouched; only this month and anything
  // already created after it are cleared, and the stop point itself prevents any later month from
  // recreating it again.
  const handleDeleteBillItem = (t: Transaction) => {
    if (t.recurring) {
      const key = itemKey(t.name, t.category);
      const stopAbsolute = activeYear * 12 + activeMonth;
      onStopRecurring(key, stopAbsolute);
      transactions
        .filter(other =>
          other.id !== t.id &&
          other.recurring &&
          itemKey(other.name, other.category) === key &&
          absoluteMonthOf(other.date) >= stopAbsolute
        )
        .forEach(other => onDelete(other.id));
    }
    onDelete(t.id);
  };

  // Creating a category saves it straight away (it no longer needs an expense logged with it to
  // exist), selects it, and brings it back if it had been removed. A name that already exists, in
  // any capitalisation, reuses that spelling rather than making a near-duplicate.
  const commitNewCategory = () => {
    const value = newCategory.trim();
    if (!value) return;
    const existing = kindCategoryNames.find(n => n.toLowerCase() === value.toLowerCase());
    const name = existing ?? value;
    if (isCategoryHidden(name)) onUnhideCategory(name, addKind);
    if (!existing) onAddCategory(name, addKind);
    setCategory(name);
    setNewCategory('');
    setShowCategoryInput(false);
  };

  const pressKey = (key: string) => {
    setAmount(prev => {
      if (key === 'back') return prev.slice(0, -1);
      if (OPERATORS.includes(key)) {
        if (!prev) return prev;
        return OPERATORS.includes(prev.slice(-1)) ? prev.slice(0, -1) + key : prev + key;
      }
      if (key === '.') {
        const lastNumber = prev.split(/[+−×÷]/).pop() ?? '';
        if (lastNumber.includes('.')) return prev;
        return lastNumber === '' ? prev + '0.' : prev + '.';
      }
      return prev + key;
    });
  };

  const handleAdd = () => {
    if (!name.trim()) return;
    const isShopping = addKind === 'shopping';
    const day = Math.min(now.getDate(), 28);
    const date = isShopping ? (shopDate || toDateStr(activeYear, activeMonth, day)) : toDateStr(activeYear, activeMonth, day);
    onAdd({
      amount: evaluateAmount(amount),
      date,
      category: category.trim() || 'Uncategorized',
      name: name.trim(),
      type: 'expense',
      kind: addKind,
      recurring: isShopping ? false : recurring,
      note: ''
    });
    closeAddSheet(() => {
      setName('');
      setCategory('');
      setAmount('');
      setRecurring(false);
      setShopDate('');
      setSheetMode('category');
      setShowCategoryInput(false);
      setNewCategory('');
      setEditingCategories(false);
      setDescriptionFocused(false);
    });
  };

  const goToPrevYear = () => setActiveYear(y => y - 1);
  const goToNextYear = () => setActiveYear(y => y + 1);

  // The category grid (with Edit / New). Shared by both versions of the Add sheet; `onPicked`
  // lets the Spending sheet drop back to its keypad once an existing category is chosen. Creating
  // a new one deliberately stays on the grid, so the new category is seen appearing in it.
  const renderCategoryPicker = (opts: { wrapperClass?: string; solid?: boolean; onPicked?: () => void } = {}) => {
    const { wrapperClass = 'mt-4 px-5', solid = false, onPicked } = opts;
    return (
      <div className={wrapperClass}>
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">Select category</p>
          {knownCategories.length > 0 && (
            <button
              type="button"
              onClick={() => setEditingCategories(v => !v)}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              {editingCategories ? 'Done' : 'Edit'}
            </button>
          )}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-x-2 gap-y-3">
          {knownCategories.map(c => (
            <div key={c} className="relative">
              <button
                type="button"
                onClick={() => {
                  setCategory(category === c ? '' : c);
                  if (category !== c) onPicked?.();
                }}
                className="flex w-full flex-col items-center gap-1.5"
              >
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-semibold ${colorFor(c).chip} ${
                    category === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                  }`}
                >
                  {c.charAt(0).toUpperCase()}
                </span>
                <span className="w-full truncate text-center text-[11px] text-slate-500">{c}</span>
              </button>
              {editingCategories && (
                <button
                  type="button"
                  onClick={() => {
                    onHideCategory(c, addKind);
                    if (category === c) setCategory('');
                  }}
                  aria-label={`Remove ${c}`}
                  className="absolute -top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white shadow-sm"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => setShowCategoryInput(v => !v)}
            className="flex w-full flex-col items-center gap-1.5"
          >
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-full border border-dashed text-slate-400 backdrop-blur-md ${
                showCategoryInput ? 'border-slate-400 bg-white/30' : 'border-slate-300'
              }`}
            >
              <Plus className="h-5 w-5" />
            </span>
            <span className="w-full truncate text-center text-[11px] text-slate-500">New</span>
          </button>
        </div>
        {showCategoryInput && (
          <div className="mt-3 flex gap-2">
            <input
              autoFocus
              placeholder="Name your category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitNewCategory();
                }
              }}
              className={`min-w-0 flex-1 rounded-xl border px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 sm:text-sm ${
                solid ? 'border-slate-200 bg-slate-50' : 'border-white/40 bg-white/25 backdrop-blur-lg'
              }`}
            />
            <button
              type="button"
              onClick={commitNewCategory}
              disabled={!newCategory.trim()}
              className="shrink-0 rounded-xl bg-slate-900/85 px-4 text-sm font-medium text-white backdrop-blur-md disabled:opacity-40"
            >
              Add
            </button>
          </div>
        )}
      </div>
    );
  };

  // Swiping a Spending row right edits its name and amount; nothing is editable by just tapping it.
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [rowDraft, setRowDraft] = useState({ name: '', amount: '', recurring: false });
  const saveRowEdit = (t: Transaction) => {
    const id = t.id;
    const name = rowDraft.name.trim();
    const amount = parseFloat(rowDraft.amount);
    onUpdate(id, { ...(name ? { name } : {}), amount: Number.isFinite(amount) ? amount : 0, ...(t.kind !== 'shopping' ? { recurring: rowDraft.recurring } : {}) });
    setEditingRowId(null);
  };

  // The inline editor a row turns into after swiping it right: name and amount (and, for bills, whether
  // it repeats monthly), saved with the check button or Enter.
  const renderRowEditor = (t: Transaction) => (
    <div className="flex min-h-[61.5px] items-center gap-2 bg-white/40 p-2.5">
      <input
        autoFocus
        value={rowDraft.name}
        onChange={(e) => setRowDraft(d => ({ ...d, name: e.target.value }))}
        onKeyDown={(e) => { if (e.key === 'Enter') saveRowEdit(t); if (e.key === 'Escape') setEditingRowId(null); }}
        aria-label="Name"
        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-base font-medium text-slate-800 outline-none focus:border-slate-400 sm:text-sm"
      />
      <input
        value={rowDraft.amount}
        onChange={(e) => setRowDraft(d => ({ ...d, amount: e.target.value }))}
        onKeyDown={(e) => { if (e.key === 'Enter') saveRowEdit(t); if (e.key === 'Escape') setEditingRowId(null); }}
        inputMode="decimal"
        aria-label="Amount"
        className="w-20 shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right text-base font-semibold text-slate-800 outline-none focus:border-slate-400 sm:text-sm"
      />
      {t.kind !== 'shopping' && (
        <button
          type="button"
          onClick={() => setRowDraft(d => ({ ...d, recurring: !d.recurring }))}
          aria-label={rowDraft.recurring ? 'Stop repeating monthly' : 'Repeat every month'}
          aria-pressed={rowDraft.recurring}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${rowDraft.recurring ? 'bg-slate-900 text-white' : 'bg-white text-slate-400 ring-1 ring-slate-200'}`}
        >
          <Repeat className="h-3.5 w-3.5" />
        </button>
      )}
      <button
        type="button"
        onClick={() => saveRowEdit(t)}
        aria-label="Save changes"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white"
      >
        <Check className="h-4 w-4" />
      </button>
    </div>
  );

  // Opens the add sheet for one kind of item: a bill from the Checklist tab, an expense from Spending.
  const openAddSheet = (kind: 'bill' | 'shopping') => {
    const isShopping = kind === 'shopping';
    setAddKind(kind);
    setShopDate(isShopping ? toDateStr(activeYear, activeMonth, Math.min(now.getDate(), 28)) : '');
    setSheetMode(isShopping ? 'keypad' : 'category');
    setShowCategoryInput(false);
    setNewCategory('');
    setEditingCategories(false);
    setDescriptionFocused(false);
    setSheetClosing(false);
    setShowAddModal(true);
  };

  // Holding a tab flips Edit / View mode; a tap just switches tabs. Adding is the + button in the bar (edit mode).
  const HOLD_MS = 450;
  const tabHold = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null);
  const [holdingTab, setHoldingTab] = useState<TabKey | null>(null);

  const cancelTabHold = () => {
    if (tabHold.current) window.clearTimeout(tabHold.current.timer);
    setHoldingTab(null);
  };

  // The tab bar's highlight is a lens: tap a tab and it slides over; press and drag along the bar and it
  // follows your finger, then settles on the nearest tab. While it travels it shows as clear glass.
  const lensRef = useRef<HTMLDivElement>(null);
  const tabBarRef = useRef<HTMLDivElement>(null);
  const [lensMoving, setLensMoving] = useState(false);
  const lensTimer = useRef<number | undefined>(undefined);
  const lensDrag = useRef<{ x: number; id: number; active: boolean; startLeft: number; left: number; raf: number; vx: number; lastX: number; lastT: number } | null>(null);
  const firstTabRender = useRef(true);
  // The help line above the tab bar only appears while you are using the bar, then fades away.
  const [hintVisible, setHintVisible] = useState(false);
  const hintTimer = useRef<number | undefined>(undefined);
  const showHint = () => {
    setHintVisible(true);
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHintVisible(false), 3600);
  };
  useEffect(() => () => window.clearTimeout(hintTimer.current), []);
  // Scrolling down shrinks the tab bar to a small bar of icons; scrolling back up (or reaching the top) restores it.
  const [dockCompact, setDockCompact] = useState(false);
  const dockResizing = useRef(false);
  const dockResizeTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    let last = window.scrollY;
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const y = window.scrollY;
        const dy = y - last;
        if (Math.abs(dy) < 6) return;
        last = y;
        setDockCompact(y >= 40 && dy > 0);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  // The bar rests as a row of icons. Touching a tab opens its name beside the icon for a moment, then it folds
  // back. Scrolling down folds it at once.
  const openTabTimer = useRef<number | undefined>(undefined);
  const expandTab = (tab: TabKey) => {
    setOpenTab(tab);
    window.clearTimeout(openTabTimer.current);
    openTabTimer.current = window.setTimeout(() => setOpenTab(null), 2600);
  };
  useEffect(() => () => window.clearTimeout(openTabTimer.current), []);
  useEffect(() => {
    if (dockCompact) { window.clearTimeout(openTabTimer.current); setOpenTab(null); }
  }, [dockCompact]);
  const firstCompactRender = useRef(true);
  useEffect(() => {
    if (firstCompactRender.current) { firstCompactRender.current = false; return; }
    // While the bar changes size the lens follows the active tab frame by frame (no state, no spring) and
    // settles at the end.
    dockResizing.current = true;
    const lens = lensRef.current;
    if (lens) lens.dataset.resizing = 'true';
    let raf = 0;
    const follow = () => {
      const t = dockTarget(activeTab, openTabRef.current);
      if (t && lens && !lensDrag.current?.active) {
        lens.style.transform = `translate3d(${t.left}px, 0, 0)`;
        lens.style.width = `${t.width}px`;
      }
      raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    window.clearTimeout(dockResizeTimer.current);
    dockResizeTimer.current = window.setTimeout(() => {
      cancelAnimationFrame(raf);
      dockResizing.current = false;
      if (lens) delete lens.dataset.resizing;
      const t = dockTarget(activeTab, openTabRef.current);
      if (t) setTabIndicator(t);
    }, 520);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(dockResizeTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dockCompact, canEdit]);
  const firstHintRender = useRef(true);
  useEffect(() => {
    if (firstHintRender.current) { firstHintRender.current = false; return; }
    showHint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, canEdit]);
  const lensJustDragged = useRef(false);

  useEffect(() => {
    if (firstTabRender.current) { firstTabRender.current = false; return; }
    setLensMoving(true);
    window.clearTimeout(lensTimer.current);
    lensTimer.current = window.setTimeout(() => setLensMoving(false), 420);
    return () => window.clearTimeout(lensTimer.current);
  }, [activeTab]);

  const lensPointerDown = (e: ReactPointerEvent) => {
    const start = tabButtonRefs.current[activeTab]?.offsetLeft ?? tabIndicator.left;
    window.clearTimeout(lensTimer.current);
    setLensMoving(true);
    lensDrag.current = { x: e.clientX, id: e.pointerId, active: false, startLeft: start, left: start, raf: 0, vx: 0, lastX: e.clientX, lastT: e.timeStamp };
  };
  const lensPointerMove = (e: ReactPointerEvent) => {
    const d = lensDrag.current;
    const bar = tabBarRef.current;
    const lens = lensRef.current;
    if (!d || d.id !== e.pointerId || !bar || !lens) return;
    if (!d.active) {
      if (Math.abs(e.clientX - d.x) < 6) return;
      d.active = true;
      cancelTabHold();
      bar.setPointerCapture?.(e.pointerId);
      window.clearTimeout(lensTimer.current);
      setLensMoving(true);
      lens.dataset.dragging = 'true';
    }
    // The lens moves by exactly how far the finger moved from where the drag began, so it never jumps.
    const buttons = TAB_ORDER.map(k => tabButtonRefs.current[k]).filter(Boolean) as HTMLButtonElement[];
    if (buttons.length === 0) return;
    const width = tabButtonRefs.current[activeTab]?.offsetWidth ?? tabIndicator.width;
    const pad = width * 0.06; // keep the stretched bubble inside the bar
    const minLeft = buttons[0].offsetLeft + pad;
    const maxLeft = buttons[buttons.length - 1].offsetLeft + buttons[buttons.length - 1].offsetWidth - width - pad;
    d.left = Math.max(minLeft, Math.min(maxLeft, d.startLeft + (e.clientX - d.x)));
    const dt = Math.max(e.timeStamp - d.lastT, 1);
    d.vx = d.vx * 0.6 + ((e.clientX - d.lastX) / dt) * 0.4; // px per ms, smoothed
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    // One write per frame, straight to the compositor-friendly transform.
    if (!d.raf) {
      d.raf = requestAnimationFrame(() => {
        d.raf = 0;
        lens.style.transform = `translate3d(${d.left}px, 0, 0)`;
        lens.style.setProperty('--lens-sx', String(Math.min(1.16 + Math.abs(d.vx) * 0.1, 1.28)));
      });
    }
  };
  const lensPointerEnd = (e: ReactPointerEvent) => {
    const d = lensDrag.current;
    lensDrag.current = null;
    const bar = tabBarRef.current;
    const lens = lensRef.current;
    if (d && !d.active) {
      // A plain press (no drag): let the bubble settle back once the tab change has played.
      window.clearTimeout(lensTimer.current);
      lensTimer.current = window.setTimeout(() => setLensMoving(false), 420);
      return;
    }
    if (!d || !d.active || !bar || !lens) return;
    if (d.raf) cancelAnimationFrame(d.raf);
    if (bar.hasPointerCapture?.(e.pointerId)) bar.releasePointerCapture(e.pointerId);
    // Settle on the tab nearest to where the lens is heading: its position plus a little of its momentum.
    const width = tabButtonRefs.current[activeTab]?.offsetWidth ?? tabIndicator.width;
    const heading = d.left + width / 2 + d.vx * 140;
    let best: TabKey = activeTab;
    let bestDist = Infinity;
    TAB_ORDER.forEach(k => {
      const b = tabButtonRefs.current[k];
      if (!b) return;
      const dist = Math.abs(b.offsetLeft + b.offsetWidth / 2 - heading);
      if (dist < bestDist) { bestDist = dist; best = k; }
    });
    const target = dockTarget(best, best);
    // Start the lens' own spring from where it is right now, then change the tab on the next frame so the
    // page swap never competes with the first frames of the glide.
    lens.style.transform = `translate3d(${d.left}px, 0, 0)`;
    void lens.offsetWidth;
    delete lens.dataset.dragging;
    lens.style.removeProperty('--lens-sx');
    if (target) {
      lens.style.transform = `translate3d(${target.left}px, 0, 0)`;
      lens.style.width = `${target.width}px`;
    }
    lensJustDragged.current = true;
    window.setTimeout(() => { lensJustDragged.current = false; }, 60);
    requestAnimationFrame(() => { expandTab(best); changeTab(best); });
    window.clearTimeout(lensTimer.current);
    lensTimer.current = window.setTimeout(() => setLensMoving(false), 420);
  };
  // What to do about an empty list. In view mode say how to leave it, and say nothing to someone who can only view.
  const emptyHint = () => (canEdit ? ' Tap + to add one.' : onToggleViewMode ? ' Hold a tab for Edit mode to add one.' : '');

  // The button at the end of the bar adds what the open tab lists (on the Dashboard it asks which first). On By
  // Category it exports the report instead, which only reads, so it is offered in View mode too.
  const [addMenu, setAddMenu] = useState(false);
  useEffect(() => { setAddMenu(false); }, [activeTab, canEdit, dockCompact]);
  const pressAdd = () => {
    navigator.vibrate?.(8);
    if (activeTab === 'category') { if (categoryTotals.length > 0) openExportModal(); return; }
    if (activeTab === 'checklist') openAddSheet('bill');
    else if (activeTab === 'shopping') openAddSheet('shopping');
    else setAddMenu(open => !open);
  };

  const tabGestureProps = (tab: TabKey) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      if (!onToggleViewMode) return;
      if (tabHold.current) window.clearTimeout(tabHold.current.timer);
      setHoldingTab(tab);
      const timer = window.setTimeout(() => {
        if (!tabHold.current) return;
        tabHold.current.fired = true;
        setHoldingTab(null);
        navigator.vibrate?.(12);
        onToggleViewMode();
      }, HOLD_MS);
      tabHold.current = { timer, x: e.clientX, y: e.clientY, fired: false };
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const h = tabHold.current;
      if (h && !h.fired && (Math.abs(e.clientX - h.x) > 10 || Math.abs(e.clientY - h.y) > 10)) cancelTabHold();
    },
    onPointerUp: cancelTabHold,
    onPointerCancel: cancelTabHold,
    onPointerLeave: cancelTabHold,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClick: () => {
      if (lensJustDragged.current) return;
      if (tabHold.current?.fired) {
        tabHold.current = null;
        return;
      }
      expandTab(tab);
      changeTab(tab);
    },
  });

  return (
    <div className="flex flex-1 flex-col space-y-5 pb-32">
      {/* Year switcher */}
      <div className="flex items-center justify-center gap-3">
        <button
          onClick={goToPrevYear}
          aria-label="Previous year"
          className="rounded-full p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold text-slate-700">{activeYear}</span>
        <button
          onClick={goToNextYear}
          aria-label="Next year"
          className="rounded-full p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Month carousel */}
      <div
        ref={monthWrapperRef}
        className="overflow-hidden select-none"
        style={{ width: MONTH_STRIP_W, marginLeft: 'auto', marginRight: 'auto', marginBottom: activeTab === 'category' || activeTab === 'dashboard' ? 20 : 8, touchAction: 'pan-y', cursor: 'grab' }}
        onPointerDown={handleCarouselPointerDown}
        onPointerMove={handleCarouselPointerMove}
        onPointerUp={endCarouselDrag}
        onPointerCancel={endCarouselDrag}
        onPointerLeave={endCarouselDrag}
      >
        <div
          ref={monthStripRef}
          className="flex items-center ease-out"
          style={{
            gap: MONTH_GAP,
            transitionProperty: 'transform',
            transitionDuration: '300ms',
            transform: `translateX(${CAROUSEL_BASE_X}px)`
          }}
        >
          {Array.from({ length: MONTH_WINDOW * 2 + 1 }, (_, k) => k - MONTH_WINDOW).map(offset => {
            const absolute = activeYear * 12 + activeMonth + offset;
            const y = Math.floor(absolute / 12);
            const m = ((absolute % 12) + 12) % 12;
            const isActive = offset === 0;
            const distance = Math.abs(offset);
            return (
              <button
                key={absolute}
                onClick={() => {
                  if (dragMoved.current) return;
                  setActiveYear(y);
                  setActiveMonth(m);
                }}
                className={`shrink-0 whitespace-nowrap rounded-full py-1.5 text-sm font-medium transition-all duration-300 ${
                  isActive ? 'bg-slate-900 text-white shadow-sm' : 'glass-soft text-slate-600'
                }`}
                style={{
                  width: MONTH_PILL_W,
                  opacity: isActive ? 1 : distance === 1 ? 0.75 : distance === 2 ? 0.45 : 0.2,
                  transform: `scale(${isActive ? 1 : 0.9})`
                }}
              >
                {MONTHS[m].slice(0, 3)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary card — specific to the open tab (Checklist or Spending); hidden on By Category,
          which has its own totals and uses the room instead. Both versions share one layout and
          height so switching tabs doesn't make the page below jump. */}
      {activeTab !== 'category' && activeTab !== 'dashboard' && (() => {
        const isSpending = activeTab === 'shopping';
        const stats = isSpending
          ? [
              { label: `Item${shoppingTransactions.length !== 1 ? 's' : ''}`, value: String(shoppingTransactions.length) },
              { label: 'Daily avg', value: dailyAverage === null ? '—' : fmt(dailyAverage) },
              { label: 'Largest', value: largestSpend > 0 ? fmt(largestSpend) : '—' }
            ]
          : [
              { label: 'Paid', value: fmt(billsPaidTotal) },
              { label: 'Total bills', value: fmt(billsTotal) },
              { label: `Unpaid item${unpaidCount !== 1 ? 's' : ''}`, value: String(unpaidCount) }
            ];
        const spendDiff = shoppingTotal - lastMonthShopping;
        const lastMonthName = MONTHS[prevMonthDate.getMonth()].slice(0, 3);
        const billsDiff = billsTotal - lastMonthBills;
        const trendTone = (diff: number) => (diff > 0 ? 'text-rose-500' : diff < 0 ? 'text-emerald-600' : 'text-slate-400');
        const trendIcon = (diff: number) =>
          diff > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : diff < 0 ? <ArrowDownRight className="h-3.5 w-3.5" /> : null;
        // Two detail lines under the stats. Always two per tab (with "—" when there is nothing to
        // show) so both tabs keep the same card height.
        const details: { label: string; tone: string; value: ReactNode }[] = isSpending
          ? [
              {
                label: 'Top category',
                tone: 'text-slate-700',
                value: topSpendCategory ? `${topSpendCategory[0]} · ${fmt(topSpendCategory[1])}` : '—'
              },
              isCurrentMonth
                ? { label: 'Last 7 days', tone: 'text-slate-700', value: fmt(last7DaysSpend ?? 0) }
                : {
                    label: 'Busiest day',
                    tone: 'text-slate-700',
                    value: busiestSpendDay ? `${shortDate(busiestSpendDay[0])} · ${fmt(busiestSpendDay[1])}` : '—'
                  }
            ]
          : [
              {
                label: `Bills vs ${lastMonthName}`,
                tone: lastMonthBills > 0 ? trendTone(billsDiff) : 'text-slate-400',
                value:
                  lastMonthBills > 0 ? (
                    <span className="inline-flex items-center gap-1">
                      {trendIcon(billsDiff)}
                      {billsDiff === 0 ? 'Same' : `${fmt(Math.abs(billsDiff))} ${billsDiff > 0 ? 'more' : 'less'}`}
                    </span>
                  ) : (
                    '—'
                  )
              },
              {
                label: 'Biggest unpaid',
                tone: 'text-slate-700',
                value: biggestUnpaid ? `${biggestUnpaid.name} · ${fmt(biggestUnpaid.amount)}` : '—'
              }
            ];
        return (
          <div className="glass rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2 text-slate-700">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-white">
                  <Wallet2 className="h-4 w-4" />
                </div>
                <span className="text-sm font-medium">{MONTHS[activeMonth]} {activeYear}</span>
              </div>
              <span className="rounded-full bg-slate-900/5 px-2.5 py-1 text-[11px] font-medium text-slate-500">
                {isSpending ? 'Spending' : 'Checklist'}
              </span>
            </div>
            <p className="mt-4 text-4xl font-bold tracking-tight text-slate-900">{fmt(summaryValue)}</p>
            <p className="mt-1 text-xs font-medium text-slate-500">{isSpending ? 'SPENT THIS MONTH' : 'LEFT TO PAY'}</p>

            <div className="mt-2 flex h-5 items-center gap-2 text-xs">
              {isSpending ? (
                lastMonthShopping > 0 ? (
                  <span className={`flex items-center gap-1 font-medium ${spendDiff > 0 ? 'text-rose-500' : spendDiff < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {spendDiff > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : spendDiff < 0 ? <ArrowDownRight className="h-3.5 w-3.5" /> : null}
                    {spendDiff === 0 ? `Same as ${lastMonthName}` : `${fmt(Math.abs(spendDiff))} ${spendDiff > 0 ? 'more' : 'less'} than ${lastMonthName}`}
                  </span>
                ) : (
                  <span className="text-slate-400">Nothing logged in {lastMonthName} to compare</span>
                )
              ) : billTransactions.length > 0 ? (
                <>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="animate-bar-grow h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                      style={{ width: `${(paidBillCount / billTransactions.length) * 100}%` }}
                    />
                  </div>
                  <span className="shrink-0 whitespace-nowrap font-medium text-slate-500">
                    {paidBillCount} of {billTransactions.length} paid
                  </span>
                </>
              ) : (
                <span className="text-slate-400">No bills yet this month</span>
              )}
            </div>

            <div className="mt-5 flex items-center gap-4 whitespace-nowrap border-t border-zinc-100 pt-4">
              {stats.map((st, i) => (
                <div key={st.label} className={i > 0 ? 'border-l border-zinc-200 pl-4' : ''}>
                  <p className="text-xs text-slate-500">{st.label}</p>
                  <p className="text-sm font-semibold text-slate-800">{st.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1.5 border-t border-zinc-100 pt-3 text-xs">
              {details.map(d => (
                <div key={d.label} className="flex h-5 items-center justify-between gap-3">
                  <span className="shrink-0 text-slate-500">{d.label}</span>
                  <span className={`min-w-0 truncate text-right font-medium ${d.tone}`}>{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* View tabs + content: swipe horizontally anywhere here to switch tabs */}
      <div
        style={{ touchAction: 'pan-y' }}
        onPointerDown={handleTabPointerDown}
        onPointerMove={handleTabPointerMove}
        onPointerUp={handleTabPointerEnd}
        onPointerCancel={() => { tabTouchStart.current = null; tabSwipeIntent.current = null; }}
        className="flex flex-1 flex-col space-y-5"
      >
      <div
        className={`tab-height ${tabContentHeight !== undefined ? 'overflow-hidden' : ''}`}
        style={{ height: tabContentHeight }}
      >
      <div key={activeTab} ref={tabContentRef} className={`tab-stagger ${tabDirection === 'right' ? 'animate-tab-slide-right' : 'animate-tab-slide-left'}`}>

      {activeTab === 'dashboard' ? (
        <DashboardView transactions={transactions} month={activeMonth} year={activeYear} fmt={fmt} colorFor={colorFor} hexFor={hexColorFor} canEdit={canEdit} onToggle={toggleItem} onOpenTab={changeTab} />
      ) : activeTab === 'category' ? (
        <div className="space-y-4">
          {/* Which kind of item to break down: Checklist (bills) or Spending */}
          <div className="glass-soft flex gap-1 rounded-full p-1 text-sm font-medium">
            {(['bill', 'shopping'] as const).map(kind => (
              <button
                key={kind}
                type="button"
                onClick={() => { setCategoryView(kind); setExpandedCategory(null); }}
                className={`flex-1 rounded-full py-1.5 transition-colors ${
                  categoryView === kind ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {kind === 'bill' ? 'Checklist' : 'Spending'}
              </button>
            ))}
          </div>

          {/* Comparison summary: this month's total against a chosen earlier month */}
          <div className="glass rounded-3xl p-5">
            <h4 className="text-sm font-semibold text-slate-800">
              {MONTHS[activeMonth]} vs {MONTHS[compareMonth]}
            </h4>
            <div className="mt-4 flex items-center gap-5">
              <div className="relative flex shrink-0 items-center justify-center">
                <RingProgress
                  pct={compareTotal > 0 ? (viewTotal / compareTotal) * 100 : viewTotal > 0 ? 100 : 0}
                  over={compareTotal > 0 ? viewTotal > compareTotal : viewTotal > 0}
                />
                <div className="absolute flex flex-col items-center">
                  <span
                    className={`text-lg font-bold ${
                      compareTotal === 0 ? 'text-slate-400' : viewTotal > compareTotal ? 'text-rose-500' : 'text-emerald-600'
                    }`}
                  >
                    {compareTotal > 0 ? `${Math.round((viewTotal / compareTotal) * 100)}%` : viewTotal > 0 ? 'New' : '—'}
                  </span>
                  <span className="text-[10px] text-slate-400">of {MONTHS[compareMonth].slice(0, 3)}</span>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">{MONTHS[activeMonth]}</span>
                  <span className="text-base font-bold text-slate-900">{fmt(viewTotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">{MONTHS[compareMonth]}</span>
                  <span className="text-sm font-semibold text-slate-500">{fmt(compareTotal)}</span>
                </div>
                {compareTotal > 0 && (
                  <div className={`flex items-center gap-1 text-xs font-medium ${viewTotal >= compareTotal ? 'text-rose-500' : 'text-emerald-600'}`}>
                    {viewTotal >= compareTotal ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                    {fmt(Math.abs(viewTotal - compareTotal))} {viewTotal >= compareTotal ? 'more' : 'less'}
                  </div>
                )}
                {categoryView === 'bill' && unpaidTotal > 0 && (
                  <div className="text-[11px] text-slate-400">{fmt(unpaidTotal)} still unpaid</div>
                )}
              </div>
            </div>

            <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto border-t border-zinc-100 pt-4">
              {[1, 2, 3, 4, 5, 6].map(offset => {
                const d = new Date(activeYear, activeMonth - offset, 1);
                return (
                  <button
                    key={offset}
                    type="button"
                    onClick={() => setCompareOffset(offset)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      compareOffset === offset ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    vs {d.toLocaleDateString('en-US', { month: 'short' })}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Per-category breakdown, each with its own trend vs the comparison month */}
          <div className="glass rounded-3xl p-5">
            <h4 className="mb-4 text-sm font-semibold text-slate-800">By category</h4>
            {viewTotals.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-400">
                {categoryView === 'bill' ? 'No checklist items this month.' : 'No spending logged yet this month.'}
              </div>
            ) : (
              <div className="space-y-4">
                {viewTotals.map(([cat, amt], i) => {
                  const pct = viewTotal > 0 ? (amt / viewTotal) * 100 : 0;
                  const c = colorFor(cat);
                  const isOpen = expandedCategory === cat;
                  const items = viewItems.get(cat) ?? [];
                  const prevAmt = compareCategoryTotals.get(cat) ?? 0;
                  const changePct = prevAmt > 0 ? ((amt - prevAmt) / prevAmt) * 100 : null;
                  const isNew = prevAmt === 0 && amt > 0;
                  return (
                    <div key={cat} className="animate-rise-in" style={{ animationDelay: `${Math.min(i, 8) * 45}ms`, animationDuration: '420ms' }}>
                      <button
                        type="button"
                        onClick={() => setExpandedCategory(isOpen ? null : cat)}
                        className="mb-1.5 flex w-full items-center gap-3 text-left text-sm"
                      >
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${c.chip}`}>
                          {cat.charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium text-slate-700">{cat}</span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className="text-right">
                            <span className="block font-semibold text-slate-800">{fmt(amt)}</span>
                            {isNew ? (
                              <span className="block text-[11px] font-medium text-slate-400">New</span>
                            ) : changePct !== null ? (
                              <span
                                className={`flex items-center justify-end gap-0.5 text-[11px] font-medium ${
                                  changePct > 0 ? 'text-rose-500' : changePct < 0 ? 'text-emerald-600' : 'text-slate-400'
                                }`}
                              >
                                {changePct > 0 ? (
                                  <ArrowUpRight className="h-3 w-3" />
                                ) : changePct < 0 ? (
                                  <ArrowDownRight className="h-3 w-3" />
                                ) : null}
                                {Math.abs(Math.round(changePct))}%
                              </span>
                            ) : null}
                          </span>
                          <ChevronRight className={`h-3.5 w-3.5 text-slate-400 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                        </span>
                      </button>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className={`animate-bar-grow h-full rounded-full ${c.bar}`} style={{ width: `${pct}%`, animationDelay: `${Math.min(i, 8) * 45}ms` }} />
                      </div>
                      {isOpen && (
                        <div className="mt-2.5 space-y-1.5">
                          {items.map(t => (
                            <div key={t.id} className="flex items-center justify-between gap-2 glass-item rounded-xl px-3 py-2 text-xs text-slate-600">
                              <span className="flex min-w-0 items-center gap-1.5">
                                {categoryView === 'bill' ? (
                                  t.checked ? (
                                    <Check className="h-3 w-3 shrink-0 text-emerald-500" aria-label="Paid" />
                                  ) : (
                                    <span className="h-3 w-3 shrink-0 rounded-full border border-slate-300" aria-label="Unpaid" />
                                  )
                                ) : (
                                  <span className="shrink-0 text-[11px] text-slate-400">{shortDate(t.date)}</span>
                                )}
                                <span className="truncate">{t.name}</span>
                              </span>
                              <span className={`shrink-0 font-medium ${categoryView === 'bill' && !t.checked ? 'text-slate-400' : 'text-slate-600'}`}>
                                {fmt(t.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'shopping' ? (
        <div>
          {shoppingTransactions.length === 0 ? (
            <div className="glass rounded-3xl px-4 py-12 text-center text-sm text-slate-500">
              No shopping expenses logged yet this month.{emptyHint()}
            </div>
          ) : (
            <section>
              <h3 className="px-1 text-lg font-semibold tracking-tight text-slate-900">Transactions</h3>
              <p className="mb-2 px-1 text-sm font-medium text-slate-400">{MONTHS[activeMonth]}</p>
              {/* A small card per item, with a little air between them */}
              <div className="space-y-1.5">
                {shoppingTransactions.map(t => {
                  return (
                    <SwipeDeleteRow
                      key={t.id}
                      disabled={!canEdit}
                      locked={editingRowId === t.id}
                      onDelete={() => onDelete(t.id)}
                      onEdit={() => { setRowDraft({ name: t.name, amount: String(t.amount), recurring: t.recurring }); setEditingRowId(t.id); }}
                      className="glass-item rounded-2xl"
                    >
                    {editingRowId === t.id ? (
                      renderRowEditor(t)
                    ) : (
                    <div className="flex min-h-[52px] select-none items-center gap-2.5 px-3 py-2">
                      <CategoryAvatar category={t.category} fallback={t.name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium leading-tight text-slate-900">{t.name || t.category}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">{loggedLabel(t.date, t.createdAt)}</p>
                      </div>
                      <div className="min-w-0 max-w-[40%] shrink-0 text-right">
                        <p className="whitespace-nowrap text-sm font-semibold leading-tight text-slate-900">{t.amount > 0 ? '- ' : ''}{fmt(t.amount)}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">{t.category}</p>
                      </div>
                    </div>
                    )}
                    </SwipeDeleteRow>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          {billTransactions.length === 0 ? (
            <div className="glass rounded-3xl px-4 py-12 text-center text-sm text-slate-500">
              No items yet.{emptyHint()}
            </div>
          ) : (
            <>
              {uncheckedItems.map((t, i) => {
                const c = colorFor(t.category);
                const trend = itemTrend(t);
                const badge = trend.lastMonth ?? trend.lastYear;
                const isTrendOpen = expandedTrendId === t.id;
                return (
                  <div key={t.id} className="animate-rise-in" style={{ animationDelay: `${Math.min(i, 8) * 35}ms`, animationDuration: '380ms' }}>
                    <SwipeDeleteRow
                      disabled={!canEdit}
                      locked={editingRowId === t.id}
                      onDelete={() => handleDeleteBillItem(t)}
                      onEdit={() => { setRowDraft({ name: t.name, amount: String(t.amount), recurring: t.recurring }); setEditingRowId(t.id); }}
                      className="glass-item rounded-2xl"
                    >
                    {editingRowId === t.id ? renderRowEditor(t) : (
                    <div
                      onClick={() => badge && setExpandedTrendId(isTrendOpen ? null : t.id)}
                      role={badge ? 'button' : undefined}
                      tabIndex={badge ? 0 : undefined}
                      aria-expanded={badge ? isTrendOpen : undefined}
                      aria-label={badge ? 'Show spending trend' : undefined}
                      onKeyDown={(e) => {
                        if (badge && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          setExpandedTrendId(isTrendOpen ? null : t.id);
                        }
                      }}
                      className={`flex min-h-[52px] select-none items-center gap-2.5 px-3 py-2 ${badge ? 'cursor-pointer' : ''}`}
                    >
                      {canEdit && (
                      <button
                        onClick={(e) => { e.stopPropagation(); canEdit && toggleItem(t.id); }}
                        disabled={!canEdit}
                        aria-label="Mark as paid"
                        className={`mx-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-slate-200 bg-white ${!canEdit ? 'cursor-default' : ''} ${popId === t.id ? 'animate-pop' : ''}`}
                      />
                      )}

                      <CategoryAvatar category={t.category} fallback={t.name} />
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <p className="truncate text-sm font-medium leading-tight text-slate-800">{t.name}</p>
                        {t.recurring && <Repeat className="h-3 w-3 shrink-0 text-slate-400" />}
                      </div>

                      <span className="shrink-0 text-sm font-semibold text-slate-800">{fmt(t.amount)}</span>

                      {hasAnyUncheckedTrend && (
                        <div className="flex w-8 shrink-0 justify-end">
                          {badge && badge.changePct > 0 ? (
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-rose-500" />
                          ) : badge && badge.changePct < 0 ? (
                            <ArrowDownRight className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : null}
                        </div>
                      )}
                    </div>
                    )}
                    </SwipeDeleteRow>

                    {isTrendOpen && (trend.lastMonth || trend.lastYear) && (
                      <div className="mt-1 space-y-1 rounded-2xl border border-white/60 bg-white/50 px-3 py-2 text-xs backdrop-blur-lg">
                        {trend.lastMonth && (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">vs last month</span>
                            <span className={`flex items-center gap-0.5 font-medium ${trend.lastMonth.changePct > 0 ? 'text-rose-500' : trend.lastMonth.changePct < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                              {fmt(trend.lastMonth.amount)}
                              {trend.lastMonth.changePct > 0 ? (
                                <ArrowUpRight className="h-3 w-3" />
                              ) : trend.lastMonth.changePct < 0 ? (
                                <ArrowDownRight className="h-3 w-3" />
                              ) : null}
                              {Math.abs(Math.round(trend.lastMonth.changePct))}%
                            </span>
                          </div>
                        )}
                        {trend.lastYear && (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">vs {new Date(activeYear - 1, activeMonth, 1).toLocaleDateString('en-US', { month: 'short' })} last year</span>
                            <span className={`flex items-center gap-0.5 font-medium ${trend.lastYear.changePct > 0 ? 'text-rose-500' : trend.lastYear.changePct < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                              {fmt(trend.lastYear.amount)}
                              {trend.lastYear.changePct > 0 ? (
                                <ArrowUpRight className="h-3 w-3" />
                              ) : trend.lastYear.changePct < 0 ? (
                                <ArrowDownRight className="h-3 w-3" />
                              ) : null}
                              {Math.abs(Math.round(trend.lastYear.changePct))}%
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {checkedItems.length > 0 && (
                <div className="space-y-1.5">
                  {checkedItems.map(t => {
                    const c = colorFor(t.category);
                    const trend = itemTrend(t);
                    const badge = trend.lastMonth ?? trend.lastYear;
                    const isTrendOpen = expandedTrendId === t.id;
                    return (
                      <div key={t.id}>
                        <SwipeDeleteRow
                          disabled={!canEdit}
                          locked={editingRowId === t.id}
                          onDelete={() => handleDeleteBillItem(t)}
                          onEdit={() => { setRowDraft({ name: t.name, amount: String(t.amount), recurring: t.recurring }); setEditingRowId(t.id); }}
                          className="glass-item rounded-2xl"
                        >
                        {editingRowId === t.id ? renderRowEditor(t) : (
                        <div
                          onClick={() => badge && setExpandedTrendId(isTrendOpen ? null : t.id)}
                          role={badge ? 'button' : undefined}
                          tabIndex={badge ? 0 : undefined}
                          aria-expanded={badge ? isTrendOpen : undefined}
                          aria-label={badge ? 'Show spending trend' : undefined}
                          onKeyDown={(e) => {
                            if (badge && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              setExpandedTrendId(isTrendOpen ? null : t.id);
                            }
                          }}
                          className={`flex min-h-[52px] select-none items-center gap-2.5 px-3 py-2 opacity-60 ${badge ? 'cursor-pointer' : ''}`}
                        >
                          <button
                            onClick={(e) => { e.stopPropagation(); canEdit && toggleItem(t.id); }}
                            disabled={!canEdit}
                            aria-label="Mark as unpaid"
                            className={`mx-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 ${!canEdit ? 'cursor-default' : ''} ${popId === t.id ? 'animate-pop' : ''}`}
                          >
                            <Check className="h-3.5 w-3.5 text-white" />
                          </button>

                          <CategoryAvatar category={t.category} fallback={t.name} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-400 line-through">{t.name}</p>
                          </div>

                          <span className="shrink-0 whitespace-nowrap text-right text-sm font-semibold text-slate-500">{fmt(t.amount)}</span>

                          {hasAnyCheckedTrend && (
                            <div className="flex w-8 shrink-0 justify-end">
                              {badge && badge.changePct > 0 ? (
                                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                              ) : badge && badge.changePct < 0 ? (
                                <ArrowDownRight className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : null}
                            </div>
                          )}
                        </div>
                        )}
                        </SwipeDeleteRow>

                        {isTrendOpen && (trend.lastMonth || trend.lastYear) && (
                          <div className="mt-1 space-y-1 rounded-2xl bg-white/50 px-3 py-2 text-xs">
                            {trend.lastMonth && (
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">vs last month</span>
                                <span className={`flex items-center gap-0.5 font-medium ${trend.lastMonth.changePct > 0 ? 'text-rose-500' : trend.lastMonth.changePct < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                                  {fmt(trend.lastMonth.amount)}
                                  {trend.lastMonth.changePct > 0 ? (
                                    <ArrowUpRight className="h-3 w-3" />
                                  ) : trend.lastMonth.changePct < 0 ? (
                                    <ArrowDownRight className="h-3 w-3" />
                                  ) : null}
                                  {Math.abs(Math.round(trend.lastMonth.changePct))}%
                                </span>
                              </div>
                            )}
                            {trend.lastYear && (
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">vs {new Date(activeYear - 1, activeMonth, 1).toLocaleDateString('en-US', { month: 'short' })} last year</span>
                                <span className={`flex items-center gap-0.5 font-medium ${trend.lastYear.changePct > 0 ? 'text-rose-500' : trend.lastYear.changePct < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                                  {fmt(trend.lastYear.amount)}
                                  {trend.lastYear.changePct > 0 ? (
                                    <ArrowUpRight className="h-3 w-3" />
                                  ) : trend.lastYear.changePct < 0 ? (
                                    <ArrowDownRight className="h-3 w-3" />
                                  ) : null}
                                  {Math.abs(Math.round(trend.lastYear.changePct))}%
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
      </div>
      </div>
      </div>

      <div aria-hidden className="ambient" data-tab={activeTab} />

      {/* Floating dock: the tabs, with a + button in edit mode. Hold a tab to switch Edit / View mode. */}
      <div className="dock-fade pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-zinc-100 via-zinc-100/85 to-transparent px-4 pt-14" style={{ paddingBottom: 'max(30px, calc(env(safe-area-inset-bottom) + 16px))' }}>
        {!showAddModal && !showExportModal && !dockCompact && !addMenu && onToggleViewMode && (
          <p
            aria-hidden={!hintVisible}
            className={`pointer-events-none mx-auto mb-2 max-w-3xl text-center text-[11px] font-medium text-slate-400 transition-all duration-500 ${hintVisible ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'}`}
          >
            Hold a tab for {canEdit ? 'View' : 'Edit'} mode
          </p>
        )}
        {addMenu && <div aria-hidden className="pointer-events-auto fixed inset-0" onClick={() => setAddMenu(false)} />}
        <div className="dock-shell relative mx-auto w-full" data-compact={dockCompact} data-action={canEdit || (activeTab === 'category' && categoryTotals.length > 0)} onPointerDown={showHint}>
        <div className="pointer-events-auto relative mx-auto flex w-full items-center rounded-full glass glass-dock glass-liquid p-1 text-sm font-medium">
        <div
          ref={tabBarRef}
          className="relative flex min-w-0 flex-1 gap-1"
          style={{ touchAction: 'none' }}
          onPointerDown={lensPointerDown}
          onPointerMove={lensPointerMove}
          onPointerUp={lensPointerEnd}
          onPointerCancel={lensPointerEnd}
        >
          <div
            ref={lensRef}
            aria-hidden
            data-moving={lensMoving}
            className="tab-lens absolute inset-y-0"
            style={{ width: tabIndicator.width, transform: `translate3d(${tabIndicator.left}px, 0, 0)` }}
          >
            <span className="tab-lens-face absolute inset-0">
              <span className="tab-lens-rest absolute inset-0 rounded-full" />
              <span className="tab-lens-glass absolute inset-0 rounded-full" />
            </span>
          </div>
          <button
            ref={(el) => { tabButtonRefs.current.dashboard = el ?? undefined; }}
            {...tabGestureProps('dashboard')}
            data-open={openTab === 'dashboard'}
            className={`tab-btn relative z-10 flex-1 select-none whitespace-nowrap rounded-full [-webkit-touch-callout:none] ${
              activeTab === 'dashboard' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-700'
            } ${holdingTab === 'dashboard' ? 'scale-95' : ''}`}
          >
            <span className="tab-icon"><DashboardIcon className="h-5 w-5" /></span>
            <span className="tab-label">Dashboard</span>
          </button>
          <button
            ref={(el) => { tabButtonRefs.current.checklist = el ?? undefined; }}
            {...tabGestureProps('checklist')}
            data-open={openTab === 'checklist'}
            className={`tab-btn relative z-10 flex-1 select-none whitespace-nowrap rounded-full [-webkit-touch-callout:none] ${
              activeTab === 'checklist' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-700'
            } ${holdingTab === 'checklist' ? 'scale-95' : ''}`}
          >
            <span className="tab-icon"><ChecklistIcon className="h-5 w-5" /></span>
            <span className="tab-label">Checklist</span>
          </button>
          <button
            ref={(el) => { tabButtonRefs.current.shopping = el ?? undefined; }}
            {...tabGestureProps('shopping')}
            data-open={openTab === 'shopping'}
            className={`tab-btn relative z-10 flex-1 select-none whitespace-nowrap rounded-full [-webkit-touch-callout:none] ${
              activeTab === 'shopping' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-700'
            } ${holdingTab === 'shopping' ? 'scale-95' : ''}`}
          >
            <span className="tab-icon"><SpendingIcon className="h-5 w-5" /></span>
            <span className="tab-label">Spending</span>
          </button>
          <button
            ref={(el) => { tabButtonRefs.current.category = el ?? undefined; }}
            {...tabGestureProps('category')}
            data-open={openTab === 'category'}
            className={`tab-btn relative z-10 flex-1 select-none whitespace-nowrap rounded-full [-webkit-touch-callout:none] ${
              activeTab === 'category' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-700'
            } ${holdingTab === 'category' ? 'scale-95' : ''}`}
          >
            <span className="tab-icon"><CategoryIcon className="h-5 w-5" /></span>
            <span className="tab-label">By Category</span>
          </button>
        </div>
        {(() => {
          const exporting = activeTab === 'category';
          const shown = canEdit || (exporting && categoryTotals.length > 0);
          return (
            <button type="button" className="dock-add" onClick={pressAdd} aria-label={exporting ? 'Export report' : 'Add'} aria-expanded={addMenu} aria-hidden={!shown} tabIndex={shown ? 0 : -1} disabled={exporting && categoryTotals.length === 0}>
              {exporting
                ? <FileDown key="export" className="animate-pop h-5 w-5" strokeWidth={2.2} />
                : <Plus key="add" className={`h-5 w-5 transition-transform duration-300 ${addMenu ? 'rotate-45' : ''}`} strokeWidth={2.5} />}
            </button>
          );
        })()}
        </div>
        {addMenu && canEdit && (
          <div className="absolute bottom-full right-0 mb-2 w-44">
          <div role="menu" className="animate-rise-in pointer-events-auto rounded-2xl glass glass-dock p-1.5">
            {([['bill', 'New bill', ChecklistIcon], ['shopping', 'New expense', SpendingIcon]] as const).map(([kind, label, Icon]) => (
              <button key={kind} type="button" role="menuitem" onClick={() => { setAddMenu(false); openAddSheet(kind); }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-800 active:bg-slate-500/10">
                <Icon className="h-5 w-5" /> {label}
              </button>
            ))}
          </div>
          </div>
        )}
        </div>
      </div>

      {/* Add item bottom sheet */}
      {canEdit && showAddModal && (
        <>
          {/* Frosted glass backdrop: always the full layout viewport, independent of the
              keyboard-aware positioning below, so a transient mismatch between visualViewport
              height/top while the keyboard animates can never leave a gap of undimmed page
              showing through — any such gap shows this translucent blur, never raw page content. */}
          <div
            className={`add-backdrop fixed inset-0 z-20 bg-zinc-100/25 backdrop-blur-md ${sheetClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
            onClick={() => closeAddSheet()}
          />
          {/* The sheet stays sized to its own content, positioned within the keyboard-aware visual
              viewport, so any empty space above a short sheet shows the glass backdrop above — not
              a solid white box stretched to fill the screen. ACCESSORY_BAR_INSET reserves space at
              the bottom so content doesn't sit behind iOS's translucent keyboard accessory bar,
              which is drawn over the visual viewport instead of shrinking it. */}
          <div
            className="pointer-events-none fixed inset-x-0 z-20 flex items-end justify-center motion-safe:transition-[top,height] motion-safe:duration-200 motion-safe:ease-out sm:items-center"
            style={{ top: visualViewportTop, height: visualViewportHeight ?? '100dvh' }}
          >
            <div
              className={`add-sheet pointer-events-auto flex w-full max-w-md flex-col overflow-hidden shadow-2xl sm:rounded-3xl ${
                sheetClosing ? 'animate-sheet-down' : 'animate-sheet-up'
              } ${
                'h-full sm:h-auto sm:max-h-full'
              }`}
              style={{ paddingBottom: keyboardOpen ? ACCESSORY_BAR_INSET : undefined }}
            >
             <div className={`min-h-0 overflow-y-auto overscroll-contain flex flex-1 flex-col`}>
              {(
              <>
              {/* New item sheet (Spending and Checklist): a dark hero with the amount front and centre, over a white panel holding
                  the category / date pills, the keypad and the add button. */}
              <div data-kind={addKind} className="glass-dark mt-3 flex flex-1 flex-col rounded-t-3xl px-5 pb-12 pt-4 text-white">
                <div className="relative flex items-center justify-center">
                  <button
                    onClick={() => closeAddSheet()}
                    aria-label="Close"
                    className="absolute left-0 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-medium text-white/90">{addKind === 'shopping' ? 'New expense' : 'New bill'}</span>
                </div>

                <div className="flex flex-1 flex-col justify-center py-4">
                <button
                  type="button"
                  onClick={() => setSheetMode('keypad')}
                  aria-label="Edit amount"
                  className="animate-rise-in flex w-full flex-col items-center"
                  style={{ animationDelay: '140ms' }}
                >
                  <span className="flex max-w-full items-baseline justify-center gap-1.5">
                    <span className="text-xl font-medium text-white/50">Rf</span>
                    <span
                      key={amount}
                      className={`animate-bump truncate font-bold tracking-tight ${
                        (amount || '0').length > 12 ? 'text-3xl' : (amount || '0').length > 8 ? 'text-4xl' : 'text-5xl'
                      }`}
                    >
                      {amount || '0'}
                    </span>
                  </span>
                  {[...amount].some(ch => OPERATORS.includes(ch)) && (
                    <span className="mt-1 text-xs font-medium text-white/50">= {evaluateAmount(amount).toFixed(2)}</span>
                  )}
                </button>

                <div className="animate-rise-in mx-auto mt-4 max-w-xs rounded-full bg-white/10 px-4 py-2.5" style={{ animationDelay: '200ms' }}>
                  <input
                    ref={descriptionRef}
                    placeholder="What was it for?"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onFocus={() => setDescriptionFocused(true)}
                    onBlur={() => setDescriptionFocused(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    enterKeyHint="done"
                    className="w-full bg-transparent text-center text-base text-white outline-none placeholder:text-white/65 sm:text-sm"
                  />
                </div>

                {quickCategories.length > 0 && (
                  <div className="no-scrollbar animate-rise-in -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-0.5 [&>*:first-child]:ml-auto [&>*:last-child]:mr-auto" style={{ animationDelay: '260ms' }}>
                    {quickCategories.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCategory(category === c ? '' : c)}
                        className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                          category === c ? 'bg-white text-slate-900' : 'bg-white/10 text-white/80'
                        }`}
                      >
                        {category === c && <Check className="h-3 w-3" />} {c}
                      </button>
                    ))}
                  </div>
                )}
                </div>
              </div>

              <div className="glass glass-sheet relative -mt-6 rounded-t-3xl px-5 pb-6 pt-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSheetMode(m => (m === 'category' ? 'keypad' : 'category'))}
                    aria-expanded={sheetMode === 'category'}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl glass-pill px-3.5 py-2.5 text-sm font-medium text-slate-700"
                  >
                    {category ? (
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${colorFor(category).chip}`}>
                        {category.trim().charAt(0).toUpperCase()}
                      </span>
                    ) : (
                      <Wallet2 className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-left">{category || 'Category'}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${sheetMode === 'category' ? 'rotate-180' : ''}`} />
                  </button>
                  {addKind === 'shopping' ? (
                    <div className="relative flex min-w-0 flex-1 items-center gap-2 rounded-2xl glass-pill px-3.5 py-2.5 text-sm font-medium text-slate-700">
                      <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="min-w-0 flex-1 truncate">{shopDate ? shortDate(shopDate) : 'Today'}</span>
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        type="date"
                        aria-label="Date"
                        value={shopDate}
                        onChange={(e) => setShopDate(e.target.value)}
                        min={toDateStr(activeYear, activeMonth, 1)}
                        max={toDateStr(activeYear, activeMonth, daysInMonth(activeYear, activeMonth))}
                        className="absolute inset-0 h-full w-full opacity-0"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRecurring(r => !r)}
                      aria-pressed={recurring}
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors ${recurring ? 'bg-zinc-900 text-white' : 'glass-pill text-slate-700'}`}
                    >
                      <Repeat className={`h-4 w-4 shrink-0 ${recurring ? 'text-white' : 'text-slate-400'}`} />
                      <span className="min-w-0 flex-1 truncate text-left">{recurring ? 'Every month' : "Don't repeat"}</span>
                    </button>
                  )}
                </div>

                {!descriptionFocused && (
                  <>
                    {/* Same height for keypad and category grid, so the amount above doesn't shift when toggling */}
                    <div className="mt-2 min-h-[236px] [@media(max-height:720px)]:min-h-[204px]">
                    <div key={sheetMode} className="animate-fade-in" style={{ animationDuration: '170ms' }}>
                    {sheetMode === 'keypad' ? (
                      <div className="grid grid-cols-4 gap-y-1">
                        {KEYPAD_KEYS.map(key => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => pressKey(key)}
                            aria-label={key === 'back' ? 'Delete' : key}
                            className={`flex h-14 items-center justify-center rounded-2xl text-2xl active:bg-zinc-100 [@media(max-height:720px)]:h-12 ${
                              OPERATORS.includes(key) || key === 'back' ? 'font-normal text-slate-400' : 'font-medium text-slate-900'
                            }`}
                          >
                            {key === 'back' ? <Delete className="h-6 w-6" /> : key}
                          </button>
                        ))}
                      </div>
                    ) : (
                      renderCategoryPicker({ wrapperClass: 'pt-2', solid: true, onPicked: () => setSheetMode('keypad') })
                    )}
                    </div>
                    </div>

                    <button
                      onClick={() => {
                        if (!name.trim()) {
                          descriptionRef.current?.focus();
                          return;
                        }
                        handleAdd();
                      }}
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-zinc-900 py-3.5 text-sm font-semibold text-white transition-transform hover:bg-zinc-800 motion-safe:active:scale-[0.98]"
                    >
                      <Plus className="h-4 w-4" /> {addKind === 'shopping' ? 'Log expense' : 'Add bill'}
                    </button>
                  </>
                )}
              </div>
              </>
              )}
             </div>
            </div>
          </div>
        </>
      )}

      {/* Export report bottom sheet */}
      {showExportModal && (
        <div className="animate-fade-in fixed inset-0 z-20 flex items-end justify-center bg-zinc-100/25 backdrop-blur-md sm:items-center" onClick={() => setShowExportModal(false)}>
          <div
            className="animate-sheet-up glass glass-clear w-full max-w-md rounded-t-3xl p-5 sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h4 className="text-base font-semibold text-slate-900">Export report</h4>
              <button onClick={() => setShowExportModal(false)} aria-label="Close" className="rounded-full p-1 text-slate-400 hover:bg-white/60">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="text-slate-500">{MONTHS[activeMonth]} {activeYear}</span>
              <button type="button" onClick={toggleSelectAllExport} className="font-medium text-slate-700 hover:underline">
                {allCategoriesSelected ? 'Deselect all' : 'Select all'}
              </button>
            </div>

            <div className="max-h-64 space-y-1 overflow-y-auto rounded-2xl border border-white/40 bg-white/10 p-1.5">
              {categoryTotals.map(([cat, amt]) => {
                const c = colorFor(cat);
                const checked = selectedExportCategories.includes(cat);
                return (
                  <label key={cat} className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 hover:bg-white/40">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleExportCategory(cat)}
                      className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                    />
                    <span className={`h-2 w-2 shrink-0 rounded-full ${c.dot}`} />
                    <span className="flex-1 truncate text-sm text-slate-700">{cat}</span>
                    <span className="text-sm font-medium text-slate-500">{fmt(amt)}</span>
                  </label>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-slate-500">{selectedExportCategories.length} selected</span>
              <span className="font-semibold text-slate-800">{fmt(selectedExportTotal)}</span>
            </div>

            <button
              onClick={handleExportPdf}
              disabled={selectedExportCategories.length === 0}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900/85 py-3 text-sm font-medium text-white backdrop-blur-md hover:bg-slate-800/85 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Export PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
