import type { ReactNode } from 'react';
import { ModalBody, ModalFooter, ModalHeader, SaaSModal, type ModalSize } from './modal';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  maxWidthClass?: string;
  closeOnBackdropClick?: boolean;
}

/**
 * Accessible modal dialog powered by the global SaaSModal foundation.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  maxWidthClass,
  closeOnBackdropClick = true,
}: DialogProps) {
  return (
    <SaaSModal
      open={open}
      onClose={onClose}
      size={size}
      maxWidthClass={maxWidthClass}
      closeOnBackdropClick={closeOnBackdropClick}
      hasDescription={Boolean(description)}
    >
      <ModalHeader title={title} description={description} />
      <ModalBody>{children}</ModalBody>
      {footer && <ModalFooter>{footer}</ModalFooter>}
    </SaaSModal>
  );
}
