import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Check, ChevronRight, PartyPopper } from 'lucide-react';
import { Transaction } from '../types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

type JumpTab = 'checklist' | 'shopping' | 'category';

interface Props {
  transactions: Transaction[];
  month: number;
  year: number;
  fmt: (n: number) => string;
  colorFor: (category: string) => { dot: string };
  hexFor: (category: string) => [number, number, number];
  canEdit: boolean;
  onToggle: (id: string) => void;
  onOpenTab: (tab: JumpTab) => void;
}

const keyOf = (year: number, month: number) => `${year}-${String(month + 1).padStart(2, '0')}`;
const dayMs = 86400000;

// Something that draws in from nothing once it has appeared, so rings and bars sweep to their value.
function useDrawn() {
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return drawn;
}

function Delta({ diff, fmt, suffix }: { diff: number; fmt: (n: number) => string; suffix: string }) {
  if (diff === 0) return <span className="text-slate-400">No change {suffix}</span>;
  const up = diff > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 font-medium ${up ? 'text-rose-500' : 'text-emerald-600'}`}>
      {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {fmt(diff)} {up ? 'more' : 'less'} {suffix}
    </span>
  );
}

function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
      {action && (
        <button type="button" onClick={onAction} className="-mr-1 inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-800">
          {action}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

// The month at a glance: what is left to pay, what is due next (tick it off right here), where the money went and how
// the last few months compare. Everything is worked out from the same transactions the other tabs show.
export default function DashboardView({ transactions, month, year, fmt, colorFor, hexFor, canEdit, onToggle, onOpenTab }: Props) {
  const drawn = useDrawn();
  const [picked, setPicked] = useState<number | null>(null);

  const data = useMemo(() => {
    const key = keyOf(year, month);
    const prevKey = keyOf(month === 0 ? year - 1 : year, (month + 11) % 12);
    const sum = (list: Transaction[]) => list.reduce((s, t) => s + t.amount, 0);
    const inMonth = transactions.filter(t => t.date.slice(0, 7) === key);
    const bills = inMonth.filter(t => t.kind !== 'shopping');
    const spending = inMonth.filter(t => t.kind === 'shopping');
    const prev = transactions.filter(t => t.date.slice(0, 7) === prevKey);

    const byCategory = new Map<string, number>();
    inMonth.forEach(t => {
      const c = t.category || 'Other';
      byCategory.set(c, (byCategory.get(c) ?? 0) + t.amount);
    });

    const history = Array.from({ length: 6 }, (_, i) => {
      const abs = year * 12 + month - (5 - i);
      const y = Math.floor(abs / 12);
      const m = ((abs % 12) + 12) % 12;
      const list = transactions.filter(t => t.date.slice(0, 7) === keyOf(y, m));
      return { label: MONTHS[m].slice(0, 3), full: MONTHS[m], bills: sum(list.filter(t => t.kind !== 'shopping')), spending: sum(list.filter(t => t.kind === 'shopping')) };
    });

    return {
      billsTotal: sum(bills),
      paidTotal: sum(bills.filter(t => t.checked)),
      billCount: bills.length,
      paidCount: bills.filter(t => t.checked).length,
      unpaid: bills.filter(t => !t.checked).sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount),
      spendingTotal: sum(spending),
      spendingCount: spending.length,
      largest: spending.reduce((m, t) => Math.max(m, t.amount), 0),
      prevBills: sum(prev.filter(t => t.kind !== 'shopping')),
      prevSpending: sum(prev.filter(t => t.kind === 'shopping')),
      categories: [...byCategory.entries()].sort((a, b) => b[1] - a[1]),
      history
    };
  }, [transactions, month, year]);

  const { billsTotal, paidTotal, billCount, paidCount, unpaid, spendingTotal, spendingCount, largest, categories, history } = data;
  const total = billsTotal + spendingTotal;
  const prevTotal = data.prevBills + data.prevSpending;
  const toPay = billsTotal - paidTotal;
  const paidPct = billsTotal > 0 ? (paidTotal / billsTotal) * 100 : 0;

  // Day-of-month maths only makes sense for the month that is actually under way.
  const today = new Date();
  const isCurrent = today.getMonth() === month && today.getFullYear() === year;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthIndex = year * 12 + month;
  const todayIndex = today.getFullYear() * 12 + today.getMonth();
  const daysSoFar = isCurrent ? today.getDate() : monthIndex < todayIndex ? daysInMonth : 0;
  const dailyAvg = daysSoFar > 0 ? spendingTotal / daysSoFar : null;
  const projected = isCurrent && today.getDate() >= 3 ? (spendingTotal / today.getDate()) * daysInMonth : null;

  const dueLabel = (date: string) => {
    const d = new Date(date + 'T00:00:00');
    if (isCurrent) {
      const diff = Math.round((d.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / dayMs);
      if (diff < 0) return { text: 'Overdue', tone: 'bg-rose-50 text-rose-600' };
      if (diff === 0) return { text: 'Today', tone: 'bg-amber-50 text-amber-700' };
      if (diff === 1) return { text: 'Tomorrow', tone: 'bg-slate-100 text-slate-500' };
    }
    return { text: `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`, tone: 'bg-slate-100 text-slate-500' };
  };

  // Donut: the top five categories, with everything smaller gathered into "Other".
  const slices = useMemo(() => {
    const top = categories.slice(0, 5).map(([name, value]) => ({ name, value, rgb: hexFor(name) }));
    const rest = categories.slice(5).reduce((s, [, v]) => s + v, 0);
    if (rest > 0) top.push({ name: 'Other', value: rest, rgb: [161, 161, 170] as [number, number, number] });
    return top;
  }, [categories, hexFor]);
  const R = 50;
  const C = 2 * Math.PI * R;
  const GAP = slices.length > 1 ? 3 : 0;

  const shown = picked ?? history.length - 1;
  const sel = history[shown];
  const selTotal = sel.bills + sel.spending;
  const prevSel = shown > 0 ? history[shown - 1] : null;
  const prevSelTotal = prevSel ? prevSel.bills + prevSel.spending : 0;
  const maxHistory = Math.max(1, ...history.map(h => h.bills + h.spending));
  const CHART_H = 104;

  const ringR = 34;
  const ringC = 2 * Math.PI * ringR;

  return (
    <div className="space-y-4">
      {/* Hero: the number that matters, what is left to pay */}
      <div className="glass rounded-3xl p-5">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500">{MONTHS[month]} · left to pay</p>
            <p className="mt-1 truncate text-[28px] font-bold leading-tight tracking-tight text-slate-900">{fmt(toPay)}</p>
            <p className="mt-1 text-xs text-slate-500">
              {billCount > 0 ? `${paidCount} of ${billCount} bill${billCount !== 1 ? 's' : ''} paid` : 'No bills this month'}
            </p>
          </div>
          <div className="relative flex shrink-0 items-center justify-center">
            <svg width="84" height="84" viewBox="0 0 84 84" className="-rotate-90" aria-hidden>
              <circle cx="42" cy="42" r={ringR} fill="none" strokeWidth="9" className="meter-track stroke-slate-100" />
              <circle
                cx="42" cy="42" r={ringR} fill="none" strokeWidth="9" strokeLinecap="round"
                className="meter-arc stroke-emerald-400 motion-safe:transition-[stroke-dashoffset] motion-safe:duration-1000 motion-safe:ease-out"
                strokeDasharray={ringC}
                strokeDashoffset={ringC * (1 - (drawn ? paidPct : 0) / 100)}
              />
            </svg>
            <span className="absolute text-sm font-bold text-slate-900">{billCount > 0 ? `${Math.round(paidPct)}%` : '—'}</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          {[
            { label: 'Total out', value: fmt(total) },
            { label: 'Spending', value: fmt(spendingTotal) },
            { label: 'Daily avg', value: dailyAvg === null ? '—' : fmt(dailyAvg) }
          ].map(s => (
            <div key={s.label} className="min-w-0 rounded-2xl bg-slate-50 px-3 py-2.5">
              <p className="text-[11px] text-slate-500">{s.label}</p>
              <p className="mt-0.5 truncate text-[13px] font-semibold text-slate-800">{s.value}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs">
          {prevTotal > 0 ? <Delta diff={total - prevTotal} fmt={fmt} suffix="than last month" /> : <span className="text-slate-400">{total > 0 ? 'Nothing last month to compare' : 'Nothing logged this month yet'}</span>}
        </p>
      </div>

      {/* Due next, tick it off right here */}
      <div className="glass rounded-3xl p-5">
        <SectionHead title="Due next" action={billCount > 0 ? 'Checklist' : undefined} onAction={() => onOpenTab('checklist')} />
        {unpaid.length > 0 ? (
          <ul className="mt-3 space-y-1">
            {unpaid.slice(0, 4).map(t => {
              const due = dueLabel(t.date);
              return (
                <li key={t.id} className="flex items-center gap-3 rounded-2xl py-1.5">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => onToggle(t.id)}
                    aria-label={`Mark ${t.name || t.category} as paid`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-slate-200 text-transparent transition-colors enabled:hover:border-emerald-400 enabled:hover:text-emerald-400 enabled:active:scale-90 disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{t.name || t.category}</p>
                    <span className={`mt-0.5 inline-block rounded-full px-1.5 text-[10px] font-medium ${due.tone}`}>{due.text}</span>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-slate-800">{fmt(t.amount)}</span>
                </li>
              );
            })}
            {unpaid.length > 4 && <li className="pt-1 text-xs text-slate-400">+ {unpaid.length - 4} more unpaid</li>}
          </ul>
        ) : (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <PartyPopper className="h-5 w-5 shrink-0" />
            {billCount > 0 ? 'Every bill is paid. Nice.' : 'No bills to pay this month.'}
          </div>
        )}
      </div>

      {/* Where it went */}
      {categories.length > 0 && total > 0 && (
        <div className="glass rounded-3xl p-5">
          <SectionHead title="Where it went" action="Details" onAction={() => onOpenTab('category')} />
          <div className="mt-4 flex items-center gap-5">
            <div className="relative shrink-0">
              <svg width="124" height="124" viewBox="0 0 124 124" className="-rotate-90" aria-hidden>
                <circle cx="62" cy="62" r={R} fill="none" strokeWidth="14" className="stroke-slate-100" />
                {(() => {
                  let offset = 0;
                  return slices.map(s => {
                    const len = Math.max(0, (s.value / total) * C - GAP);
                    const el = (
                      <circle
                        key={s.name}
                        cx="62" cy="62" r={R} fill="none" strokeWidth="14" strokeLinecap="butt"
                        stroke={`rgb(${s.rgb.join(',')})`}
                        strokeDasharray={`${drawn ? len : 0} ${C}`}
                        strokeDashoffset={-offset}
                        className="motion-safe:transition-[stroke-dasharray] motion-safe:duration-1000 motion-safe:ease-out"
                      />
                    );
                    offset += (s.value / total) * C;
                    return el;
                  });
                })()}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] text-slate-400">{slices.length} categor{slices.length === 1 ? 'y' : 'ies'}</span>
                <span className="text-[15px] font-bold text-slate-900">{Math.round((slices[0].value / total) * 100)}%</span>
                <span className="max-w-[64px] truncate text-[10px] text-slate-500">{slices[0].name}</span>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-2.5">
              {slices.map(s => (
                <li key={s.name} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `rgb(${s.rgb.join(',')})` }} />
                    <span className="truncate text-slate-700">{s.name}</span>
                  </span>
                  <span className="shrink-0 font-medium text-slate-500">{Math.round((s.value / total) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
          {projected !== null && spendingCount > 0 && (
            <p className="mt-4 rounded-2xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
              At this pace spending ends the month around <span className="whitespace-nowrap font-semibold text-slate-800">{fmt(projected)}</span>
              {largest > 0 && <> · biggest buy <span className="whitespace-nowrap font-semibold text-slate-800">{fmt(largest)}</span></>}
            </p>
          )}
        </div>
      )}

      {/* Trend: tap a month to read it */}
      <div className="glass rounded-3xl p-5">
        <SectionHead title="Last 6 months" action="Spending" onAction={() => onOpenTab('shopping')} />
        <div className="mt-3">
          <p className="text-xl font-bold tracking-tight text-slate-900">{fmt(selTotal)}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {sel.full}
            {prevSel && prevSelTotal > 0 && (
              <> · <Delta diff={selTotal - prevSelTotal} fmt={fmt} suffix={`than ${prevSel.label}`} /></>
            )}
          </p>
        </div>
        <div className="mt-4 flex items-end justify-between gap-2" style={{ height: CHART_H + 22 }}>
          {history.map((h, i) => {
            const t = h.bills + h.spending;
            const barH = t > 0 ? Math.max(6, (t / maxHistory) * CHART_H) : 3;
            const active = i === shown;
            return (
              <button key={i} type="button" onClick={() => setPicked(i)} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" aria-label={`${h.full}: ${fmt(t)}`} aria-pressed={active}>
                <div
                  className={`flex w-full max-w-[36px] flex-col-reverse overflow-hidden rounded-xl motion-safe:transition-[height,opacity] motion-safe:duration-700 motion-safe:ease-out ${active ? '' : 'opacity-45'}`}
                  style={{ height: drawn ? barH : 3 }}
                >
                  {t > 0 ? (
                    <>
                      <div className="bg-slate-900" style={{ height: `${(h.bills / t) * 100}%` }} />
                      <div className="bg-slate-300" style={{ height: `${(h.spending / t) * 100}%` }} />
                    </>
                  ) : (
                    <div className="h-full bg-slate-200" />
                  )}
                </div>
                <span className={`text-[10px] ${active ? 'font-semibold text-slate-800' : 'text-slate-400'}`}>{h.label}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-900" />Bills {fmt(sel.bills)}</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-300" />Spending {fmt(sel.spending)}</span>
        </div>
      </div>
    </div>
  );
}
