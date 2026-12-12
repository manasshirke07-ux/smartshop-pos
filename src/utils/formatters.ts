import { CartItem } from '../types/pos';

const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Formats numbers in standard Indian Rupee style (e.g., ₹1,25,000 or ₹499.50).
 */
export function formatINR(value: number, showDecimalsIfWhole = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const hasDecimals = Math.abs(safe % 1) > 0.001;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals || showDecimalsIfWhole ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

/**
 * Formats an ISO timestamp into exact IST: DD/MM/YYYY, hh:mm:ss AM/PM
 */
export function formatISTDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }

  const dayPeriod = (map.dayPeriod ?? '').toUpperCase();
  return `${map.day}/${map.month}/${map.year}, ${map.hour}:${map.minute}:${map.second} ${dayPeriod}`;
}

/**
 * Formats an ISO timestamp into IST date only: DD/MM/YYYY
 */
export function formatISTDateOnly(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/**
 * Returns YYYY-MM-DD key in IST for accurate day grouping and filtering.
 */
export function getISTDateKey(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Calculates AEPS extra service charge: ₹10 per ₹1,000 slab (0–1000 => ₹10, 1001–2000 => ₹20, 2500 => ₹30).
 */
export function calculateAepsExtraCharge(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const roundedPaise = Math.round(amount * 100);
  return Math.ceil(roundedPaise / 100000) * 10;
}

/**
 * Builds a concise human-readable details label for a cart/transaction item.
 */
export function buildItemDetailsLabel(draft: Omit<CartItem, 'id' | 'detailsLabel'>): string {
  const mobSuffix = draft.mobileNumber?.trim() ? ` • ${draft.mobileNumber.trim()}` : '';
  switch (draft.category) {
    case 'Recharge':
      return `${draft.operator ?? ''} Recharge${mobSuffix}`.trim();
    case 'New SIM':
      return `${draft.operator ?? ''} New SIM${mobSuffix}`.trim();
    case 'Simax':
      return `${draft.operator ?? ''} Simax`.trim();
    case 'Port SIM Card':
      return `Port: ${draft.oldOperator ?? '?'} → ${draft.newOperator ?? '?'}`;
    case 'Bill': {
      const base = draft.subCategory || 'LightBill';
      return draft.billNumber?.trim() ? `${base} • ${draft.billNumber.trim()}` : base;
    }
    case 'Product': {
      const cat = draft.productCategory?.trim();
      const name = draft.productName?.trim();
      if (cat && name) return `${cat} — ${name}`;
      if (cat) return cat;
      return name || 'Product';
    }
    case 'Bank Services': {
      if (draft.subCategory === 'AEPS') {
        const chargeNote =
          draft.extraCharge && draft.extraCharge > 0 ? ` (+₹${draft.extraCharge} charge)` : '';
        if (draft.aepsType === 'Withdrawal') {
          const mt = draft.moneyTransferIncluded ? 'Yes' : 'No';
          return `AEPS Withdrawal (MT: ${mt})${chargeNote}`;
        }
        return `AEPS Deposit${chargeNote}`;
      }
      if (draft.subCategory === 'New Account Opening') {
        return `New A/C: ${draft.bankName ?? ''} (${draft.atmCard ?? ''})`.trim();
      }
      if (draft.subCategory === 'Money Transfer') {
        const chargeNote =
          draft.extraCharge && draft.extraCharge > 0 ? ` (+₹${draft.extraCharge} charge)` : '';
        return `Money Transfer (${draft.transferType ?? ''})${chargeNote}`.trim();
      }
      return 'Bank Services';
    }
    default:
      return draft.category;
  }
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback RFC4122 v4 UUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
