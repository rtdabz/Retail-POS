import type { ReactNode } from 'react';

export interface ModalFooterProps {
  children: ReactNode;
  leftContent?: ReactNode;
  className?: string;
}

export function ModalFooter({
  children,
  leftContent,
  className = '',
}: ModalFooterProps) {
  return (
    <div
      className={`flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0]/80 bg-[#F0FDF4]/60 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/90 ${className}`}
    >
      {leftContent ? <div className="min-w-0 text-xs text-[#64748B]">{leftContent}</div> : <span />}
      <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>
    </div>
  );
}
