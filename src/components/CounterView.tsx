import React, { useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Banknote,
  Check,
  CreditCard,
  Landmark,
  Package,
  Plus,
  Receipt,
  Signal,
  Smartphone,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  AepsType,
  AtmOption,
  BANK_SUB_CATEGORIES,
  BankName,
  BankSubCategory,
  CartItem,
  NEW_ACCOUNT_FEES,
  OPERATORS,
  Operator,
  PRODUCT_CATEGORIES,
  PaymentMode,
  ProductCategory,
  SERVICE_CATEGORIES,
  ServiceCategory,
  TransferType,
} from '../types/pos';
import {
  buildItemDetailsLabel,
  calculateAepsExtraCharge,
  formatINR,
  generateUuid,
} from '../utils/formatters';
import {
  calculateCartSettlement,
  isAepsWithdrawalItem,
  isMoneyTransferItem,
} from '../services/transactionService';
import { CustomerCart } from './CustomerCart';

interface CounterViewProps {
  cart: CartItem[];
  onAddToCart: (item: CartItem) => void;
  onRemoveFromCart: (itemId: string) => void;
  onClearCart: () => void;
  onCompleteTransaction: (customerGiven: number) => Promise<void>;
  isSubmitting: boolean;
  todayStats: {
    revenue: number;
    profit: number;
    online: number;
    offline: number;
    count: number;
  };
}

const CATEGORY_ICONS: Record<ServiceCategory, React.ComponentType<{ className?: string }>> = {
  Recharge: Smartphone,
  'New SIM': Signal,
  Simax: Sparkles,
  'Port SIM Card': ArrowRightLeft,
  Bill: Zap,
  Product: Package,
  'Bank Services': Landmark,
};

const OPERATOR_STYLES: Record<Operator, string> = {
  Airtel: 'border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100',
  JIO: 'border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100',
  VI: 'border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100',
  BSNL: 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100',
};

const OPERATOR_ACTIVE: Record<Operator, string> = {
  Airtel: 'border-red-600 bg-red-600 text-white shadow-md shadow-red-600/20',
  JIO: 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/20',
  VI: 'border-amber-500 bg-amber-500 text-white shadow-md shadow-amber-500/20',
  BSNL: 'border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/20',
};

