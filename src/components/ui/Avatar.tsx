interface AvatarProps {
  initials: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function Avatar({ initials, size = 'md', className = '' }: AvatarProps) {
  const sizeClass = size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-8 w-8 text-xs';
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#15803D] font-semibold text-white ring-2 ring-[#DCFCE7] ${sizeClass} ${className}`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}
