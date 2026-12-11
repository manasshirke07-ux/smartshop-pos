import React from 'react';
import {
  BarChart3,
  Calculator,
  Cloud,
  CloudOff,
  History,
  Lock,
  RefreshCw,
  Settings,
  Store,
} from 'lucide-react';
import { AppTab, SyncStatus } from '../types/pos';
import { formatINR } from '../utils/formatters';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onLockApp: () => void;
  syncStatus: SyncStatus;
  onManualSync: () => void;
  cartCount: number;
  todayRevenue: number;
  todayProfit: number;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
  [
    { id: 'counter', label: 'Counter', icon: Calculator },
    { id: 'history', label: 'History', icon: History },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onLockApp,
  syncStatus,
  onManualSync,
  cartCount,
  todayRevenue,
  todayProfit,
  children,
}) => {
  const renderSyncBadge = (compact = false) => {
    if (syncStatus === 'supabase-live') {
      return (
        <button
          type="button"
          onClick={onManualSync}
          title="Live Supabase Sync Active — Click to refresh"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-700 md:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <Cloud className="w-3.5 h-3.5" />
          {!compact && <span>Cloud Live</span>}
        </button>
      );
    }
    if (syncStatus === 'supabase-syncing') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-sky-500/15 text-sky-700 md:text-sky-300 border border-sky-500/30">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          {!compact && <span>Syncing...</span>}
        </span>
      );
    }
    if (syncStatus === 'supabase-error') {
      return (
        <button
          type="button"
          onClick={onManualSync}
          title="Cloud Sync Retry Needed"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-700 md:text-amber-300 border border-amber-500/30"
        >
          <CloudOff className="w-3.5 h-3.5" />
          {!compact && <span>Sync Retry</span>}
        </button>
      );
    }
    return (
      <span
        title="Using LocalStorage fallback mode (configure Supabase .env for cloud sync)"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-200/80 md:bg-slate-800 text-slate-600 md:text-slate-300 border border-slate-300 md:border-slate-700"
      >
        <CloudOff className="w-3.5 h-3.5" />
        {!compact && <span>Local Mode</span>}
      </span>
    );
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-100 text-slate-900">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 bg-slate-950 text-white shrink-0 sticky top-0 h-screen border-r border-slate-800">
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight leading-tight">Tejas Collection</h1>
              <p className="text-[11px] text-slate-400">Multi-Service Counter</p>
            </div>
          </div>
        </div>

        {/* Today's Quick Pulse in Sidebar */}
        <div className="px-4 pt-4">
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                Today&apos;s Pulse
              </span>
              {renderSyncBadge()}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <p className="text-[11px] text-slate-400">Collection</p>
                <p className="text-sm font-bold text-white truncate">{formatINR(todayRevenue)}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Net Profit</p>
                <p className="text-sm font-bold text-emerald-400 truncate">
                  {formatINR(todayProfit)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1.5" aria-label="Primary Navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-5 h-5" />
                  {label}
                </span>
                {id === 'counter' && cartCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      active ? 'bg-white text-indigo-700' : 'bg-indigo-500 text-white'
                    }`}
                  >
                    {cartCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* One-Tap Lock App Button */}
        <div className="p-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={onLockApp}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 font-semibold text-sm transition-all"
          >
            <Lock className="w-4 h-4" />
            Lock App
          </button>
        </div>
      </aside>

      {/* Mobile Top App Bar */}
      <header className="md:hidden sticky top-0 z-30 bg-slate-950 text-white px-4 py-3 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Store className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight">Tejas Collection</h1>
            <p className="text-[11px] text-slate-400">
              Today: {formatINR(todayRevenue)} • Profit{' '}
              <span className="text-emerald-400 font-semibold">{formatINR(todayProfit)}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="[&_span]:!text-slate-200 [&_button]:!text-emerald-300">
            {renderSyncBadge(true)}
          </div>
          <button
            type="button"
            onClick={onLockApp}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-bold transition-all shadow-sm"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 min-w-0 pb-24 md:pb-6">
        <div className="max-w-[1440px] mx-auto p-3 sm:p-5 lg:p-6">{children}</div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-lg border-t border-slate-200 pb-safe shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${
                  active ? 'text-indigo-600' : 'text-slate-500 active:text-slate-800'
                }`}
              >
                {active && (
                  <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-indigo-600" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {id === 'counter' && cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </div>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
