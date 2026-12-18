import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'warning' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const STYLE_MAP: Record<ToastType, { border: string; icon: React.ReactNode }> = {
  success: {
    border: 'border-emerald-700/70 bg-slate-900/95',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />,
  },
  warning: {
    border: 'border-amber-700/70 bg-slate-900/95',
    icon: <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />,
  },
  error: {
    border: 'border-rose-700/70 bg-slate-900/95',
    icon: <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />,
  },
  info: {
    border: 'border-blue-700/70 bg-slate-900/95',
    icon: <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />,
  },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const cfg = STYLE_MAP[toast.type];
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-xl border shadow-2xl backdrop-blur-md animate-toast-in ${cfg.border}`}
          >
            {cfg.icon}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-100 leading-snug">{toast.title}</p>
              {toast.message && (
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{toast.message}</p>
              )}
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="p-0.5 rounded text-slate-500 hover:text-slate-200 transition-colors"
              aria-label="Cerrar notificación"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
