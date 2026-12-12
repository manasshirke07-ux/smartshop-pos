import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Banknote,
  Calendar,
  Download,
  Eye,
  Filter,
  Receipt,
  Search,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  DatePreset,
  PRODUCT_CATEGORIES,
  PaymentMode,
  SERVICE_CATEGORIES,
  ServiceCategory,
  SortOption,
  TransactionItemRecord,
  TransactionRecord,
} from '../types/pos';
import { exportTransactionsToCsv } from '../utils/csvExport';
import { formatINR, formatISTDateTime, getISTDateKey } from '../utils/formatters';

interface HistoryViewProps {
  transactions: TransactionRecord[];
  onDeleteTransaction: (id: string) => Promise<void>;
}

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last7days', label: 'Last 7 Days' },
  { id: 'thisMonth', label: 'This Month' },
  { id: 'custom', label: 'Custom Range' },
  { id: 'all', label: 'All Time' },
];

const SUB_CATEGORY_OPTIONS = [
  'All',
  'Airtel',
  'JIO',
  'VI',
  'BSNL',
  'LightBill',
  'AEPS',
  'New Account Opening',
  'Money Transfer',
  'Fino',
  ...PRODUCT_CATEGORIES,
];

function getIstOffsetDateKey(daysAgo: number): string {
  const date = new Date(Date.now() - daysAgo * 86400000);
  return getISTDateKey(date);
}

