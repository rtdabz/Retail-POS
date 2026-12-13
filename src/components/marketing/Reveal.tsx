import type { ReactNode } from 'react';
import { useInView } from '../../hooks/useInView';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface RevealProps {
  children: ReactNode;
  delayMs?: number;
  durationMs?: number;
  yOffset?: number;
  className?: string;
}

/**
 * Subtle viewport reveal wrapper using opacity + transform transitions.
 * Automatically renders static content without delay under `prefers-reduced-motion`.
 */
export function Reveal({
  children,
  delayMs = 0,
  durationMs = 420,
  yOffset = 10,
  className = '',
}: RevealProps) {
  const reducedMotion = useReducedMotion();
  const { ref, isInView } = useInView<HTMLDivElement>();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform] will-change-[opacity,transform] ${className}`.trim()}
      style={{
        opacity: isInView ? 1 : 0,
        transform: isInView ? 'translate3d(0, 0, 0)' : `translate3d(0, ${yOffset}px, 0)`,
        transitionDuration: `${durationMs}ms`,
        transitionDelay: isInView ? `${delayMs}ms` : '0ms',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {children}
    </div>
  );
}
