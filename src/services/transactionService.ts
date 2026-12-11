import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  CartItem,
  PaymentMode,
  ServiceCategory,
  TransactionItemRecord,
  TransactionRecord,
} from '../types/pos';
import { generateUuid } from '../utils/formatters';

const LOCAL_STORAGE_KEY = 'smartshop_pos_transactions_v1';

interface SupabaseTransactionRow {
  id: string;
  created_at: string;
  total_amount: number | string;
  online_total: number | string;
  offline_total: number | string;
  total_profit: number | string;
  customer_given: number | string;
  amount_returned: number | string;
  payment_summary: 'Online' | 'Offline' | 'Mixed';
  transaction_items?: SupabaseItemRow[];
}

interface SupabaseItemRow {
  id: string;
  transaction_id: string;
  created_at: string;
  category: ServiceCategory;
  sub_category: string | null;
  operator: string | null;
  old_operator: string | null;
  new_operator: string | null;
  product_name: string | null;
  bank_name: string | null;
  aeps_type: string | null;
  money_transfer_included: boolean | null;
  atm_card: string | null;
  transfer_type: string | null;
  details_label: string;
  amount: number | string;
  profit: number | string;
  payment_mode: PaymentMode;
}

function mapSupabaseRow(row: SupabaseTransactionRow): TransactionRecord {
  const items: TransactionItemRecord[] = (row.transaction_items ?? []).map((item) => {
    const isSimOrRecharge = item.category === 'Recharge' || item.category === 'New SIM';
    return {
      id: item.id,
      transactionId: item.transaction_id,
      createdAt: item.created_at,
      category: item.category,
      subCategory: isSimOrRecharge ? undefined : (item.sub_category ?? undefined),
      mobileNumber: isSimOrRecharge ? (item.sub_category ?? undefined) : undefined,
      operator: (item.operator as TransactionItemRecord['operator']) ?? undefined,
      oldOperator: (item.old_operator as TransactionItemRecord['oldOperator']) ?? undefined,
      newOperator: (item.new_operator as TransactionItemRecord['newOperator']) ?? undefined,
      productName: item.product_name ?? undefined,
      bankName: (item.bank_name as TransactionItemRecord['bankName']) ?? undefined,
      aepsType: (item.aeps_type as TransactionItemRecord['aepsType']) ?? undefined,
      moneyTransferIncluded: item.money_transfer_included ?? undefined,
      atmCard: (item.atm_card as TransactionItemRecord['atmCard']) ?? undefined,
      transferType: (item.transfer_type as TransactionItemRecord['transferType']) ?? undefined,
      detailsLabel: item.details_label,
      amount: Number(item.amount) || 0,
      profit: Number(item.profit) || 0,
      paymentMode: item.payment_mode,
    };
  });

  return {
    id: row.id,
    createdAt: row.created_at,
    totalAmount: Number(row.total_amount) || 0,
    onlineTotal: Number(row.online_total) || 0,
    offlineTotal: Number(row.offline_total) || 0,
    totalProfit: Number(row.total_profit) || 0,
    customerGiven: Number(row.customer_given) || 0,
    amountReturned: Number(row.amount_returned) || 0,
    paymentSummary: row.payment_summary,
    items,
  };
}

export function readLocalTransactions(): TransactionRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TransactionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalTransactions(transactions: TransactionRecord[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(transactions));
  } catch (err) {
    console.error('Failed to persist transactions locally:', err);
  }
}

export function isAepsWithdrawalItem(item: Pick<CartItem, 'category' | 'subCategory' | 'aepsType'>): boolean {
  return (
    item.category === 'Bank Services' &&
    item.subCategory === 'AEPS' &&
    item.aepsType === 'Withdrawal'
  );
}

/**
 * Computes net balance & cash-to-return across a mixed cart (supporting AEPS Withdrawal payouts).
 * Positive netBalance = customer owes shopkeeper; Negative netBalance = shopkeeper must return cash to customer.
 */
export function calculateCartSettlement(cartItems: CartItem[]) {
  const totalAmount = cartItems.reduce((sum, item) => sum + item.amount, 0);
  const onlineTotal = cartItems
    .filter((i) => i.paymentMode === 'Online')
    .reduce((sum, i) => sum + i.amount, 0);
  const offlineTotal = cartItems
    .filter((i) => i.paymentMode === 'Offline')
    .reduce((sum, i) => sum + i.amount, 0);
  const totalProfit = cartItems.reduce((sum, item) => sum + item.profit, 0);

  let withdrawalReturnTotal = 0;
  let payableTotal = 0;

  for (const item of cartItems) {
    if (isAepsWithdrawalItem(item)) {
      withdrawalReturnTotal += item.amount;
      payableTotal += item.extraCharge ?? 0;
    } else {
      payableTotal += item.amount;
    }
  }

  const netBalance = Math.round((payableTotal - withdrawalReturnTotal) * 100) / 100;

  return {
    totalAmount,
    onlineTotal,
    offlineTotal,
    totalProfit,
    withdrawalReturnTotal,
    payableTotal,
    netBalance,
  };
}

