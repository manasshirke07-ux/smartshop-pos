import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Loader2,
  ReceiptText,
  ShoppingCart,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { CartItem } from '../types/pos';
import {
  calculateCartSettlement,
  isAepsWithdrawalItem,
} from '../services/transactionService';
import { formatINR } from '../utils/formatters';

interface CustomerCartProps {
  cart: CartItem[];
  onRemoveItem: (itemId: string) => void;
  onClearCart: () => void;
  onCompleteTransaction: (customerGiven: number) => Promise<void>;
  isSubmitting: boolean;
}

const CASH_CHIPS = [100, 200, 500];

export const CustomerCart: React.FC<CustomerCartProps> = ({
  cart,
  onRemoveItem,
  onClearCart,
  onCompleteTransaction,
  isSubmitting,
}) => {
  const [customerGivenInput, setCustomerGivenInput] = useState<string>('');

  const {
    totalAmount,
    onlineTotal,
    offlineTotal,
    totalProfit,
    withdrawalReturnTotal,
    moneyTransferPrincipalTotal,
    payableTotal,
    netBalance,
  } = calculateCartSettlement(cart);

  // Reset customer given when cart becomes empty
  useEffect(() => {
    if (cart.length === 0) {
      setCustomerGivenInput('');
    }
  }, [cart.length]);

  const parsedGiven = customerGivenInput.trim() === '' ? 0 : parseFloat(customerGivenInput);
  const validGiven = Number.isFinite(parsedGiven) && parsedGiven >= 0 ? parsedGiven : 0;
  const difference = Math.round((validGiven - netBalance) * 100) / 100;
  const isSufficient = cart.length > 0 && validGiven >= netBalance;

  const handleQuickAddChip = (amount: number) => {
    const next = validGiven + amount;
    setCustomerGivenInput(String(next));
  };

  const handleExactAmount = () => {
    if (netBalance <= 0) return;
    setCustomerGivenInput(String(netBalance));
  };

  const handleSubmitComplete = async () => {
    if (!isSufficient || isSubmitting) return;
    await onCompleteTransaction(validGiven);
    setCustomerGivenInput('');
  };

  return (
    <section className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <ShoppingCart className="w-5 h-5 text-indigo-400" />
          <div>
            <h2 className="font-bold text-base leading-tight">Customer Bill &amp; Change</h2>
            <p className="text-[11px] text-slate-400">
              {cart.length} {cart.length === 1 ? 'service' : 'services'} queued
            </p>
          </div>
        </div>

        {cart.length > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            className="text-xs font-semibold text-rose-300 hover:text-rose-200 flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </div>

      {/* Itemized Cart List */}
      <div className="p-4 sm:p-5 space-y-4">
        {cart.length === 0 ? (
          <div className="py-10 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/70">
            <ReceiptText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">Customer bill is empty</p>
            <p className="text-xs text-slate-400 mt-1 px-4">
              Add one or more services from the left panel to build a single customer bill.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {cart.map((item) => {
              const isWithdrawal = isAepsWithdrawalItem(item);
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-2xl border animate-pop ${
                    isWithdrawal
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[11px] font-bold">
                        {item.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 ${
                          item.paymentMode === 'Online'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.paymentMode === 'Online' ? (
                          <Wifi className="w-3 h-3" />
                        ) : (
                          <Banknote className="w-3 h-3" />
                        )}
                        {item.paymentMode}
                      </span>
                      {isWithdrawal && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                          Return to Customer
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                      {item.detailsLabel}
                    </p>
                    <p className="text-[11px] text-emerald-600 font-semibold">
                      {isWithdrawal && item.extraCharge
                        ? `Charge: +${formatINR(item.extraCharge)} • Profit: ${formatINR(item.profit)}`
                        : `Profit: ${formatINR(item.profit)}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-base font-extrabold ${
                        isWithdrawal ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {isWithdrawal ? `−${formatINR(item.amount)}` : formatINR(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${item.detailsLabel}`}
                      className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-600 text-slate-400 flex items-center justify-center transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Totals Breakdown */}
        <div className="rounded-2xl bg-slate-950 text-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-sky-400" /> Online Total
            </span>
            <span className="font-bold text-sky-300">{formatINR(onlineTotal)}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Banknote className="w-3.5 h-3.5 text-amber-400" /> Offline (Cash) Total
            </span>
            <span className="font-bold text-amber-300">{formatINR(offlineTotal)}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Estimated Profit</span>
            <span className="font-bold text-emerald-400">{formatINR(totalProfit)}</span>
          </div>
          {withdrawalReturnTotal > 0 ? (
            <>
              <div className="flex items-center justify-between text-xs text-slate-300 pt-1 border-t border-slate-800/70">
                <span>AEPS Withdrawal Return</span>
                <span className="font-bold text-emerald-300">
                  −{formatINR(withdrawalReturnTotal)}
                </span>
              </div>
              {moneyTransferPrincipalTotal > 0 && (
                <div className="flex items-center justify-between text-xs text-amber-300">
                  <span>Withdrawal − Money Transferred</span>
                  <span className="font-bold">
                    {formatINR(withdrawalReturnTotal)} − {formatINR(moneyTransferPrincipalTotal)} ={' '}
                    {formatINR(withdrawalReturnTotal - moneyTransferPrincipalTotal)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Charges &amp; Other Services</span>
                <span className="font-bold text-white">+{formatINR(payableTotal)}</span>
              </div>
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-200">
                  {netBalance <= 0 ? 'Net Return to Customer' : 'Net Payable by Customer'}
                </span>
                <span
                  className={`text-2xl font-extrabold tracking-tight ${
                    netBalance <= 0 ? 'text-emerald-400' : 'text-white'
                  }`}
                >
                  {formatINR(Math.abs(netBalance))}
                </span>
              </div>
            </>
          ) : (
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-200">Grand Total</span>
              <span className="text-2xl font-extrabold tracking-tight">
                {formatINR(totalAmount)}
              </span>
            </div>
          )}
        </div>

        {/* Customer Amount & Change Calculator */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <label
              htmlFor="customer-given-input"
              className="text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Amount Given by Customer (₹)
            </label>
            {customerGivenInput && (
              <button
                type="button"
                onClick={() => setCustomerGivenInput('')}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Clear
              </button>
            )}
          </div>

          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-lg">
              ₹
            </span>
            <input
              id="customer-given-input"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              disabled={cart.length === 0}
              value={customerGivenInput}
              onChange={(e) => setCustomerGivenInput(e.target.value)}
              placeholder={
                netBalance <= 0 && cart.length > 0
                  ? 'Optional extra cash received (₹0 needed)'
                  : 'Enter cash / amount received'
              }
              className="w-full pl-9 pr-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-lg font-bold text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>

          {/* Quick-Fill Denomination Chips & Exact Amount */}
          <div className="flex flex-wrap gap-2">
            {CASH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={cart.length === 0}
                onClick={() => handleQuickAddChip(chip)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-indigo-50 active:bg-indigo-100 border border-slate-200 text-slate-800 font-bold text-xs transition-colors disabled:opacity-40"
              >
                +₹{chip}
              </button>
            ))}
            <button
              type="button"
              disabled={cart.length === 0 || netBalance <= 0}
              onClick={handleExactAmount}
              className="ml-auto px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-xs transition-colors disabled:opacity-40"
            >
              Exact Amount
            </button>
          </div>

          {/* Change / Remaining Due Banner */}
          {cart.length > 0 && (
            <div
              className={`p-4 rounded-2xl border-2 transition-all ${
                difference < 0
                  ? 'bg-rose-50 border-rose-300 text-rose-800'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-900'
              }`}
            >
              {difference < 0 ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-rose-700">
                        Remaining Due
                      </p>
                      <p className="text-[11px] text-rose-600">Collect full amount before completing</p>
                    </div>
                  </div>
                  <span className="text-2xl font-extrabold text-rose-700">
                    {formatINR(Math.abs(difference))}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Amount to Return
                      </p>
                      <p className="text-[11px] text-emerald-600">Hand over change to customer</p>
                    </div>
                  </div>
                  <span className="text-2xl font-extrabold text-emerald-700">
                    {formatINR(difference)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Complete Transaction CTA */}
          <button
            type="button"
            disabled={!isSufficient || isSubmitting}
            onClick={handleSubmitComplete}
            className="w-full py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none text-white font-extrabold text-base shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all min-h-[56px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Saving Transaction...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5" />
                Returned / Complete Transaction
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
