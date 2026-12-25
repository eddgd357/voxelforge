import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useVoxelStore } from '@/store/useVoxelStore';
import type { ToastKind } from '@/store/useVoxelStore';

const TOAST_STYLES: Record<
  ToastKind,
  { border: string; iconColor: string; bg: string }
> = {
  success: {
    border: 'border-emerald-500/35',
    iconColor: 'text-emerald-400',
    bg: 'bg-[#0f131c]/95',
  },
  info: {
    border: 'border-sky-400/35',
    iconColor: 'text-sky-400',
    bg: 'bg-[#0f131c]/95',
  },
  warning: {
    border: 'border-amber-500/40',
    iconColor: 'text-amber-400',
    bg: 'bg-[#0f131c]/95',
  },
  error: {
    border: 'border-rose-500/40',
    iconColor: 'text-rose-400',
    bg: 'bg-[#0f131c]/95',
  },
};

function ToastIcon({ kind }: { kind: ToastKind }) {
  const cls = `h-4 w-4 shrink-0 ${TOAST_STYLES[kind].iconColor}`;
  switch (kind) {
    case 'success':
      return <CheckCircle2 className={cls} />;
    case 'warning':
      return <AlertTriangle className={cls} />;
    case 'error':
      return <XCircle className={cls} />;
    default:
      return <Info className={cls} />;
  }
}

export function ToastContainer() {
  const toasts = useVoxelStore((s) => s.toasts);
  const removeToast = useVoxelStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-14 right-4 z-50 flex flex-col gap-2 pointer-events-none max-w-xs w-full"
    >
      {toasts.map((toast) => {
        const style = TOAST_STYLES[toast.kind];
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-3 py-2.5 shadow-2xl shadow-black/60 backdrop-blur-md transition-all ${style.border} ${style.bg}`}
          >
            <div className="mt-0.5">
              <ToastIcon kind={toast.kind} />
            </div>
            <p className="flex-1 text-xs leading-relaxed text-slate-100">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
