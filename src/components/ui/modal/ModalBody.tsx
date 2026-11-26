import type { ReactNode } from 'react';

export interface ModalBodyProps {
  children: ReactNode;
  className?: string;
}

export function ModalBody({ children, className = '' }: ModalBodyProps) {
  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto px-5 py-4 text-xs leading-5 text-[#64748B] dark:text-zinc-300 ${className}`}
    >
      {children}
    </div>
  );
}
