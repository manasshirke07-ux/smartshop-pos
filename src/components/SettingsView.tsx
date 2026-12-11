import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Database,
  Download,
  Lock,
  RefreshCw,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { configuredSupabaseUrl, isSupabaseConfigured } from '../lib/supabase';
import { SyncStatus, TransactionRecord } from '../types/pos';
import { exportTransactionsToCsv } from '../utils/csvExport';

interface SettingsViewProps {
  syncStatus: SyncStatus;
  syncError: string | null;
  transactions: TransactionRecord[];
  onManualSync: () => Promise<void>;
  onLoadDemoData: () => Promise<void>;
  onClearLocalData: () => void;
  onLockApp: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  syncStatus,
  syncError,
  transactions,
  onManualSync,
  onLoadDemoData,
  onClearLocalData,
  onLockApp,
  canInstallPwa,
  onInstallPwa,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncClick = async () => {
    setIsSyncing(true);
    try {
      await onManualSync();
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Settings &amp; Sync</h2>
        <p className="text-xs text-slate-500">
          Cloud database sync, Android PWA installation, backups &amp; security controls
        </p>
      </div>

      {/* Cloud Sync Status Card */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                isSupabaseConfigured
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              {isSupabaseConfigured ? (
                <Cloud className="w-6 h-6" />
              ) : (
                <CloudOff className="w-6 h-6" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isSupabaseConfigured
                  ? 'Supabase Cloud Sync Enabled'
                  : 'LocalStorage Fallback Mode Active'}
              </h3>
              <p className="text-xs text-slate-500">
                {isSupabaseConfigured
                  ? `Status: ${syncStatus === 'supabase-live' ? 'Connected & Realtime Active' : syncStatus}`
                  : 'No VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY detected — storing safely in this browser.'}
              </p>
            </div>
          </div>

          {isSupabaseConfigured && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSyncClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
          )}
        </div>

        {isSupabaseConfigured && configuredSupabaseUrl && (
          <p className="text-[11px] font-mono text-slate-400 break-all">
            Endpoint: {configuredSupabaseUrl}
          </p>
        )}

        {syncError && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 space-y-1">
            <p className="font-bold">Last Cloud Sync Error:</p>
            <p className="font-mono break-all">{syncError}</p>
          </div>
        )}

        {!isSupabaseConfigured && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-1.5">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-indigo-600" />
              How to enable Laptop ↔ Android Live Sync:
            </p>
            <p>
              1. Run <code className="px-1.5 py-0.5 rounded bg-slate-200 font-mono">supabase/schema.sql</code> in your Supabase SQL Editor.
            </p>
            <p>
              2. Add <code className="px-1.5 py-0.5 rounded bg-slate-200 font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-200 font-mono">VITE_SUPABASE_ANON_KEY</code> to your <code className="px-1.5 py-0.5 rounded bg-slate-200 font-mono">.env</code> or Vercel Environment Variables.
            </p>
          </div>
        )}
      </section>

      {/* Android & Desktop PWA Installation */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Install as Android / Desktop App</h3>
              <p className="text-xs text-slate-500">
                Runs full-screen from your home screen with offline asset caching
              </p>
            </div>
          </div>

          {canInstallPwa ? (
            <button
              type="button"
              onClick={onInstallPwa}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
            >
              Install App Now
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              PWA Ready
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          On Android Chrome: open the deployed site, tap the <span className="font-bold">⋮ menu</span>{' '}
          and select <span className="font-bold">&ldquo;Add to Home screen&rdquo;</span> or{' '}
          <span className="font-bold">&ldquo;Install app&rdquo;</span>.
        </p>
      </section>

      {/* Data & Backup Controls */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Data Management &amp; Quick Tools</h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={transactions.length === 0}
            onClick={() => exportTransactionsToCsv(transactions, 'all-shop-transactions')}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs transition-colors disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            Export All ({transactions.length})
          </button>

          {!isSupabaseConfigured && (
            <button
              type="button"
              onClick={onLoadDemoData}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-xs transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              Load Sample Demo Data
            </button>
          )}

          {!isSupabaseConfigured && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Clear Local Data
            </button>
          )}
        </div>

        {confirmClear && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs font-semibold text-rose-800">
              Are you sure? This will clear all transactions stored in this browser&apos;s LocalStorage.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearLocalData();
                  setConfirmClear(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
              >
                Confirm Clear
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Security Card */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-base font-bold text-slate-900">Counter Passcode Lock</h3>
          <p className="text-xs text-slate-500">
            Passcode <span className="font-mono font-bold text-slate-700">2004</span> is required on every app launch or manual lock.
          </p>
        </div>

        <button
          type="button"
          onClick={onLockApp}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm"
        >
          <Lock className="w-4 h-4" />
          Lock Counter Now
        </button>
      </section>
    </div>
  );
};
