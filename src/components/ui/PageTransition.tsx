import type { ReactNode } from 'react';

interface PageTransitionProps {
  transitionKey: string;
  children: ReactNode;
  className?: string;
}

/**
 * Applies a subtle fade + 6px vertical entrance only when `transitionKey` changes
 * (switching modules), avoiding replays during same-page updates.
 */
export function PageTransition({
  transitionKey,
  children,
  className = '',
}: PageTransitionProps) {
  return (
    <div key={transitionKey} className={`animate-saas-page ${className}`.trim()}>
      {children}
    </div>
  );
}