export const CounterView: React.FC<CounterViewProps> = ({
  cart,
  onAddToCart,
  onRemoveFromCart,
  onClearCart,
  onCompleteTransaction,
  isSubmitting,
  todayStats,
}) => {
  const cartSectionRef = useRef<HTMLDivElement | null>(null);

  // Selected category & dynamic fields
  const [category, setCategory] = useState<ServiceCategory>('Recharge');
  const [operator, setOperator] = useState<Operator | null>(null);
  const [oldOperator, setOldOperator] = useState<Operator | null>(null);
  const [newOperator, setNewOperator] = useState<Operator | null>(null);
  const [mobileNumber, setMobileNumber] = useState<string>('');
  const [billSubCategory] = useState<string>('LightBill');
  const [billNumber, setBillNumber] = useState<string>('');
  const [productCategory, setProductCategory] = useState<ProductCategory | null>(null);
  const [productName, setProductName] = useState<string>('');

  // Bank Services state
  const [bankSubCategory, setBankSubCategory] = useState<BankSubCategory>('AEPS');
  const [aepsType, setAepsType] = useState<AepsType | null>(null);
  const [moneyTransferIncluded, setMoneyTransferIncluded] = useState<boolean | null>(null);
  const [bankName, setBankName] = useState<BankName | null>(null);
  const [atmCard, setAtmCard] = useState<AtmOption | null>(null);
  const [transferType, setTransferType] = useState<TransferType | null>(null);
  const [mtRedirectNotice, setMtRedirectNotice] = useState<string>('');

  // Per-item common fields
  const [amountInput, setAmountInput] = useState<string>('');
  const [profitInput, setProfitInput] = useState<string>('');
  const [profitManuallyEdited, setProfitManuallyEdited] = useState<boolean>(false);
  const [paymentMode, setPaymentMode] = useState<PaymentMode | null>(null);
  const [formError, setFormError] = useState<string>('');

  const isAepsActive = category === 'Bank Services' && bankSubCategory === 'AEPS';
  const isMoneyTransferActive =
    category === 'Bank Services' && bankSubCategory === 'Money Transfer';
  const hasSlabCharge = isAepsActive || isMoneyTransferActive;
  const parsedAmountPreview = parseFloat(amountInput);
  const aepsExtraCharge =
    hasSlabCharge && Number.isFinite(parsedAmountPreview) && parsedAmountPreview > 0
      ? calculateAepsExtraCharge(parsedAmountPreview)
      : 0;

  // Find unpaired AEPS Withdrawal (MT: Yes) in cart for live Withdrawal - Transfer preview
  const unpairedWithdrawal = (() => {
    const mtCount = cart.filter((i) => isMoneyTransferItem(i)).length;
    const mtWithdrawals = cart.filter(
      (i) => isAepsWithdrawalItem(i) && i.moneyTransferIncluded
    );
    return mtWithdrawals.length > mtCount ? mtWithdrawals[mtCount] : null;
  })();

  const resetFormFields = () => {
    setOperator(null);
    setOldOperator(null);
    setNewOperator(null);
    setMobileNumber('');
    setBillNumber('');
    setProductCategory(null);
    setProductName('');
    setAepsType(null);
    setMoneyTransferIncluded(null);
    setBankName(null);
    setAtmCard(null);
    setTransferType(null);
    setMtRedirectNotice('');
    setAmountInput('');
    setProfitInput('');
    setProfitManuallyEdited(false);
    setPaymentMode(null);
    setFormError('');
  };

  const handleCategoryChange = (next: ServiceCategory) => {
    setCategory(next);
    setFormError('');
    setOperator(null);
    setOldOperator(null);
    setNewOperator(null);
    setMobileNumber('');
    setBillNumber('');
    setProductCategory(null);
    setProductName('');
    setAepsType(null);
    setMoneyTransferIncluded(null);
    setBankName(null);
    setAtmCard(null);
    setTransferType(null);
    setMtRedirectNotice('');
    setProfitManuallyEdited(false);
    if (
      next === 'Bank Services' &&
      (bankSubCategory === 'AEPS' || bankSubCategory === 'Money Transfer')
    ) {
      const num = parseFloat(amountInput);
      const charge = Number.isFinite(num) && num > 0 ? calculateAepsExtraCharge(num) : 0;
      setProfitInput(charge > 0 ? String(charge) : '');
    } else {
      setProfitInput('');
    }
  };

  const handleSelectOldOperator = (op: Operator) => {
    setFormError('');
    setOldOperator(op);
    if (newOperator === op) {
      setNewOperator(null);
    }
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const parsedAmount = parseFloat(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid Amount (₹) greater than 0.');
      return;
    }

    const parsedProfit =
      profitInput.trim() === '' ? (hasSlabCharge ? aepsExtraCharge : 0) : parseFloat(profitInput);
    if (!Number.isFinite(parsedProfit) || parsedProfit < 0) {
      setFormError('Profit / Commission (₹) cannot be negative.');
      return;
    }

    if (!paymentMode) {
      setFormError('Please select Payment Mode: Online or Offline (Cash).');
      return;
    }

    let draft: Omit<CartItem, 'id' | 'detailsLabel'> = {
      category,
      amount: Math.round(parsedAmount * 100) / 100,
      profit: Math.round(parsedProfit * 100) / 100,
      paymentMode,
    };

    let shouldRedirectToMoneyTransfer = false;

    if (category === 'Recharge' || category === 'New SIM' || category === 'Simax') {
      if (!operator) {
        setFormError(`Please choose an Operator for ${category}.`);
        return;
      }
      draft.operator = operator;
      if ((category === 'Recharge' || category === 'New SIM') && mobileNumber.trim()) {
        draft.mobileNumber = mobileNumber.trim();
      }
    } else if (category === 'Port SIM Card') {
      if (!oldOperator || !newOperator) {
        setFormError('Please select both Old SIM and New SIM operators.');
        return;
      }
      if (oldOperator === newOperator) {
        setFormError('New SIM operator must be different from Old SIM operator.');
        return;
      }
      draft.oldOperator = oldOperator;
      draft.newOperator = newOperator;
      draft.operator = newOperator;
    } else if (category === 'Bill') {
      const trimmedBill = billNumber.trim();
      if (!trimmedBill) {
        setFormError('Please enter the Bill Number.');
        return;
      }
      draft.subCategory = billSubCategory;
      draft.billNumber = trimmedBill;
    } else if (category === 'Product') {
      if (!productCategory) {
        setFormError('Please select a Product Category.');
        return;
      }
      draft.productCategory = productCategory;
      const trimmedName = productName.trim();
      if (trimmedName) {
        draft.productName = trimmedName;
      }
    } else if (category === 'Bank Services') {
      draft.subCategory = bankSubCategory;
      if (bankSubCategory === 'AEPS') {
        if (!aepsType) {
          setFormError('Please select Deposit or Withdrawal for AEPS.');
          return;
        }
        draft.aepsType = aepsType;
        draft.principalAmount = Math.round(parsedAmount * 100) / 100;
        draft.extraCharge = aepsExtraCharge;
        if (aepsType === 'Deposit') {
          draft.amount = Math.round((parsedAmount + aepsExtraCharge) * 100) / 100;
        }
        if (aepsType === 'Withdrawal') {
          if (moneyTransferIncluded === null) {
            setFormError('Please select Yes or No for "Money Transfer?".');
            return;
          }
          draft.moneyTransferIncluded = moneyTransferIncluded;
          if (moneyTransferIncluded === true) {
            shouldRedirectToMoneyTransfer = true;
          }
        }
      } else if (bankSubCategory === 'New Account Opening') {
        if (!bankName) {
          setFormError('Please choose Bank (Airtel or Fino).');
          return;
        }
        if (!atmCard) {
          setFormError('Please choose Card option (With ATM or Without ATM).');
          return;
        }
        draft.bankName = bankName;
        draft.atmCard = atmCard;
      } else if (bankSubCategory === 'Money Transfer') {
        if (!transferType) {
          setFormError('Please choose Transfer Type (New Registration or Already Registered).');
          return;
        }
        draft.transferType = transferType;
        draft.principalAmount = Math.round(parsedAmount * 100) / 100;
        draft.extraCharge = aepsExtraCharge;
        draft.amount = Math.round((parsedAmount + aepsExtraCharge) * 100) / 100;
      }
    }

    const item: CartItem = {
      ...draft,
      id: generateUuid(),
      detailsLabel: buildItemDetailsLabel(draft),
    };

    onAddToCart(item);
    resetFormFields();

    if (shouldRedirectToMoneyTransfer) {
      setCategory('Bank Services');
      setBankSubCategory('Money Transfer');
      setMtRedirectNotice(
        `AEPS Withdrawal (${formatINR(draft.amount)}) added! Now enter Money Transfer details to calculate Withdrawal − Money Transferred & combined charges.`
      );
    }
  };

  const { netBalance: cartNetBalance } = calculateCartSettlement(cart);

  return (
    <div className="space-y-4">
      {/* Compact Daily Summary Strip */}
      <section aria-label="Today's Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Today&apos;s Collection
          </p>
          <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
            {formatINR(todayStats.revenue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{todayStats.count} bills today</p>
        </div>

        <div className="bg-white rounded-2xl p-3.5 border border-emerald-200/80 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Today&apos;s Profit
          </p>
          <p className="text-lg sm:text-xl font-extrabold text-emerald-600 mt-0.5">
            {formatINR(todayStats.profit)}
          </p>
          <p className="text-[11px] text-emerald-600/70 mt-0.5">Net commission</p>
        </div>

        <div className="bg-white rounded-2xl p-3.5 border border-sky-200/80 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 flex items-center gap-1">
            <Wifi className="w-3 h-3" /> Online (UPI)
          </p>
          <p className="text-lg sm:text-xl font-extrabold text-sky-700 mt-0.5">
            {formatINR(todayStats.online)}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-3.5 border border-amber-200/80 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 flex items-center gap-1">
            <Banknote className="w-3 h-3" /> Offline (Cash)
          </p>
          <p className="text-lg sm:text-xl font-extrabold text-amber-700 mt-0.5">
            {formatINR(todayStats.offline)}
          </p>
        </div>
      </section>

      {/* Split-Screen Counter (Left: Service Entry Form, Right: Live Cart & Change Calculator) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Service Entry Form */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">New Service Entry</h2>
              <p className="text-xs text-slate-500">Tap category, fill details &amp; add to customer bill</p>
            </div>
            <button
              type="button"
              onClick={resetFormFields}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Reset Form
            </button>
          </div>

          <form onSubmit={handleAddItem} className="space-y-5">
            {/* Step 1: 7 Service Categories */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                1. Select Service Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SERVICE_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat];
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleCategoryChange(cat)}
                      className={`flex items-center gap-2 px-3 py-3 rounded-2xl border text-left text-xs sm:text-sm font-semibold transition-all min-h-[48px] ${
                        active
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-600/20'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-indigo-600'}`} />
                      <span className="leading-tight">{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Dynamic Sub-Options */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
              {(category === 'Recharge' || category === 'New SIM' || category === 'Simax') && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                      Select Operator ({category})
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {OPERATORS.map((op) => {
                        const active = operator === op;
                        return (
                          <button
                            key={op}
                            type="button"
                            onClick={() => {
                              setOperator(op);
                              setFormError('');
                            }}
                            className={`py-3 px-4 rounded-xl border-2 font-bold text-sm transition-all min-h-[48px] flex items-center justify-center gap-1.5 ${
                              active ? OPERATOR_ACTIVE[op] : OPERATOR_STYLES[op]
                            }`}
                          >
                            {active && <Check className="w-4 h-4" />}
                            {op}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(category === 'Recharge' || category === 'New SIM') && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="mobile-number-input"
                          className="block text-xs font-bold uppercase tracking-wider text-slate-600"
                        >
                          Mobile Number{' '}
                          <span className="font-normal text-slate-400">(Optional)</span>
                        </label>
                        {mobileNumber && (
                          <span className="text-[11px] font-semibold text-slate-400">
                            {mobileNumber.length}/10 digits
                          </span>
                        )}
                      </div>
                      <input
                        id="mobile-number-input"
                        type="tel"
                        inputMode="numeric"
                        maxLength={12}
                        value={mobileNumber}
                        onChange={(e) => {
                          setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 12));
                          setFormError('');
                        }}
                        placeholder="Enter 10-digit mobile number"
                        className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-base font-bold tracking-wide text-slate-900"
                      />
                    </div>
                  )}
                </div>
              )}

              {category === 'Port SIM Card' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                      Old SIM Operator
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {OPERATORS.map((op) => {
                        const active = oldOperator === op;
                        return (
                          <button
                            key={op}
                            type="button"
                            onClick={() => handleSelectOldOperator(op)}
                            className={`py-3 px-3 rounded-xl border-2 font-bold text-sm transition-all min-h-[46px] ${
                              active ? OPERATOR_ACTIVE[op] : OPERATOR_STYLES[op]
                            }`}
                          >
                            {op}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                      New SIM Operator{' '}
                      {oldOperator && (
                        <span className="font-normal normal-case text-slate-400">
                          (cannot match {oldOperator})
                        </span>
                      )}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {OPERATORS.map((op) => {
                        const disabled = oldOperator === op;
                        const active = newOperator === op;
                        return (
                          <button
                            key={op}
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setNewOperator(op);
                              setFormError('');
                            }}
                            className={`py-3 px-3 rounded-xl border-2 font-bold text-sm transition-all min-h-[46px] ${
                              disabled
                                ? 'bg-slate-200 border-slate-200 text-slate-400 cursor-not-allowed line-through opacity-60'
                                : active
                                ? OPERATOR_ACTIVE[op]
                                : OPERATOR_STYLES[op]
                            }`}
                          >
                            {op}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {category === 'Bill' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                      Bill Sub-Category
                    </label>
                    <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm shadow-sm">
                      <Zap className="w-4 h-4" />
                      LightBill (Selected)
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="bill-number-input"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                    >
                      Bill Number / Consumer No. <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="bill-number-input"
                      type="text"
                      value={billNumber}
                      onChange={(e) => {
                        setBillNumber(e.target.value);
                        setFormError('');
                      }}
                      placeholder="Enter Bill / Consumer Number"
                      className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-base font-bold tracking-wide text-slate-900"
                    />
                  </div>
                </div>
              )}

              {category === 'Product' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                      Product Category <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {PRODUCT_CATEGORIES.map((pCat) => {
                        const active = productCategory === pCat;
                        return (
                          <button
                            key={pCat}
                            type="button"
                            onClick={() => {
                              setProductCategory(pCat);
                              setFormError('');
                            }}
                            className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                              active
                                ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                            }`}
                          >
                            {pCat}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="product-name-input"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                    >
                      Product Name / Model{' '}
                      <span className="font-normal text-slate-400">(Optional)</span>
                    </label>
                    <input
                      id="product-name-input"
                      type="text"
                      value={productName}
                      onChange={(e) => {
                        setProductName(e.target.value);
                        setFormError('');
                      }}
                      placeholder="e.g., Boat 141, 65W Adapter, Type-C 1.5m..."
                      className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-slate-900 font-medium"
                    />
                  </div>
                </div>
              )}

              {category === 'Bank Services' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                      Bank Service Type
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {BANK_SUB_CATEGORIES.map((sub) => {
                        const active = bankSubCategory === sub;
                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => {
                              setBankSubCategory(sub);
                              setAepsType(null);
                              setMoneyTransferIncluded(null);
                              setBankName(null);
                              setAtmCard(null);
                              setTransferType(null);
                              setMtRedirectNotice('');
                              setProfitManuallyEdited(false);
                              if (sub === 'AEPS' || sub === 'Money Transfer') {
                                const num = parseFloat(amountInput);
                                const charge =
                                  Number.isFinite(num) && num > 0
                                    ? calculateAepsExtraCharge(num)
                                    : 0;
                                setProfitInput(charge > 0 ? String(charge) : '');
                              } else {
                                setProfitInput('');
                              }
                              setFormError('');
                            }}
                            className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-all min-h-[44px] ${
                              active
                                ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {sub}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {bankSubCategory === 'AEPS' && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                          AEPS Action <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          {(['Deposit', 'Withdrawal'] as AepsType[]).map((type) => {
                            const active = aepsType === type;
                            return (
                              <button
                                key={type}
                                type="button"
                                onClick={() => {
                                  setAepsType(type);
                                  if (type === 'Deposit') setMoneyTransferIncluded(null);
                                  setFormError('');
                                }}
                                className={`py-3 px-4 rounded-xl border-2 font-bold text-sm transition-all min-h-[46px] ${
                                  active
                                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                                }`}
                              >
                                {type}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {aepsType === 'Withdrawal' && (
                        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 animate-pop">
                          <label className="block text-xs font-bold uppercase tracking-wider text-amber-900 mb-2">
                            Money Transfer? <span className="text-rose-600">* Required</span>
                          </label>
                          <div className="grid grid-cols-2 gap-2.5">
                            {[
                              { label: 'Yes', value: true },
                              { label: 'No', value: false },
                            ].map((opt) => {
                              const active = moneyTransferIncluded === opt.value;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() => {
                                    setMoneyTransferIncluded(opt.value);
                                    setFormError('');
                                  }}
                                  className={`py-2.5 px-4 rounded-xl border-2 font-bold text-sm transition-all ${
                                    active
                                      ? 'bg-amber-600 border-amber-600 text-white shadow-sm'
                                      : 'bg-white border-amber-200 text-amber-900 hover:bg-amber-100'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {bankSubCategory === 'New Account Opening' && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                          Choose Bank <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          {(['Airtel', 'Fino'] as BankName[]).map((b) => {
                            const active = bankName === b;
                            return (
                              <button
                                key={b}
                                type="button"
                                onClick={() => {
                                  setBankName(b);
                                  if (atmCard) {
                                    setAmountInput(String(NEW_ACCOUNT_FEES[b][atmCard]));
                                  }
                                  setFormError('');
                                }}
                                className={`py-3 px-4 rounded-xl border-2 font-bold text-sm transition-all min-h-[46px] ${
                                  active
                                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                                }`}
                              >
                                {b} Payments Bank
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                          ATM Card Option <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          {(['With ATM', 'Without ATM'] as AtmOption[]).map((opt) => {
                            const active = atmCard === opt;
                            const feePreview = bankName ? NEW_ACCOUNT_FEES[bankName][opt] : null;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  setAtmCard(opt);
                                  if (bankName) {
                                    setAmountInput(String(NEW_ACCOUNT_FEES[bankName][opt]));
                                  }
                                  setFormError('');
                                }}
                                className={`py-3 px-4 rounded-xl border-2 font-bold text-sm transition-all min-h-[46px] flex items-center justify-center gap-1.5 ${
                                  active
                                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                                }`}
                              >
                                <CreditCard className="w-4 h-4" />
                                <span>
                                  {opt}
                                  {feePreview !== null ? ` (₹${feePreview})` : ''}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {bankSubCategory === 'Money Transfer' && (
                    <div className="space-y-3 pt-1">
                      {mtRedirectNotice && (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold animate-pop">
                          {mtRedirectNotice}
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                          Customer Type <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          {(['New Registration', 'Already Registered'] as TransferType[]).map(
                            (type) => {
                              const active = transferType === type;
                              return (
                                <button
                                  key={type}
                                  type="button"
                                  onClick={() => {
                                    setTransferType(type);
                                    setFormError('');
                                  }}
                                  className={`py-3 px-3 rounded-xl border-2 font-bold text-xs sm:text-sm transition-all min-h-[46px] ${
                                    active
                                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                                      : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                                  }`}
                                >
                                  {type}
                                </button>
                              );
                            }
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 3: Amount, Profit & Payment Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="item-amount-input"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Amount (₹) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-lg">
                    ₹
                  </span>
                  <input
                    id="item-amount-input"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={amountInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAmountInput(val);
                      setFormError('');
                      if (hasSlabCharge && !profitManuallyEdited) {
                        const num = parseFloat(val);
                        const charge =
                          Number.isFinite(num) && num > 0 ? calculateAepsExtraCharge(num) : 0;
                        setProfitInput(charge > 0 ? String(charge) : '');
                      }
                    }}
                    placeholder="0.00"
                    className="w-full pl-9 pr-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-lg font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="item-profit-input"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Profit / Commission (₹){' '}
                  <span className="font-normal text-slate-400">
                    {hasSlabCharge ? '(Auto ₹10/₹1k charge)' : '(Optional)'}
                  </span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-emerald-500 text-lg">
                    ₹
                  </span>
                  <input
                    id="item-profit-input"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={profitInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProfitInput(val);
                      setProfitManuallyEdited(val.trim() !== '');
                      setFormError('');
                    }}
                    placeholder="0"
                    className="w-full pl-9 pr-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-lg font-bold text-emerald-700"
                  />
                </div>
              </div>
            </div>

            {hasSlabCharge && (
              <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs space-y-1 animate-pop">
                <div className="flex items-center justify-between font-bold text-indigo-900">
                  <span>
                    {isMoneyTransferActive ? 'Money Transfer' : 'AEPS'} Charge (₹10 per ₹1,000 slab)
                  </span>
                  <span className="text-sm font-extrabold text-indigo-700">
                    +{formatINR(aepsExtraCharge)}
                  </span>
                </div>
                {aepsExtraCharge > 0 && isAepsActive && aepsType === 'Withdrawal' && (
                  <p className="text-emerald-800 font-semibold">
                    Withdrawal {formatINR(parsedAmountPreview)} must be returned to customer (Net
                    cash return after {formatINR(aepsExtraCharge)} charge:{' '}
                    <span className="font-extrabold">
                      {formatINR(Math.max(0, parsedAmountPreview - aepsExtraCharge))}
                    </span>
                    )
                  </p>
                )}
                {aepsExtraCharge > 0 && isAepsActive && aepsType === 'Deposit' && (
                  <p className="text-indigo-800 font-semibold">
                    Customer pays {formatINR(parsedAmountPreview)} + {formatINR(aepsExtraCharge)}{' '}
                    charge ={' '}
                    <span className="font-extrabold">
                      {formatINR(parsedAmountPreview + aepsExtraCharge)}
                    </span>
                  </p>
                )}
                {isMoneyTransferActive && unpairedWithdrawal && (
                  <p className="text-amber-900 font-semibold">
                    Linked to AEPS Withdrawal ({formatINR(unpairedWithdrawal.amount)}): Withdrawal −
                    Transfer ={' '}
                    <span className="font-extrabold">
                      {formatINR(
                        unpairedWithdrawal.amount -
                          (Number.isFinite(parsedAmountPreview) && parsedAmountPreview > 0
                            ? parsedAmountPreview
                            : 0)
                      )}
                    </span>{' '}
                    • Combined charge:{' '}
                    <span className="font-extrabold">
                      {formatINR(
                        Math.max(
                          calculateAepsExtraCharge(unpairedWithdrawal.amount),
                          aepsExtraCharge
                        )
                      )}
                    </span>{' '}
                    (common if equal, higher if different)
                  </p>
                )}
                {aepsExtraCharge > 0 && isMoneyTransferActive && !unpairedWithdrawal && (
                  <p className="text-indigo-800 font-semibold">
                    Customer pays {formatINR(parsedAmountPreview)} + {formatINR(aepsExtraCharge)}{' '}
                    charge ={' '}
                    <span className="font-extrabold">
                      {formatINR(parsedAmountPreview + aepsExtraCharge)}
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* Required Payment Mode Toggle */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Payment Mode <span className="text-rose-500">* Required</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMode('Online');
                    setFormError('');
                  }}
                  className={`py-3.5 px-4 rounded-2xl border-2 font-bold text-sm flex items-center justify-center gap-2 transition-all min-h-[52px] ${
                    paymentMode === 'Online'
                      ? 'bg-sky-600 border-sky-600 text-white shadow-md shadow-sky-600/20'
                      : 'bg-sky-50/60 border-sky-200 text-sky-800 hover:bg-sky-100'
                  }`}
                >
                  <Wifi className="w-4 h-4" />
                  Online (UPI)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMode('Offline');
                    setFormError('');
                  }}
                  className={`py-3.5 px-4 rounded-2xl border-2 font-bold text-sm flex items-center justify-center gap-2 transition-all min-h-[52px] ${
                    paymentMode === 'Offline'
                      ? 'bg-amber-600 border-amber-600 text-white shadow-md shadow-amber-600/20'
                      : 'bg-amber-50/60 border-amber-200 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  Offline (Cash)
                </button>
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold animate-pop">
                {formError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-4 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-bold text-base shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all min-h-[54px]"
            >
              <Plus className="w-5 h-5" />
              Add to Customer Bill
            </button>
          </form>
        </section>

        {/* Right: Pinned Live Customer Cart & Change Calculator */}
        <div ref={cartSectionRef} className="lg:col-span-5 lg:sticky lg:top-6">
          <CustomerCart
            cart={cart}
            onRemoveItem={onRemoveFromCart}
            onClearCart={onClearCart}
            onCompleteTransaction={onCompleteTransaction}
            isSubmitting={isSubmitting}
          />
        </div>
      </div>

      {/* Mobile Sticky Checkout Summary Bar */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-[68px] inset-x-3 z-20 animate-pop">
          <button
            type="button"
            onClick={() => cartSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="w-full bg-slate-900 text-white rounded-2xl px-4 py-3 shadow-2xl border border-slate-700 flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </span>
              <div className="text-left">
                <p className="text-xs text-slate-300 font-medium">
                  {cart.length} {cart.length === 1 ? 'item' : 'items'} in customer bill
                </p>
                <p className="text-base font-extrabold">
                  {cartNetBalance < 0
                    ? `Return ${formatINR(Math.abs(cartNetBalance))}`
                    : formatINR(cartNetBalance)}
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
              Checkout &amp; Return →
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
