import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <section
      className={`rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(20,83,45,0.04)] transition-[border-color,box-shadow] duration-200 ${className}`}
    >
      {children}
    </section>
  );
}

interface CardHeaderProps {
  children: ReactNode;
  className?: string;
}

export function CardHeader({ children, className = '' }: CardHeaderProps) {
  return (
    <div className={`flex items-start justify-between gap-4 border-b border-[#E2E8F0]/80 px-5 py-3.5 ${className}`}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`text-[14px] font-semibold tracking-[-0.01em] text-[#1F2937] ${className}`}>
      {children}
    </h2>
  );
}

export function CardDescription({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={`mt-0.5 text-xs text-[#64748B] ${className}`}>{children}</p>;
}

export function CardContent({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}
