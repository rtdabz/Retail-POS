import type { ReactNode } from 'react';
import { Button } from '../Button';
import { ModalBody } from './ModalBody';
import { ModalFooter } from './ModalFooter';
import { ModalHeader } from './ModalHeader';
import { SaaSModal, type ModalSize } from './SaaSModal';

export interface DetailsModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  size?: ModalSize;
  maxWidthClass?: string;
  footer?: ReactNode;
  leftFooterContent?: ReactNode;
  showFooter?: boolean;
  closeLabel?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Standardized inspection / summary modal for receipts, purchase orders, and entity previews.
 */
export function DetailsModal({
  open,
  onClose,
  title,
  description,
  icon,
  badge,
  size = 'md',
  maxWidthClass,
  footer,
  leftFooterContent,
  showFooter = true,
  closeLabel = 'Close',
  closeOnBackdropClick = true,
  closeOnEscape = true,
  bodyClassName = 'space-y-4',
  children,
}: DetailsModalProps) {
  return (
    <SaaSModal
      open={open}
      onClose={onClose}
      size={size}
      maxWidthClass={maxWidthClass}
      closeOnBackdropClick={closeOnBackdropClick}
      closeOnEscape={closeOnEscape}
      hasDescription={Boolean(description)}
    >
      <ModalHeader
        title={title}
        description={description}
        icon={icon}
        badge={badge}
      />

      <ModalBody className={bodyClassName}>{children}</ModalBody>

      {showFooter && (
        <ModalFooter leftContent={leftFooterContent}>
          {footer ?? (
            <Button variant="outline" size="sm" onClick={onClose}>
              {closeLabel}
            </Button>
          )}
        </ModalFooter>
      )}
    </SaaSModal>
  );
}