export function buildTransactionFromCart(
  cartItems: CartItem[],
  customerGiven: number
): TransactionRecord {
  const nowIso = new Date().toISOString();
  const txId = generateUuid();

  const { totalAmount, onlineTotal, offlineTotal, totalProfit, netBalance } =
    calculateCartSettlement(cartItems);
  const amountReturned = Math.max(0, Math.round((customerGiven - netBalance) * 100) / 100);

  let paymentSummary: 'Online' | 'Offline' | 'Mixed' = 'Offline';
  if (onlineTotal > 0 && offlineTotal > 0) {
    paymentSummary = 'Mixed';
  } else if (onlineTotal > 0) {
    paymentSummary = 'Online';
  }

  const items: TransactionItemRecord[] = cartItems.map((item) => ({
    ...item,
    id: generateUuid(),
    transactionId: txId,
    createdAt: nowIso,
  }));

  return {
    id: txId,
    createdAt: nowIso,
    totalAmount,
    onlineTotal,
    offlineTotal,
    totalProfit,
    customerGiven,
    amountReturned,
    paymentSummary,
    items,
  };
}

export async function fetchTransactions(): Promise<{
  transactions: TransactionRecord[];
  source: 'supabase' | 'local';
  error?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      transactions: readLocalTransactions(),
      source: 'local',
    };
  }

  const { data, error } = await supabase
    .from('transactions')
    .select('*, transaction_items(*)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Supabase fetch error:', error);
    return {
      transactions: readLocalTransactions(),
      source: 'local',
      error: error.message,
    };
  }

  const mapped = ((data ?? []) as SupabaseTransactionRow[]).map(mapSupabaseRow);
  writeLocalTransactions(mapped);

  return {
    transactions: mapped,
    source: 'supabase',
  };
}

export async function createTransaction(
  cartItems: CartItem[],
  customerGiven: number
): Promise<{
  transaction: TransactionRecord;
  syncedToCloud: boolean;
  error?: string;
}> {
  const newTx = buildTransactionFromCart(cartItems, customerGiven);

  if (!isSupabaseConfigured || !supabase) {
    const existing = readLocalTransactions();
    writeLocalTransactions([newTx, ...existing]);
    return { transaction: newTx, syncedToCloud: false };
  }

  const { error: txError } = await supabase.from('transactions').insert({
    id: newTx.id,
    created_at: newTx.createdAt,
    total_amount: newTx.totalAmount,
    online_total: newTx.onlineTotal,
    offline_total: newTx.offlineTotal,
    total_profit: newTx.totalProfit,
    customer_given: newTx.customerGiven,
    amount_returned: newTx.amountReturned,
    payment_summary: newTx.paymentSummary,
  });

  if (txError) {
    console.error('Supabase transaction insert error:', txError);
    const existing = readLocalTransactions();
    writeLocalTransactions([newTx, ...existing]);
    return {
      transaction: newTx,
      syncedToCloud: false,
      error: txError.message,
    };
  }

  const itemPayload = newTx.items.map((item) => ({
    id: item.id,
    transaction_id: newTx.id,
    created_at: item.createdAt,
    category: item.category,
    sub_category: item.subCategory ?? item.mobileNumber ?? null,
    operator: item.operator ?? null,
    old_operator: item.oldOperator ?? null,
    new_operator: item.newOperator ?? null,
    product_name: item.productName ?? null,
    bank_name: item.bankName ?? null,
    aeps_type: item.aepsType ?? null,
    money_transfer_included:
      item.moneyTransferIncluded !== undefined ? item.moneyTransferIncluded : null,
    atm_card: item.atmCard ?? null,
    transfer_type: item.transferType ?? null,
    details_label: item.detailsLabel,
    amount: item.amount,
    profit: item.profit,
    payment_mode: item.paymentMode,
  }));

  const { error: itemsError } = await supabase.from('transaction_items').insert(itemPayload);

  if (itemsError) {
    console.error('Supabase items insert error:', itemsError);
    // Clean up orphaned header row on partial failure
    await supabase.from('transactions').delete().eq('id', newTx.id);
    const existing = readLocalTransactions();
    writeLocalTransactions([newTx, ...existing]);
    return {
      transaction: newTx,
      syncedToCloud: false,
      error: itemsError.message,
    };
  }

  const existing = readLocalTransactions().filter((t) => t.id !== newTx.id);
  writeLocalTransactions([newTx, ...existing]);
  return { transaction: newTx, syncedToCloud: true };
}

