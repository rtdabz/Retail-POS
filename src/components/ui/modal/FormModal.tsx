import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { Button } from '../Button';
import { ModalBody } from './ModalBody';
import { ModalFooter } from './ModalFooter';
import { ModalHeader } from './ModalHeader';
import { SaaSModal, type ModalSize } from './SaaSModal';

export interface FormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void | Promise<void>;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  size?: ModalSize;
  maxWidthClass?: string;
  submitLabel?: string;
  cancelLabel?: string;
  submitVariant?: 'primary' | 'danger';
  submitDisabled?: boolean;
  isSubmitting?: boolean;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  showCloseButton?: boolean;
  hideFooter?: boolean;
  error?: string | null;
  leftFooterContent?: ReactNode;
  extraFooterActions?: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Standardized form modal with pinned header & sticky footer,
 * async submission lock, duplicate submit guard, and error display.
 */
export function FormModal({
  open,
  onClose,
  onSubmit,
  title,
  description,
  icon,
  badge,
  size = 'md',
  maxWidthClass,
  submitLabel = 'Save Changes',
  cancelLabel = 'Cancel',
  submitVariant = 'primary',
  submitDisabled = false,
  isSubmitting = false,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  showCloseButton = true,
  hideFooter = false,
  error,
  leftFooterContent,
  extraFooterActions,
  initialFocusRef,
  bodyClassName = 'space-y-4',
  children,
}: FormModalProps) {
  const [serverError, setServerError] = useState('');
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setServerError('');
      setPendingSubmit(false);
    }
  }, [open]);

  const busy = Boolean(isSubmitting || pendingSubmit);

  const handleFormSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || submitDisabled) return;

    try {
      setServerError('');
      const result = onSubmit(e);
      if (result && typeof (result as Promise<void>).then === 'function') {
        setPendingSubmit(true);
        await result;
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      if (mountedRef.current) {
        setPendingSubmit(false);
      }
    }
  };

  return (
    <SaaSModal
      open={open}
      onClose={onClose}
      size={size}
      maxWidthClass={maxWidthClass}
      closeOnBackdropClick={closeOnBackdropClick}
      closeOnEscape={closeOnEscape}
      preventClose={busy}
      hasDescription={Boolean(description)}
      initialFocusRef={initialFocusRef}
    >
      <ModalHeader
        title={title}
        description={description}
        icon={icon}
        badge={badge}
        showCloseButton={showCloseButton}
      />

      <form
        onSubmit={handleFormSubmit}
        noValidate
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        <ModalBody className={bodyClassName}>
          {children}
          {(serverError || error) && (
            <div
              role="alert"
              className="rounded-lg border border-[#DC2626]/30 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]"
            >
              {serverError || error}
            </div>
          )}
        </ModalBody>

        {!hideFooter && (
          <ModalFooter leftContent={leftFooterContent}>
            {extraFooterActions}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={onClose}
            >
              {cancelLabel}
            </Button>
            <Button
              type="submit"
              variant={submitVariant}
              size="sm"
              isLoading={busy}
              disabled={submitDisabled || busy}
            >
              {submitLabel}
            </Button>
          </ModalFooter>
        )}
      </form>
    </SaaSModal>
  );
}
