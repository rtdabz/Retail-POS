import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useModalContext } from './SaaSModal';

export interface ModalHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  showCloseButton?: boolean;
  onClose?: () => void;
  closeDisabled?: boolean;
  className?: string;
}

export function ModalHeader({
  title,
  description,
  icon,
  badge,
  showCloseButton = true,
  onClose,
  closeDisabled,
  className = '',
}: ModalHeaderProps) {
  const ctx = useModalContext();
  const handleClose = onClose ?? ctx?.onClose;
  const isDisabled = closeDisabled ?? ctx?.preventClose ?? false;

  return (
    <div
      className={`flex shrink-0 items-start justify-between gap-4 border-b border-[#E2E8F0]/80 px-5 py-4 dark:border-zinc-800 ${className}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F0FDF4] text-[#14532D] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id={ctx?.titleId}
              className="text-sm font-semibold leading-5 text-[#1F2937] dark:text-zinc-50"
            >
              {title}
            </h2>
            {badge}
          </div>
          {description && (
            <p
              id={ctx?.descriptionId}
              className="mt-0.5 text-xs leading-4 text-[#64748B] dark:text-zinc-400"
            >
              {description}
            </p>
          )}
        </div>
      </div>

      {showCloseButton && handleClose && (
        <button
          type="button"
          data-modal-close="true"
          disabled={isDisabled}
          onClick={handleClose}
          aria-label="Close modal"
          className="rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-[#F0FDF4] hover:text-[#14532D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/35 disabled:pointer-events-none disabled:opacity-40 cursor-pointer dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