export async function deleteTransactionById(transactionId: string): Promise<{
  syncedToCloud: boolean;
  error?: string;
}> {
  const updatedLocal = readLocalTransactions().filter((t) => t.id !== transactionId);
  writeLocalTransactions(updatedLocal);

  if (!isSupabaseConfigured || !supabase) {
    return { syncedToCloud: false };
  }

  const { error } = await supabase.from('transactions').delete().eq('id', transactionId);
  if (error) {
    console.error('Supabase delete error:', error);
    return { syncedToCloud: false, error: error.message };
  }

  return { syncedToCloud: true };
}

export function subscribeToRealtimeTransactions(onRemoteChange: () => void): () => void {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return () => {};
  }

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const triggerRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onRemoteChange();
    }, 250);
  };

  const channel = client
    .channel('pos-transactions-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'transactions' },
      triggerRefresh
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'transaction_items' },
      triggerRefresh
    )
    .subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    client.removeChannel(channel);
  };
}

/**
 * Generates sample transactions across recent days for instant preview in LocalStorage mode.
 */
export async function seedDemoTransactions(): Promise<TransactionRecord[]> {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  const makeTx = (
    createdAt: string,
    items: Omit<TransactionItemRecord, 'id' | 'transactionId' | 'createdAt'>[],
    customerGiven: number
  ): TransactionRecord => {
    const id = generateUuid();
    const totalAmount = items.reduce((s, i) => s + i.amount, 0);
    const onlineTotal = items
      .filter((i) => i.paymentMode === 'Online')
      .reduce((s, i) => s + i.amount, 0);
    const offlineTotal = items
      .filter((i) => i.paymentMode === 'Offline')
      .reduce((s, i) => s + i.amount, 0);
    const totalProfit = items.reduce((s, i) => s + i.profit, 0);
    const paymentSummary: TransactionRecord['paymentSummary'] =
      onlineTotal > 0 && offlineTotal > 0 ? 'Mixed' : onlineTotal > 0 ? 'Online' : 'Offline';

    return {
      id,
      createdAt,
      totalAmount,
      onlineTotal,
      offlineTotal,
      totalProfit,
      customerGiven,
      amountReturned: Math.max(0, customerGiven - totalAmount),
      paymentSummary,
      items: items.map((i) => ({
        ...i,
        id: generateUuid(),
        transactionId: id,
        createdAt,
      })),
    };
  };

  const demo: TransactionRecord[] = [
    makeTx(
      hoursAgo(1),
      [
        {
          category: 'Recharge',
          operator: 'JIO',
          detailsLabel: 'JIO Recharge',
          amount: 299,
          profit: 12,
          paymentMode: 'Online',
        },
        {
          category: 'Product',
          productName: 'Tempered Glass 5D',
          detailsLabel: 'Tempered Glass 5D',
          amount: 150,
          profit: 90,
          paymentMode: 'Offline',
        },
      ],
      500
    ),
    makeTx(
      hoursAgo(3),
      [
        {
          category: 'Bank Services',
          subCategory: 'AEPS',
          aepsType: 'Withdrawal',
          moneyTransferIncluded: true,
          detailsLabel: 'AEPS Withdrawal (MT: Yes)',
          amount: 5000,
          profit: 50,
          paymentMode: 'Offline',
        },
      ],
      5000
    ),
    makeTx(
      hoursAgo(5),
      [
        {
          category: 'Bill',
          subCategory: 'LightBill',
          detailsLabel: 'LightBill',
          amount: 1420,
          profit: 20,
          paymentMode: 'Online',
        },
      ],
      1420
    ),
    makeTx(
      hoursAgo(26),
      [
        {
          category: 'Port SIM Card',
          oldOperator: 'VI',
          newOperator: 'Airtel',
          operator: 'Airtel',
          detailsLabel: 'Port: VI → Airtel',
          amount: 250,
          profit: 110,
          paymentMode: 'Offline',
        },
        {
          category: 'New SIM',
          operator: 'BSNL',
          detailsLabel: 'BSNL New SIM',
          amount: 200,
          profit: 80,
          paymentMode: 'Offline',
        },
      ],
      500
    ),
    makeTx(
      hoursAgo(52),
      [
        {
          category: 'Bank Services',
          subCategory: 'New Account Opening',
          bankName: 'Fino',
          atmCard: 'With ATM',
          detailsLabel: 'New A/C: Fino (With ATM)',
          amount: 650,
          profit: 150,
          paymentMode: 'Online',
        },
        {
          category: 'Simax',
          operator: 'Airtel',
          detailsLabel: 'Airtel Simax',
          amount: 100,
          profit: 35,
          paymentMode: 'Offline',
        },
      ],
      800
    ),
  ];

  const existing = readLocalTransactions();
  const merged = [...demo, ...existing];
  writeLocalTransactions(merged);
  return merged;
}

export function clearLocalTransactions(): void {
  writeLocalTransactions([]);
}
