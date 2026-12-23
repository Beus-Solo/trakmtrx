import { useMemo } from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Transaction } from '../types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

interface Props {
  transactions: Transaction[];
  month: number;
  year: number;
  fmt: (n: number) => string;
  colorFor: (category: string) => { dot: string; bar: string };
}

const monthKey = (dateStr: string) => dateStr.slice(0, 7);
const keyOf = (year: number, month: number) => `${year}-${String(month + 1).padStart(2, '0')}`;

// The month at a glance: what went out, how the bills are getting on, where the money went and how the last
// few months compare. Everything is worked out from the same transactions the other tabs show.
export default function DashboardView({ transactions, month, year, fmt, colorFor }: Props) {
  const data = useMemo(() => {
    const key = keyOf(year, month);
    const prevKey = keyOf(month === 0 ? year - 1 : year, (month + 11) % 12);
    const inMonth = transactions.filter(t => monthKey(t.date) === key);
    const bills = inMonth.filter(t => t.kind !== 'shopping');
    const spending = inMonth.filter(t => t.kind === 'shopping');
    const sum = (list: Transaction[]) => list.reduce((s, t) => s + t.amount, 0);
    const billsTotal = sum(bills);
    const spendingTotal = sum(spending);
    const prevTotal = sum(transactions.filter(t => monthKey(t.date) === prevKey));
    const unpaid = bills.filter(t => !t.checked).sort((a, b) => b.amount - a.amount);
    const paidTotal = sum(bills.filter(t => t.checked));

    const byCategory = new Map<string, number>();
    inMonth.forEach(t => {
      const c = t.category || 'Other';
      byCategory.set(c, (byCategory.get(c) ?? 0) + t.amount);
    });
    const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

    const history = Array.from({ length: 6 }, (_, i) => {
      const offset = 5 - i;
      const abs = year * 12 + month - offset;
      const y = Math.floor(abs / 12);
      const m = ((abs % 12) + 12) % 12;
      const k = keyOf(y, m);
      const list = transactions.filter(t => monthKey(t.date) === k);
      return {
        label: MONTHS[m].slice(0, 3),
        bills: sum(list.filter(t => t.kind !== 'shopping')),
        spending: sum(list.filter(t => t.kind === 'shopping')),
        current: offset === 0
      };
    });

    return { total: billsTotal + spendingTotal, billsTotal, spendingTotal, prevTotal, unpaid, paidTotal, billCount: bills.length, categories, history };
  }, [transactions, month, year]);

  const { total, billsTotal, spendingTotal, prevTotal, unpaid, paidTotal, billCount, categories, history } = data;
  const diff = total - prevTotal;
  const paidPct = billsTotal > 0 ? Math.round((paidTotal / billsTotal) * 100) : 0;
  const maxHistory = Math.max(1, ...history.map(h => h.bills + h.spending));
  const categoryMax = categories.length > 0 ? categories[0][1] : 1;
  const CHART_H = 96;

  return (
    <div className="space-y-4">
      {/* Total out this month */}
      <div className="glass rounded-3xl p-5">
        <p className="text-xs font-medium text-slate-500">{MONTHS[month]} · total out</p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{fmt(total)}</p>
        {prevTotal > 0 || total > 0 ? (
          <p className={`mt-1 flex items-center gap-1 text-xs font-medium ${diff > 0 ? 'text-rose-500' : diff < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
            {diff > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : diff < 0 ? <ArrowDownRight className="h-3.5 w-3.5" /> : null}
            {prevTotal === 0 ? 'Nothing last month to compare' : diff === 0 ? 'Same as last month' : `${fmt(diff)} ${diff > 0 ? 'more' : 'less'} than last month`}
          </p>
        ) : (
          <p className="mt-1 text-xs text-slate-400">Nothing logged this month yet</p>
        )}
        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-slate-100">
          {total > 0 && (
            <>
              <div className="bg-slate-900" style={{ width: `${(billsTotal / total) * 100}%` }} />
              <div className="bg-slate-300" style={{ width: `${(spendingTotal / total) * 100}%` }} />
            </>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="flex items-center gap-1.5 text-slate-500"><span className="h-2 w-2 rounded-full bg-slate-900" />Bills</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">{fmt(billsTotal)}</p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-slate-500"><span className="h-2 w-2 rounded-full bg-slate-300" />Spending</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">{fmt(spendingTotal)}</p>
          </div>
        </div>
      </div>

      {/* Bills progress */}
      <div className="glass rounded-3xl p-5">
        <div className="flex items-baseline justify-between">
          <h4 className="text-sm font-semibold text-slate-800">Bills paid</h4>
          <span className="text-sm font-bold text-slate-900">{billCount > 0 ? `${paidPct}%` : '—'}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-400 motion-safe:transition-[width] motion-safe:duration-700" style={{ width: `${paidPct}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-xs text-slate-500">
          <span>{fmt(paidTotal)} paid</span>
          <span>{fmt(billsTotal - paidTotal)} to go</span>
        </div>
        {unpaid.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-zinc-100 pt-4">
            {unpaid.slice(0, 3).map(t => (
              <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${colorFor(t.category).dot}`} />
                  <span className="truncate text-slate-700">{t.name || t.category}</span>
                </span>
                <span className="shrink-0 font-medium text-slate-800">{fmt(t.amount)}</span>
              </li>
            ))}
            {unpaid.length > 3 && <li className="text-xs text-slate-400">+ {unpaid.length - 3} more unpaid</li>}
          </ul>
        )}
        {billCount > 0 && unpaid.length === 0 && <p className="mt-4 text-xs font-medium text-emerald-600">Every bill is paid.</p>}
      </div>

      {/* Top categories */}
      {categories.length > 0 && (
        <div className="glass rounded-3xl p-5">
          <h4 className="text-sm font-semibold text-slate-800">Top categories</h4>
          <ul className="mt-4 space-y-3.5">
            {categories.slice(0, 5).map(([name, value]) => (
              <li key={name}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${colorFor(name).dot}`} />
                    <span className="truncate text-slate-700">{name}</span>
                  </span>
                  <span className="shrink-0 font-medium text-slate-800">{fmt(value)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${colorFor(name).bar}`} style={{ width: `${(value / categoryMax) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Last six months */}
      <div className="glass rounded-3xl p-5">
        <h4 className="text-sm font-semibold text-slate-800">Last 6 months</h4>
        <div className="mt-4 flex items-end justify-between gap-2" style={{ height: CHART_H + 22 }}>
          {history.map((h, i) => {
            const totalH = h.bills + h.spending;
            const barH = totalH > 0 ? Math.max(4, (totalH / maxHistory) * CHART_H) : 2;
            return (
              <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1.5">
                <div
                  className={`flex w-full max-w-[34px] flex-col-reverse overflow-hidden rounded-lg ${h.current ? '' : 'opacity-60'}`}
                  style={{ height: barH }}
                  title={fmt(totalH)}
                >
                  {totalH > 0 ? (
                    <>
                      <div className="bg-slate-900" style={{ height: `${(h.bills / totalH) * 100}%` }} />
                      <div className="bg-slate-300" style={{ height: `${(h.spending / totalH) * 100}%` }} />
                    </>
                  ) : (
                    <div className="h-full bg-slate-200" />
                  )}
                </div>
                <span className={`text-[10px] ${h.current ? 'font-semibold text-slate-800' : 'text-slate-400'}`}>{h.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
