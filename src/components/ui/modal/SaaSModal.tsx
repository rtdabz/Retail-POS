import { createContext, useContext, useId, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useAnimatedPresence } from '../../../hooks/useAnimatedPresence';
import { useModalBehavior } from '../../../hooks/useModalBehavior';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-5xl',
  full: 'max-w-[calc(100vw-2rem)]',
};

interface ModalContextValue {
  titleId: string;
  descriptionId: string;
  onClose: () => void;
  preventClose: boolean;
  hasDescription: boolean;
}

const ModalContext = createContext<ModalContextValue | null>(null);

export function useModalContext(): ModalContextValue | null {
  return useContext(ModalContext);
}

export interface SaaSModalProps {
  open: boolean;
  onClose: () => void;
  size?: ModalSize;
  maxWidthClass?: string;
  maxHeightClass?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  preventClose?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  hasDescription?: boolean;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

const MODAL_TRANSITION_MS = 220;

/**
 * Centered SaaS modal shell with portal rendering, hardware-safe transitions,
 * scroll locking, focus management, and constrained scrollable height.
 */
export function SaaSModal({
  open,
  onClose,
  size = 'md',
  maxWidthClass,
  maxHeightClass = 'max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.5rem)]',
  closeOnBackdropClick = true,
  closeOnEscape = true,
  preventClose = false,
  initialFocusRef,
  hasDescription = false,
  ariaLabel,
  className = '',
  children,
}: SaaSModalProps) {
  const { shouldRender, isVisible } = useAnimatedPresence(open, MODAL_TRANSITION_MS);
  const instanceId = useId();
  const titleId = `${instanceId}-title`;
  const descriptionId = `${instanceId}-description`;

  const { panelRef, handleBackdropMouseDown, handleBackdropClick } = useModalBehavior({
    open,
    onClose,
    closeOnEscape,
    closeOnBackdropClick,
    preventClose,
    initialFocusRef,
  });

  if (!shouldRender) return null;

  const widthClass = maxWidthClass ?? SIZE_CLASSES[size];

  const modalNode = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : titleId}
      aria-describedby={hasDescription ? descriptionId : undefined}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
    >
      {/* Hardware-isolated backdrop layer (no backdrop-blur to prevent Electron/Chromium repaint flicker) */}
      <div
        aria-hidden="true"
        onMouseDown={handleBackdropMouseDown}
        onClick={handleBackdropClick}
        className={`fixed inset-0 bg-zinc-950/45 transition-opacity duration-200 ease-out motion-reduce:transition-none [transform:translateZ(0)] ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Centered surface */}
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`relative z-10 flex w-full ${widthClass} ${maxHeightClass} flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-[#1F2937] shadow-[0_24px_60px_-15px_rgba(20,83,45,0.22)] outline-none transition-[opacity,transform] duration-220 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 ${
          isVisible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-1.5 scale-[0.97]'
        } ${className}`}
      >
        <ModalContext.Provider
          value={{
            titleId,
            descriptionId,
            onClose,
            preventClose,
            hasDescription,
          }}
        >
          {children}
        </ModalContext.Provider>
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalNode;
  }

  return createPortal(modalNode, document.body);
}