function itemMatchesSubFilter(item: TransactionItemRecord, subFilter: string): boolean {
  if (subFilter === 'All') return true;
  const targets = [
    item.operator,
    item.oldOperator,
    item.newOperator,
    item.subCategory,
    item.bankName,
    item.aepsType,
    item.detailsLabel,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  return targets.some((t) => t.includes(subFilter.toLowerCase()));
}

function itemMatchesSearch(item: TransactionItemRecord, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return [
    item.category,
    item.subCategory,
    item.operator,
    item.oldOperator,
    item.newOperator,
    item.mobileNumber,
    item.billNumber,
    item.productCategory,
    item.productName,
    item.bankName,
    item.aepsType,
    item.atmCard,
    item.transferType,
    item.detailsLabel,
  ]
    .filter(Boolean)
    .some((val) => String(val).toLowerCase().includes(q));
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  transactions,
  onDeleteTransaction,
}) => {
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ServiceCategory>('All');
  const [subFilter, setSubFilter] = useState<string>('All');
  const [paymentFilter, setPaymentFilter] = useState<'All' | PaymentMode>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOption, setSortOption] = useState<SortOption>('newest');

  const [selectedReceipt, setSelectedReceipt] = useState<TransactionRecord | null>(null);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<TransactionRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const hasItemLevelFilter =
    categoryFilter !== 'All' ||
    subFilter !== 'All' ||
    paymentFilter !== 'All' ||
    searchQuery.trim() !== '';

  const filteredData = useMemo(() => {
    const todayKey = getIstOffsetDateKey(0);
    const yesterdayKey = getIstOffsetDateKey(1);
    const sevenDaysAgoKey = getIstOffsetDateKey(6);
    const monthPrefix = todayKey.slice(0, 7); // YYYY-MM in IST

    const trimmedSearch = searchQuery.trim().toLowerCase();

    const matched: { tx: TransactionRecord; matchingItems: TransactionItemRecord[] }[] = [];

    for (const tx of transactions) {
      const txDayKey = getISTDateKey(tx.createdAt);

      // Date filter
      if (datePreset === 'today' && txDayKey !== todayKey) continue;
      if (datePreset === 'yesterday' && txDayKey !== yesterdayKey) continue;
      if (datePreset === 'last7days' && (txDayKey < sevenDaysAgoKey || txDayKey > todayKey)) {
        continue;
      }
      if (datePreset === 'thisMonth' && !txDayKey.startsWith(monthPrefix)) continue;
      if (datePreset === 'custom') {
        if (customStart && txDayKey < customStart) continue;
        if (customEnd && txDayKey > customEnd) continue;
      }

      // Item-level filters
      const matchingItems = tx.items.filter((item) => {
        if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
        if (!itemMatchesSubFilter(item, subFilter)) return false;
        if (paymentFilter !== 'All' && item.paymentMode !== paymentFilter) return false;
        if (trimmedSearch) {
          const idMatches = tx.id.toLowerCase().includes(trimmedSearch);
          if (!idMatches && !itemMatchesSearch(item, trimmedSearch)) return false;
        }
        return true;
      });

      if (matchingItems.length === 0) continue;
      matched.push({ tx, matchingItems });
    }

    // Sorting
    matched.sort((a, b) => {
      switch (sortOption) {
        case 'oldest':
          return new Date(a.tx.createdAt).getTime() - new Date(b.tx.createdAt).getTime();
        case 'amountDesc':
          return b.tx.totalAmount - a.tx.totalAmount;
        case 'amountAsc':
          return a.tx.totalAmount - b.tx.totalAmount;
        case 'profitDesc':
          return b.tx.totalProfit - a.tx.totalProfit;
        case 'profitAsc':
          return a.tx.totalProfit - b.tx.totalProfit;
        case 'newest':
        default:
          return new Date(b.tx.createdAt).getTime() - new Date(a.tx.createdAt).getTime();
      }
    });

    return matched;
  }, [
    transactions,
    datePreset,
    customStart,
    customEnd,
    categoryFilter,
    subFilter,
    paymentFilter,
    searchQuery,
    sortOption,
  ]);

  const summary = useMemo(() => {
    let totalCollected = 0;
    let onlineTotal = 0;
    let offlineTotal = 0;
    let totalProfit = 0;

    for (const { tx, matchingItems } of filteredData) {
      const itemsToSum = hasItemLevelFilter ? matchingItems : tx.items;
      for (const item of itemsToSum) {
        totalCollected += item.amount;
        totalProfit += item.profit;
        if (item.paymentMode === 'Online') onlineTotal += item.amount;
        else offlineTotal += item.amount;
      }
    }

    return {
      count: filteredData.length,
      totalCollected,
      onlineTotal,
      offlineTotal,
      totalProfit,
    };
  }, [filteredData, hasItemLevelFilter]);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTx || isDeleting) return;
    setIsDeleting(true);
    try {
      await onDeleteTransaction(confirmDeleteTx.id);
      if (selectedReceipt?.id === confirmDeleteTx.id) {
        setSelectedReceipt(null);
      }
      setConfirmDeleteTx(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const resetAllFilters = () => {
    setDatePreset('all');
    setCustomStart('');
    setCustomEnd('');
    setCategoryFilter('All');
    setSubFilter('All');
    setPaymentFilter('All');
    setSearchQuery('');
    setSortOption('newest');
  };

  return (
    <div className="space-y-4">
      {/* Page Header & Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Transaction History</h2>
          <p className="text-xs text-slate-500">
            Filter, search, inspect receipts &amp; export financial records (IST)
          </p>
        </div>

        <button
          type="button"
          disabled={filteredData.length === 0}
          onClick={() => exportTransactionsToCsv(filteredData.map((d) => d.tx))}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm shadow-sm transition-colors"
        >
          <Download className="w-4 h-4" />
          Export CSV / Excel ({filteredData.length})
        </button>
      </div>

      {/* Live Filtered Summary Bar */}
      <section
        aria-label="Filtered Summary"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
      >
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Transactions
          </p>
          <p className="text-lg font-extrabold text-slate-900 mt-0.5">{summary.count}</p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Money Collected
          </p>
          <p className="text-lg font-extrabold text-indigo-700 mt-0.5">
            {formatINR(summary.totalCollected)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-sky-200 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
            Online Total
          </p>
          <p className="text-lg font-extrabold text-sky-700 mt-0.5">
            {formatINR(summary.onlineTotal)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-amber-200 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
            Offline Cash Total
          </p>
          <p className="text-lg font-extrabold text-amber-700 mt-0.5">
            {formatINR(summary.offlineTotal)}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl p-3.5 border border-emerald-200 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Profit Earned
          </p>
          <p className="text-lg font-extrabold text-emerald-600 mt-0.5">
            {formatINR(summary.totalProfit)}
          </p>
        </div>
      </section>

      {/* Filters & Search Card */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        {/* Quick Date Presets */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Calendar className="w-4 h-4 text-indigo-600" />
            Date Range
          </div>
          {hasItemLevelFilter || datePreset !== 'all' ? (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Reset All Filters
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {DATE_PRESETS.map((preset) => {
            const active = datePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setDatePreset(preset.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {datePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">From Date</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">To Date</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium"
              />
            </div>
          </div>
        )}

        {/* Search + Category + Sub-Category + Payment + Sort */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Product, Operator, Bank Service..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 outline-none text-sm font-medium"
            />
          </div>

          <div className="lg:col-span-2">
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Filter by Category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'All' | ServiceCategory)}
                className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-500"
              >
                <option value="All">All Categories</option>
                {SERVICE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by Sub-Category or Operator"
              value={subFilter}
              onChange={(e) => setSubFilter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              {SUB_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'All' ? 'All Operators / Sub' : opt}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by Payment Mode"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as 'All' | PaymentMode)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="All">All Payments</option>
              <option value="Online">Online Only</option>
              <option value="Offline">Offline (Cash) Only</option>
            </select>
          </div>

          <div className="lg:col-span-2 relative">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Sort Transactions"
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as SortOption)}
              className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="amountDesc">Amount: High → Low</option>
              <option value="amountAsc">Amount: Low → High</option>
              <option value="profitDesc">Profit: High → Low</option>
              <option value="profitAsc">Profit: Low → High</option>
            </select>
          </div>
        </div>
      </section>

      {/* Transactions List */}
      {filteredData.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
          <Receipt className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-base font-bold text-slate-700">No matching transactions found</p>
          <p className="text-xs text-slate-500 mt-1">
            Try changing your date range or filters, or record a new bill on the Counter page.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredData.map(({ tx, matchingItems }) => (
            <article
              key={tx.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 hover:border-indigo-200 transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                    {formatISTDateTime(tx.createdAt)}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                      tx.paymentSummary === 'Online'
                        ? 'bg-sky-100 text-sky-800'
                        : tx.paymentSummary === 'Offline'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-purple-100 text-purple-800'
                    }`}
                  >
                    {tx.paymentSummary === 'Online' && <Wifi className="w-3 h-3" />}
                    {tx.paymentSummary === 'Offline' && <Banknote className="w-3 h-3" />}
                    {tx.paymentSummary}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedReceipt(tx)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTx(tx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition-colors"
                    aria-label="Delete transaction"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Items inside this transaction */}
              <div className="py-3 space-y-2">
                {(hasItemLevelFilter ? matchingItems : tx.items).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 text-sm bg-slate-50/80 px-3 py-2 rounded-xl"
                  >
                    <div className="min-w-0 flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-indigo-700 text-xs">{item.category}</span>
                      <span className="text-slate-300">•</span>
                      <span className="font-semibold text-slate-800 truncate">
                        {item.detailsLabel}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          item.paymentMode === 'Online'
                            ? 'bg-sky-100 text-sky-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.paymentMode}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="font-bold text-slate-900">{formatINR(item.amount)}</span>
                      <span className="block text-[11px] text-emerald-600 font-semibold">
                        +{formatINR(item.profit)} profit
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer metrics */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <span className="text-slate-400">Bill Total: </span>
                  <span className="font-extrabold text-slate-900">{formatINR(tx.totalAmount)}</span>
                </div>
                <div>
                  <span className="text-slate-400">Given: </span>
                  <span className="font-bold text-slate-700">{formatINR(tx.customerGiven)}</span>
                </div>
                <div>
                  <span className="text-slate-400">Returned: </span>
                  <span className="font-bold text-slate-700">{formatINR(tx.amountReturned)}</span>
                </div>
                <div className="sm:text-right">
                  <span className="text-slate-400">Total Profit: </span>
                  <span className="font-extrabold text-emerald-600">
                    {formatINR(tx.totalProfit)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Receipt Detail Modal */}
      {selectedReceipt && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden animate-pop">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Transaction Receipt</h3>
                <p className="text-xs text-slate-400">{formatISTDateTime(selectedReceipt.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="text-[11px] font-mono text-slate-400 break-all">
                ID: {selectedReceipt.id}
              </div>

              <div className="space-y-2">
                {selectedReceipt.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-indigo-700">{item.category}</p>
                      <p className="text-sm font-bold text-slate-900">{item.detailsLabel}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Mode: {item.paymentMode} • Profit: {formatINR(item.profit)}
                      </p>
                    </div>
                    <p className="text-sm font-extrabold text-slate-900">
                      {formatINR(item.amount)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-slate-100 p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Online Total</span>
                  <span className="font-bold text-sky-700">
                    {formatINR(selectedReceipt.onlineTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Offline (Cash) Total</span>
                  <span className="font-bold text-amber-700">
                    {formatINR(selectedReceipt.offlineTotal)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-extrabold">
                  <span>Grand Total</span>
                  <span>{formatINR(selectedReceipt.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Customer Given</span>
                  <span className="font-bold">{formatINR(selectedReceipt.customerGiven)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Amount Returned</span>
                  <span className="font-bold">{formatINR(selectedReceipt.amountReturned)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 pt-1 border-t border-slate-200">
                  <span className="font-semibold">Total Profit Earned</span>
                  <span className="font-extrabold">{formatINR(selectedReceipt.totalProfit)}</span>
                </div>
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="w-full py-3 rounded-xl bg-slate-900 text-white font-bold text-sm"
              >
                Close Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteTx && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 animate-pop">
            <h3 className="text-lg font-extrabold text-slate-900">Delete Transaction?</h3>
            <p className="text-sm text-slate-600">
              This will permanently remove the bill of{' '}
              <span className="font-bold text-slate-900">
                {formatINR(confirmDeleteTx.totalAmount)}
              </span>{' '}
              recorded on {formatISTDateTime(confirmDeleteTx.createdAt)}.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteTx(null)}
                className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
              >
                {isDeleting ? 'Deleting...' : 'Delete Entry'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
