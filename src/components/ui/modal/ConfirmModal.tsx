import { AlertTriangle } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../Button';
import { ModalBody } from './ModalBody';
import { ModalFooter } from './ModalFooter';
import { ModalHeader } from './ModalHeader';
import { SaaSModal, type ModalSize } from './SaaSModal';

export interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: ReactNode;
  description?: ReactNode;
  message?: ReactNode;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger' | 'warning';
  icon?: ReactNode;
  isLoading?: boolean;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  size?: ModalSize;
}

/**
 * Confirmation modal for critical actions (destructive resets, refunds, sign-out)
 * with submission loading guard and keyboard accessibility.
 */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  message,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  icon,
  isLoading = false,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  size = 'sm',
}: ConfirmModalProps) {
  const [pendingConfirm, setPendingConfirm] = useState(false);
  const mountedRef = useRef(true);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setPendingConfirm(false);
    }
  }, [open]);

  const busy = Boolean(isLoading || pendingConfirm);

  const handleConfirm = async () => {
    if (busy) return;
    try {
      const result = onConfirm();
      if (result && typeof (result as Promise<void>).then === 'function') {
        setPendingConfirm(true);
        await result;
      }
    } finally {
      if (mountedRef.current) {
        setPendingConfirm(false);
      }
    }
  };

  const resolvedIcon =
    icon ??
    (tone === 'danger' ? (
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-[#DC2626]">
        <AlertTriangle className="h-4 w-4" />
      </span>
    ) : tone === 'warning' ? (
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-[#D97706]">
        <AlertTriangle className="h-4 w-4" />
      </span>
    ) : undefined);

  return (
    <SaaSModal
      open={open}
      onClose={onClose}
      size={size}
      closeOnBackdropClick={closeOnBackdropClick}
      closeOnEscape={closeOnEscape}
      preventClose={busy}
      hasDescription={Boolean(description)}
      initialFocusRef={tone === 'danger' ? cancelBtnRef : undefined}
    >
      <ModalHeader
        title={title}
        description={description}
        icon={resolvedIcon}
      />

      {(message || children) && (
        <ModalBody>{message ?? children}</ModalBody>
      )}

      <ModalFooter>
        <Button
          ref={cancelBtnRef}
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={onClose}
        >
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={tone === 'danger' ? 'danger' : 'primary'}
          size="sm"
          isLoading={busy}
          disabled={busy}
          onClick={handleConfirm}
        >
          {confirmLabel}
        </Button>
      </ModalFooter>
    </SaaSModal>
  );
}
