import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Banknote, IndianRupee, TrendingUp, Wifi } from 'lucide-react';
import { OPERATORS, SERVICE_CATEGORIES, TransactionRecord } from '../types/pos';
import { formatINR, getISTDateKey } from '../utils/formatters';

interface AnalyticsViewProps {
  transactions: TransactionRecord[];
  todayStats: {
    revenue: number;
    profit: number;
    online: number;
    offline: number;
    count: number;
  };
}

type TrendPeriod = 'daily' | 'weekly' | 'monthly';
type ChartKind = 'bar' | 'line';

const CATEGORY_COLORS = [
  '#4f46e5',
  '#0284c7',
  '#059669',
  '#d97706',
  '#e11d48',
  '#7c3aed',
  '#0d9488',
];

function formatCompactINR(val: number): string {
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k`;
  return `₹${val}`;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ transactions, todayStats }) => {
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>('daily');
  const [chartKind, setChartKind] = useState<ChartKind>('bar');

  // 1. Trend Data (Daily: last 14 days | Weekly: last 8 weeks | Monthly: last 6 months)
  const trendData = useMemo(() => {
    const now = new Date();

    if (trendPeriod === 'daily') {
      const buckets = new Map<string, { label: string; amount: number; profit: number }>();
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000);
        const key = getISTDateKey(d);
        const label = `${key.slice(8, 10)}/${key.slice(5, 7)}`;
        buckets.set(key, { label, amount: 0, profit: 0 });
      }
      for (const tx of transactions) {
        const key = getISTDateKey(tx.createdAt);
        const entry = buckets.get(key);
        if (entry) {
          entry.amount += tx.totalAmount;
          entry.profit += tx.totalProfit;
        }
      }
      return Array.from(buckets.values());
    }

    if (trendPeriod === 'weekly') {
      const buckets: { startKey: string; endKey: string; label: string; amount: number; profit: number }[] = [];
      for (let w = 7; w >= 0; w--) {
        const end = new Date(now.getTime() - w * 7 * 86400000);
        const start = new Date(end.getTime() - 6 * 86400000);
        const startKey = getISTDateKey(start);
        const endKey = getISTDateKey(end);
        buckets.push({
          startKey,
          endKey,
          label: `${startKey.slice(8, 10)}/${startKey.slice(5, 7)}`,
          amount: 0,
          profit: 0,
        });
      }
      for (const tx of transactions) {
        const key = getISTDateKey(tx.createdAt);
        const bucket = buckets.find((b) => key >= b.startKey && key <= b.endKey);
        if (bucket) {
          bucket.amount += tx.totalAmount;
          bucket.profit += tx.totalProfit;
        }
      }
      return buckets.map(({ label, amount, profit }) => ({ label, amount, profit }));
    }

    // Monthly (last 6 months in IST)
    const buckets = new Map<string, { label: string; amount: number; profit: number }>();
    const todayIst = getISTDateKey(now);
    const [yearStr, monthStr] = todayIst.split('-');
    const baseYear = Number(yearStr);
    const baseMonth = Number(monthStr) - 1;

    for (let m = 5; m >= 0; m--) {
      const d = new Date(Date.UTC(baseYear, baseMonth - m, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      buckets.set(key, { label, amount: 0, profit: 0 });
    }
    for (const tx of transactions) {
      const monthKey = getISTDateKey(tx.createdAt).slice(0, 7);
      const entry = buckets.get(monthKey);
      if (entry) {
        entry.amount += tx.totalAmount;
        entry.profit += tx.totalProfit;
      }
    }
    return Array.from(buckets.values());
  }, [transactions, trendPeriod]);

  // 2. Category-Wise Breakdown (Revenue & Count across all 7 categories)
  const categoryData = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number; profit: number }>();
    for (const cat of SERVICE_CATEGORIES) {
      map.set(cat, { name: cat, value: 0, count: 0, profit: 0 });
    }
    for (const tx of transactions) {
      for (const item of tx.items) {
        const entry = map.get(item.category);
        if (entry) {
          entry.value += item.amount;
          entry.count += 1;
          entry.profit += item.profit;
        }
      }
    }
    return Array.from(map.values()).filter((d) => d.value > 0 || d.count > 0);
  }, [transactions]);

  // 3. Online vs. Offline Split
  const paymentSplitData = useMemo(() => {
    let online = 0;
    let offline = 0;
    for (const tx of transactions) {
      online += tx.onlineTotal;
      offline += tx.offlineTotal;
    }
    return [
      { name: 'Online (UPI)', value: online, color: '#0284c7' },
      { name: 'Offline (Cash)', value: offline, color: '#d97706' },
    ].filter((d) => d.value > 0);
  }, [transactions]);

  // 4. Operator & Bank Service Performance (Horizontal Bar Chart)
  const performanceData = useMemo(() => {
    const opTotals = new Map<string, { name: string; volume: number; profit: number; count: number }>();
    for (const op of OPERATORS) {
      opTotals.set(op, { name: op, volume: 0, profit: 0, count: 0 });
    }
    const bankServices = ['AEPS', 'New Account Opening', 'Money Transfer'];
    for (const bs of bankServices) {
      opTotals.set(bs, { name: bs, volume: 0, profit: 0, count: 0 });
    }

    for (const tx of transactions) {
      for (const item of tx.items) {
        if (item.operator && opTotals.has(item.operator)) {
          const entry = opTotals.get(item.operator)!;
          entry.volume += item.amount;
          entry.profit += item.profit;
          entry.count += 1;
        }
        if (item.category === 'Bank Services' && item.subCategory && opTotals.has(item.subCategory)) {
          const entry = opTotals.get(item.subCategory)!;
          entry.volume += item.amount;
          entry.profit += item.profit;
          entry.count += 1;
        }
      }
    }

    return Array.from(opTotals.values());
  }, [transactions]);

  const allTimeVolume = useMemo(
    () => transactions.reduce((s, t) => s + t.totalAmount, 0),
    [transactions]
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Analytics Dashboard</h2>
        <p className="text-xs text-slate-500">
          Daily KPIs, revenue vs. profit trends, category share &amp; operator performance
        </p>
      </div>

      {/* Daily KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Today&apos;s Volume
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {formatINR(todayStats.revenue)}
            </p>
            <p className="text-xs text-slate-400 mt-1">{todayStats.count} transactions today</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-emerald-200 shadow-sm flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Today&apos;s Profit
            </p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">
              {formatINR(todayStats.profit)}
            </p>
            <p className="text-xs text-emerald-600/70 mt-1">Net earnings today</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-sky-200 shadow-sm flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Today&apos;s Online
            </p>
            <p className="text-2xl font-extrabold text-sky-700 mt-1">
              {formatINR(todayStats.online)}
            </p>
            <p className="text-xs text-sky-600/70 mt-1">UPI &amp; digital</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Wifi className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-amber-200 shadow-sm flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
              Today&apos;s Offline (Cash)
            </p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1">
              {formatINR(todayStats.offline)}
            </p>
            <p className="text-xs text-amber-600/70 mt-1">Cash drawer</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Banknote className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Chart 1: Daily / Weekly / Monthly Trend */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Total Amount vs. Profit Trend
            </h3>
            <p className="text-xs text-slate-500">
              All-time processed volume: {formatINR(allTimeVolume)}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(['daily', 'weekly', 'monthly'] as TrendPeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTrendPeriod(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                    trendPeriod === p ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(['bar', 'line'] as ChartKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setChartKind(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                    chartKind === k ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartKind === 'bar' ? (
              <BarChart data={trendData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} width={56} />
                <Tooltip
                  formatter={(value, name) => [formatINR(Number(value ?? 0)), String(name ?? '')]}
                  contentStyle={{ borderRadius: '14px', borderColor: '#e2e8f0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="amount" name="Total Amount (₹)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="profit" name="Profit (₹)" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            ) : (
              <LineChart data={trendData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} width={56} />
                <Tooltip
                  formatter={(value, name) => [formatINR(Number(value ?? 0)), String(name ?? '')]}
                  contentStyle={{ borderRadius: '14px', borderColor: '#e2e8f0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="amount"
                  name="Total Amount (₹)"
                  stroke="#4f46e5"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="profit"
                  name="Profit (₹)"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Charts 2 & 3: Category-Wise Breakdown & Online vs Offline Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-base font-bold text-slate-900">Category-Wise Breakdown</h3>
          <p className="text-xs text-slate-500 mb-3">Revenue &amp; item count across all 7 categories</p>

          {categoryData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No category transactions yet
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatINR(Number(val ?? 0))}
                      contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2">
                {categoryData.map((cat, idx) => (
                  <div key={cat.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                      />
                      <span className="font-semibold text-slate-700 truncate">{cat.name}</span>
                      <span className="text-slate-400">({cat.count})</span>
                    </div>
                    <span className="font-bold text-slate-900 shrink-0">{formatINR(cat.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-base font-bold text-slate-900">Online vs. Offline Split</h3>
          <p className="text-xs text-slate-500 mb-3">Digital UPI vs. physical cash flow</p>

          {paymentSplitData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No payment data recorded yet
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentSplitData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={4}
                    >
                      {paymentSplitData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatINR(Number(val ?? 0))}
                      contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-3">
                {paymentSplitData.map((item) => {
                  const total = paymentSplitData.reduce((s, x) => s + x.value, 0);
                  const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
                  return (
                    <div key={item.name} className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.name}
                        </span>
                        <span className="text-xs font-extrabold text-slate-500">{pct}%</span>
                      </div>
                      <p className="text-lg font-extrabold text-slate-900 mt-1">
                        {formatINR(item.value)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Chart 4: Operator & Bank Services Horizontal Bar Chart */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Operator &amp; Bank Service Performance
          </h3>
          <p className="text-xs text-slate-500">
            Volume (₹) across Airtel, JIO, VI, BSNL and AEPS / New Account / Money Transfer
          </p>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={performanceData}
              layout="vertical"
              margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis
                type="category"
                dataKey="name"
                width={135}
                tick={{ fontSize: 12, fontWeight: 600, fill: '#334155' }}
              />
              <Tooltip
                formatter={(val, name) => [formatINR(Number(val ?? 0)), String(name ?? '')]}
                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="volume" name="Volume (₹)" fill="#0284c7" radius={[0, 6, 6, 0]} />
              <Bar dataKey="profit" name="Profit (₹)" fill="#10b981" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};
