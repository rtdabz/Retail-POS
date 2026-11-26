import type { ReactNode } from 'react';
import { useAnimatedPresence } from '../../hooks/useAnimatedPresence';

interface AnimatedPopoverProps {
  open: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Reusable dropdown / popover container with crisp 160ms fade + slide + scale transition.
 */
export function AnimatedPopover({ open, children, className = '' }: AnimatedPopoverProps) {
  const { shouldRender, isVisible } = useAnimatedPresence(open, 160);

  if (!shouldRender) return null;

  return (
    <div
      className={`origin-top-right transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
        isVisible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'pointer-events-none opacity-0 -translate-y-1 scale-[0.98]'
      } ${className}`}
    >
      {children}
    </div>
  );
}
