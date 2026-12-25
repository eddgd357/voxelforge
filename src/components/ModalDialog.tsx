import { useEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  maxWidth?: string;
  className?: string;
  children: ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  maxWidth,
  className,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Synchronize React `open` state with native top-layer `<dialog>` methods
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Light-dismiss fallback when `<dialog closedby="any">` is not supported natively
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (
      typeof HTMLDialogElement === 'undefined' ||
      'closedBy' in HTMLDialogElement.prototype
    ) {
      return;
    }

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    const handlePointerCancel = () => {
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    dialog.addEventListener('pointercancel', handlePointerCancel);

    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
      dialog.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, []);

  const handleNativeClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (open) {
      onCloseRef.current();
    }
  };

  const style: CSSProperties | undefined = maxWidth
    ? ({ '--mwg-dialog-max-width': maxWidth } as CSSProperties)
    : undefined;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      onClose={handleNativeClose}
      style={style}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={className ? `mwg-dialog ${className}` : 'mwg-dialog'}
    >
      {children}
    </dialog>
  );
}
