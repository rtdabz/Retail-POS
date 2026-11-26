import { X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAnimatedPresence } from '../../hooks/useAnimatedPresence';
import { useModalBehavior } from '../../hooks/useModalBehavior';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  widthClass?: string;
  closeOnBackdropClick?: boolean;
}

/**
 * Slide-over SaaS inspection drawer sharing the global modal behavior
 * (portal rendering, focus trap, focus restoration, Escape stacking, scroll lock).
 */
export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  widthClass = 'max-w-lg',
  closeOnBackdropClick = true,
}: DrawerProps) {
  const { shouldRender, isVisible } = useAnimatedPresence(open, 220);
  const instanceId = useId();
  const titleId = `${instanceId}-title`;
  const descriptionId = `${instanceId}-description`;

  const { panelRef, handleBackdropMouseDown, handleBackdropClick } = useModalBehavior({
    open,
    onClose,
    closeOnBackdropClick,
  });

  if (!shouldRender) return null;

  const drawerNode = (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
    >
      <div
        onMouseDown={handleBackdropMouseDown}
        onClick={handleBackdropClick}
        aria-hidden="true"
        className={`fixed inset-0 bg-zinc-950/40 transition-opacity duration-220 ease-out motion-reduce:transition-none [transform:translateZ(0)] ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        className={`relative z-10 flex h-full w-full ${widthClass} flex-col border-l border-[#E2E8F0] bg-white shadow-2xl outline-none transition-transform duration-240 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none dark:border-zinc-800 dark:bg-zinc-900 ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E2E8F0]/80 px-5 py-4 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-sm font-semibold text-[#1F2937] dark:text-zinc-50">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-0.5 text-xs text-[#64748B] dark:text-zinc-400">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            data-modal-close="true"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-[#F0FDF4] hover:text-[#14532D] cursor-pointer dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#E2E8F0]/80 bg-[#F0FDF4]/60 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/90">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return drawerNode;
  }

  return createPortal(drawerNode, document.body);
}
