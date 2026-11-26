import type { ReactNode } from 'react';

export type BadgeVariant = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[#F1F5F9] text-[#475569] ring-[#E2E8F0]',
  brand: 'bg-[#DCFCE7] text-[#14532D] ring-[#16A34A]/25',
  success: 'bg-[#DCFCE7] text-[#15803D] ring-[#16A34A]/25',
  warning: 'bg-amber-50 text-[#D97706] ring-[#D97706]/25',
  danger: 'bg-red-50 text-[#DC2626] ring-[#DC2626]/25',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[#64748B]',
  brand: 'bg-[#16A34A]',
  success: 'bg-[#15803D]',
  warning: 'bg-[#D97706]',
  danger: 'bg-[#DC2626]',
};

export function Badge({
  children,
  variant = 'neutral',
  dot = false,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium leading-4 ring-1 ring-inset ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant]}`} />}
      {children}
    </span>
  );
}
