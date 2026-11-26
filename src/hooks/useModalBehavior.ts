import { useEffect, useId, useRef, type MouseEvent, type RefObject } from 'react';

const modalStack: string[] = [];
let activeLockCount = 0;
let prevBodyOverflow = '';
let prevBodyPaddingRight = '';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });
}

function acquireBodyScrollLock(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (activeLockCount === 0) {
    prevBodyOverflow = document.body.style.overflow;
    prevBodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPadding = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';
  }
  activeLockCount += 1;
}

function releaseBodyScrollLock(): void {
  if (typeof document === 'undefined') return;
  activeLockCount = Math.max(0, activeLockCount - 1);
  if (activeLockCount === 0) {
    document.body.style.overflow = prevBodyOverflow;
    document.body.style.paddingRight = prevBodyPaddingRight;
  }
}

export interface UseModalBehaviorOptions {
  open: boolean;
  onClose: () => void;
  closeOnEscape?: boolean;
  closeOnBackdropClick?: boolean;
  preventClose?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Shared modal interaction controller:
 * - Stack-aware Escape handling (closes only the top-most modal)
 * - Background scroll locking with scrollbar compensation
 * - Tab / Shift+Tab focus trap and focus restoration on close
 * - Drag-safe backdrop click handling and submission close guard
 */
export function useModalBehavior({
  open,
  onClose,
  closeOnEscape = true,
  closeOnBackdropClick = true,
  preventClose = false,
  initialFocusRef,
}: UseModalBehaviorOptions) {
  const modalId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerElementRef = useRef<HTMLElement | null>(null);
  const mouseDownOnBackdropRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    modalStack.push(modalId);
    acquireBodyScrollLock();

    triggerElementRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.requestAnimationFrame(() => {
      const explicitTarget = initialFocusRef?.current;
      if (explicitTarget && explicitTarget.isConnected) {
        explicitTarget.focus();
        return;
      }

      const panel = panelRef.current;
      if (!panel) return;
      const focusables = getFocusableElements(panel);
      // Prefer placing initial focus inside a form field or primary interactive element over the X button
      const preferredTarget =
        focusables.find((el) => el.dataset.modalClose !== 'true') ?? focusables[0];
      if (preferredTarget) {
        preferredTarget.focus();
      } else {
        panel.focus();
      }
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (modalStack[modalStack.length - 1] !== modalId) return;

      if (e.key === 'Escape') {
        if (closeOnEscape && !preventClose) {
          e.preventDefault();
          e.stopPropagation();
          onCloseRef.current();
        }
        return;
      }

      if (e.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!active || !panel.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
          return;
        }

        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown, true);
      const stackIdx = modalStack.lastIndexOf(modalId);
      if (stackIdx !== -1) {
        modalStack.splice(stackIdx, 1);
      }
      releaseBodyScrollLock();

      const trigger = triggerElementRef.current;
      if (trigger && trigger.isConnected) {
        window.requestAnimationFrame(() => {
          if (trigger.isConnected) {
            trigger.focus();
          }
        });
      }
      triggerElementRef.current = null;
    };
  }, [open, modalId, closeOnEscape, preventClose, initialFocusRef]);

  const handleBackdropMouseDown = (e: MouseEvent<HTMLElement>) => {
    mouseDownOnBackdropRef.current = e.target === e.currentTarget;
  };

  const handleBackdropClick = (e: MouseEvent<HTMLElement>) => {
    const startedOnBackdrop = mouseDownOnBackdropRef.current;
    mouseDownOnBackdropRef.current = false;
    if (!startedOnBackdrop || e.target !== e.currentTarget) return;
    if (closeOnBackdropClick && !preventClose) {
      onCloseRef.current();
    }
  };

  return {
    modalId,
    panelRef,
    handleBackdropMouseDown,
    handleBackdropClick,
  };
}
