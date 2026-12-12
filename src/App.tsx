import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { AppShell } from './components/AppShell';
import { CounterView } from './components/CounterView';
import { HistoryView } from './components/HistoryView';
import { PinLockScreen } from './components/PinLockScreen';
import { SettingsView } from './components/SettingsView';
import { Toast, ToastMessage } from './components/Toast';
import { isSupabaseConfigured } from './lib/supabase';
import {
  clearLocalTransactions,
  createTransaction,
  deleteTransactionById,
  fetchTransactions,
  normalizeCartItems,
  seedDemoTransactions,
  subscribeToRealtimeTransactions,
} from './services/transactionService';
import { AppTab, CartItem, SyncStatus, TransactionRecord } from './types/pos';
import { formatINR, formatISTDateTime, generateUuid, getISTDateKey } from './utils/formatters';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  // Always locked on app launch; requires passcode 2004
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<AppTab>('counter');

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured ? 'supabase-syncing' : 'local-only'
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const showToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateUuid();
      setToast({ id, type, title, description });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 4000);
    },
    []
  );

  const loadTransactions = useCallback(
    async (notifyOnError = false) => {
      if (isSupabaseConfigured) {
        setSyncStatus('supabase-syncing');
      }
      const result = await fetchTransactions();
      setTransactions(result.transactions);
      if (!isSupabaseConfigured) {
        setSyncStatus('local-only');
        setSyncError(null);
      } else if (result.error) {
        setSyncStatus('supabase-error');
        setSyncError(result.error);
        if (notifyOnError) {
          showToast('error', 'Supabase Sync Error', result.error);
        }
      } else {
        setSyncStatus('supabase-live');
        setSyncError(null);
      }
    },
    [showToast]
  );

  // Load initial data + subscribe to Supabase Realtime updates
  useEffect(() => {
    loadTransactions();
    const unsubscribe = subscribeToRealtimeTransactions(() => {
      loadTransactions();
    });
    return () => unsubscribe();
  }, [loadTransactions]);

  // Capture Android/Chrome PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      showToast('success', 'App Installed', 'Tejas Collection has been added to your device.');
      setDeferredInstallPrompt(null);
    }
  };

  const todayStats = useMemo(() => {
    const todayKey = getISTDateKey(new Date());
    let revenue = 0;
    let profit = 0;
    let online = 0;
    let offline = 0;
    let count = 0;

    for (const tx of transactions) {
      if (getISTDateKey(tx.createdAt) === todayKey) {
        revenue += tx.totalAmount;
        profit += tx.totalProfit;
        online += tx.onlineTotal;
        offline += tx.offlineTotal;
        count += 1;
      }
    }

    return { revenue, profit, online, offline, count };
  }, [transactions]);

  const handleAddToCart = (item: CartItem) => {
    setCart((prev) => normalizeCartItems([...prev, item]));
    showToast('info', 'Added to Bill', `${item.detailsLabel} — ${formatINR(item.amount)}`);
  };

  const handleRemoveFromCart = (itemId: string) => {
    setCart((prev) => normalizeCartItems(prev.filter((i) => i.id !== itemId)));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleCompleteTransaction = async (customerGiven: number) => {
    if (cart.length === 0) return;
    setIsSubmitting(true);
    try {
      const result = await createTransaction(cart, customerGiven);
      setTransactions((prev) => {
        const withoutDup = prev.filter((t) => t.id !== result.transaction.id);
        return [result.transaction, ...withoutDup];
      });
      setCart([]);

      if (isSupabaseConfigured && !result.syncedToCloud) {
        setSyncStatus('supabase-error');
        setSyncError(result.error ?? 'Unable to sync with Supabase');
        showToast(
          'info',
          'Saved Locally (Cloud Sync Pending)',
          result.error
            ? `${formatINR(result.transaction.totalAmount)} saved locally — ${result.error}`
            : `${formatINR(result.transaction.totalAmount)} recorded at ${formatISTDateTime(
                result.transaction.createdAt
              )}`
        );
      } else {
        if (isSupabaseConfigured) {
          setSyncStatus('supabase-live');
          setSyncError(null);
        }
        showToast(
          'success',
          'Transaction Completed!',
          `Bill ${formatINR(result.transaction.totalAmount)} • Returned ${formatINR(
            result.transaction.amountReturned
          )} • ${formatISTDateTime(result.transaction.createdAt)}`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    const res = await deleteTransactionById(id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    if (isSupabaseConfigured && res.error) {
      showToast('error', 'Cloud Delete Failed', res.error);
    } else {
      showToast('info', 'Transaction Deleted', 'The record has been removed.');
    }
  };

  const handleLoadDemoData = async () => {
    const updated = await seedDemoTransactions();
    setTransactions(updated);
    showToast('success', 'Demo Data Loaded', 'Sample transactions added for preview.');
  };

  const handleClearLocalData = () => {
    clearLocalTransactions();
    setTransactions([]);
    showToast('info', 'Local Storage Cleared', 'All locally stored records were removed.');
  };

  if (!isUnlocked) {
    return (
      <>
        <PinLockScreen
          expectedUsername="9595122726"
          expectedPin="2004"
          onUnlock={() => setIsUnlocked(true)}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLockApp={() => setIsUnlocked(false)}
        syncStatus={syncStatus}
        onManualSync={() => loadTransactions(true)}
        cartCount={cart.length}
        todayRevenue={todayStats.revenue}
        todayProfit={todayStats.profit}
      >
        {activeTab === 'counter' && (
          <CounterView
            cart={cart}
            onAddToCart={handleAddToCart}
            onRemoveFromCart={handleRemoveFromCart}
            onClearCart={handleClearCart}
            onCompleteTransaction={handleCompleteTransaction}
            isSubmitting={isSubmitting}
            todayStats={todayStats}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            transactions={transactions}
            onDeleteTransaction={handleDeleteTransaction}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView transactions={transactions} todayStats={todayStats} />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            syncStatus={syncStatus}
            syncError={syncError}
            transactions={transactions}
            onManualSync={() => loadTransactions(true)}
            onLoadDemoData={handleLoadDemoData}
            onClearLocalData={handleClearLocalData}
            onLockApp={() => setIsUnlocked(false)}
            canInstallPwa={Boolean(deferredInstallPrompt)}
            onInstallPwa={handleInstallPwa}
          />
        )}
      </AppShell>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

export default App;
