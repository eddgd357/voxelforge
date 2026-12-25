import { useEffect, useRef, useState } from 'react';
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
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className={cls} aria-hidden="true" />;
    case 'error':
      return <XCircle className={cls} aria-hidden="true" />;
    default:
      return <Info className={cls} aria-hidden="true" />;
  }
}

export function ToastContainer() {
  const toasts = useVoxelStore((s) => s.toasts);
  const removeToast = useVoxelStore((s) => s.removeToast);
  const pauseToast = useVoxelStore((s) => s.pauseToast);
  const resumeToast = useVoxelStore((s) => s.resumeToast);

  const supportsPopover =
    typeof HTMLElement !== 'undefined' &&
    Object.hasOwn(HTMLElement.prototype, 'popover');

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const announcedIdsRef = useRef<Set<string>>(new Set());
  const announcementSeqRef = useRef(0);
  const dismissRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [liveMessage, setLiveMessage] = useState('');

  // Synchronize native top-layer `popover="manual"` container visibility
  useEffect(() => {
    if (!supportsPopover) return;
    const el = popoverRef.current;
    if (!el) return;

    if (toasts.length > 0) {
      if (!el.matches(':popover-open')) {
        try {
          el.showPopover();
        } catch {
          // Ignore if already open or not yet connected
        }
      }
    } else if (el.matches(':popover-open')) {
      try {
        el.hidePopover();
      } catch {
        // Ignore if already hidden
      }
    }
  }, [supportsPopover, toasts.length]);

  // Announce newly added toasts via `document.ariaNotify` with ARIA live region fallback
  useEffect(() => {
    const activeIds = new Set(toasts.map((t) => t.id));
    for (const id of announcedIdsRef.current) {
      if (!activeIds.has(id)) {
        announcedIdsRef.current.delete(id);
      }
    }

    const newlyAdded = toasts.filter((t) => !announcedIdsRef.current.has(t.id));
    if (newlyAdded.length === 0) return;

    const doc = document as Document & { ariaNotify?: (msg: string) => void };
    const hasAriaNotify = typeof doc.ariaNotify === 'function';

    for (const toast of newlyAdded) {
      announcedIdsRef.current.add(toast.id);
      if (hasAriaNotify) {
        doc.ariaNotify?.(toast.message);
      } else {
        announcementSeqRef.current += 1;
        const suffix = announcementSeqRef.current % 2 === 0 ? '\u200B' : '';
        setLiveMessage(`${toast.message}${suffix}`);
      }
    }
  }, [toasts]);

  const handleDismiss = (id: string, index: number) => {
    const currentButton = dismissRefs.current.get(id);
    const wasFocused =
      currentButton !== undefined && document.activeElement === currentButton;
    const nextToast = toasts[index + 1] ?? toasts[index - 1] ?? null;

    removeToast(id);

    if (wasFocused && nextToast) {
      requestAnimationFrame(() => {
        dismissRefs.current.get(nextToast.id)?.focus();
      });
    }
  };

  const toastCards = toasts.map((toast, index) => {
    const style = TOAST_STYLES[toast.kind];
    return (
      <div
        key={toast.id}
        onMouseEnter={() => pauseToast(toast.id)}
        onMouseLeave={() => resumeToast(toast.id)}
        onFocusCapture={() => pauseToast(toast.id)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            resumeToast(toast.id);
          }
        }}
        className={`pointer-events-auto flex w-full max-w-[min(360px,calc(100vw-2rem))] items-start gap-2.5 rounded-lg border px-3 py-2.5 shadow-2xl shadow-black/60 backdrop-blur-md motion-safe:transition-all ${style.border} ${style.bg}`}
      >
        <div className="mt-0.5 shrink-0">
          <ToastIcon kind={toast.kind} />
        </div>
        <p className="min-w-0 flex-1 break-words text-xs leading-relaxed text-slate-100">
          {toast.message}
        </p>
        <button
          ref={(node) => {
            if (node) {
              dismissRefs.current.set(toast.id, node);
            } else {
              dismissRefs.current.delete(toast.id);
            }
          }}
          type="button"
          onClick={() => handleDismiss(toast.id, index)}
          aria-label="Dismiss notification"
          className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  });

  return (
    <div role="region" aria-label="Notifications">
      <div
        className="visually-hidden"
        aria-live="polite"
        aria-atomic="true"
      >
        {liveMessage}
      </div>

      {supportsPopover ? (
        <div
          ref={popoverRef}
          {...({ popover: 'manual' } as Record<string, string>)}
          className="mwg-toast-region"
        >
          {toastCards}
        </div>
      ) : (
        toasts.length > 0 && (
          <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
            {toastCards}
          </div>
        )
      )}
    </div>
  );
}
