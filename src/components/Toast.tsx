import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? 'bg-emerald-950 text-white border-emerald-700'
      : toast.type === 'error'
      ? 'bg-rose-950 text-white border-rose-700'
      : 'bg-slate-900 text-white border-slate-700';

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'error'
      ? AlertCircle
      : Info;

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 animate-pop pointer-events-none">
      <div
        className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-2xl ${styles}`}
      >
        <Icon
          className={`w-5 h-5 shrink-0 mt-0.5 ${
            toast.type === 'success'
              ? 'text-emerald-400'
              : toast.type === 'error'
              ? 'text-rose-400'
              : 'text-sky-400'
          }`}
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">{toast.title}</p>
          {toast.description && (
            <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{toast.description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          aria-label="Close notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
