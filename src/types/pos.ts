export type ServiceCategory =
  | 'Recharge'
  | 'New SIM'
  | 'Simax'
  | 'Port SIM Card'
  | 'Bill'
  | 'Product'
  | 'Bank Services';

export type Operator = 'Airtel' | 'JIO' | 'VI' | 'BSNL';

export type PaymentMode = 'Online' | 'Offline';

export type BankSubCategory = 'AEPS' | 'New Account Opening' | 'Money Transfer';
export type AepsType = 'Deposit' | 'Withdrawal';
export type BankName = 'Airtel' | 'Fino';
export type AtmOption = 'With ATM' | 'Without ATM';
export type TransferType = 'New Registration' | 'Already Registered';

export const PRODUCT_CATEGORIES = [
  'Earbuds',
  'Weired Headphones',
  'Neckband',
  'Watch',
  'Charger',
  'USB Cable',
  'Light',
  'Aggarbatti',
  'Massager',
  'Powerbank',
  'Other',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const NEW_ACCOUNT_FEES: Record<BankName, Record<AtmOption, number>> = {
  Airtel: {
    'With ATM': 750,
    'Without ATM': 350,
  },
  Fino: {
    'With ATM': 700,
    'Without ATM': 300,
  },
};

export interface CartItem {
  id: string;
  category: ServiceCategory;
  subCategory?: string;
  operator?: Operator;
  oldOperator?: Operator;
  newOperator?: Operator;
  mobileNumber?: string;
  billNumber?: string;
  productCategory?: ProductCategory;
  productName?: string;
  bankName?: BankName;
  aepsType?: AepsType;
  moneyTransferIncluded?: boolean;
  atmCard?: AtmOption;
  transferType?: TransferType;
  principalAmount?: number;
  detailsLabel: string;
  amount: number;
  extraCharge?: number;
  profit: number;
  paymentMode: PaymentMode;
}

export interface TransactionItemRecord extends CartItem {
  transactionId: string;
  createdAt: string;
}

export interface TransactionRecord {
  id: string;
  createdAt: string;
  totalAmount: number;
  onlineTotal: number;
  offlineTotal: number;
  totalProfit: number;
  customerGiven: number;
  amountReturned: number;
  paymentSummary: 'Online' | 'Offline' | 'Mixed';
  items: TransactionItemRecord[];
}

export type AppTab = 'counter' | 'history' | 'analytics' | 'settings';

export type DatePreset = 'today' | 'yesterday' | 'last7days' | 'thisMonth' | 'custom' | 'all';

export type SortOption =
  | 'newest'
  | 'oldest'
  | 'amountDesc'
  | 'amountAsc'
  | 'profitDesc'
  | 'profitAsc';

export type SyncStatus = 'supabase-live' | 'supabase-syncing' | 'supabase-error' | 'local-only';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  'Recharge',
  'New SIM',
  'Simax',
  'Port SIM Card',
  'Bill',
  'Product',
  'Bank Services',
];

export const OPERATORS: Operator[] = ['Airtel', 'JIO', 'VI', 'BSNL'];

export const BANK_SUB_CATEGORIES: BankSubCategory[] = [
  'AEPS',
  'New Account Opening',
  'Money Transfer',
];
