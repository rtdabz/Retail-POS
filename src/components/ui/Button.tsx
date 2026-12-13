import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-green text-white hover:bg-forest-900 active:bg-[#14532D] shadow-xs border border-primary-green',
  secondary:
    'bg-[#DCFCE7] text-[#14532D] hover:bg-[#DCFCE7]/80 active:bg-[#BBF7D0] border border-[#16A34A]/20',
  outline:
    'bg-white text-[#1F2937] hover:bg-[#F0FDF4] active:bg-[#DCFCE7]/60 border border-[#E2E8F0] shadow-2xs',
  ghost:
    'bg-transparent text-[#64748B] hover:bg-[#F0FDF4] hover:text-[#14532D] border border-transparent',
  danger:
    'bg-[#DC2626] text-white hover:bg-[#B91C1C] active:bg-[#991B1B] shadow-xs border border-[#DC2626] focus-visible:ring-[#DC2626]/30',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-3.5 text-sm rounded-lg gap-2',
};

export function Button({
  variant = 'outline',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={Boolean(disabled || isLoading)}
      aria-busy={isLoading || undefined}
      className={`inline-flex items-center justify-center font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.985] motion-reduce:active:scale-100 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/35 disabled:pointer-events-none disabled:opacity-50 cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />}
      {children}
    </button>
  );
}
