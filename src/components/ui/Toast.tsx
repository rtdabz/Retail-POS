import { CheckCircle2, X } from 'lucide-react';
import { useEffect } from 'react';
import { useAnimatedPresence } from '../../hooks/useAnimatedPresence';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
}

/**
 * Lightweight SaaS toast notification anchored at the top with a 3-second auto-dismiss timer.
 */
export function Toast({ message, onDismiss, durationMs = 3000 }: ToastProps) {
  const open = message !== null;
  const { shouldRender, isVisible } = useAnimatedPresence(open, 180);

  useEffect(() => {
    if (!open || durationMs <= 0) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [open, message, durationMs, onDismiss]);

  if (!shouldRender) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-4 left-1/2 z-[70] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2.5 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs font-medium text-[#1F2937] shadow-lg transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none print:hidden ${
        isVisible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'pointer-events-none opacity-0 -translate-y-2 scale-[0.98]'
      }`}
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="ml-1 rounded p-0.5 text-[#64748B] transition-colors hover:bg-[#DCFCE7]/60 hover:text-[#14532D] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      {open && durationMs > 0 && (
        <span
          key={message ?? 'toast'}
          aria-hidden="true"
          className="rf-toast-timer pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[#16A34A]"
          style={{ animation: `rf-toast-shrink ${durationMs}ms linear forwards` }}
        />
      )}
    </div>
  );
}
