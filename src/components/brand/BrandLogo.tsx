interface BrandLogoProps {
  size?: 'sm' | 'md';
  showText?: boolean;
  tone?: 'light' | 'dark';
  title?: string;
  subtitle?: string;
}

export function BrandLogo({
  size = 'md',
  showText = true,
  tone = 'light',
  title = 'Rice & Feeds POS',
  subtitle,
}: BrandLogoProps) {
  const boxClass = size === 'sm' ? 'h-7 w-7 rounded-md' : 'h-8 w-8 rounded-lg';
  const iconClass = size === 'sm' ? 'h-4 w-4' : 'h-4.5 w-4.5';
  const isDarkSurface = tone === 'dark';

  return (
    <span className="inline-flex items-center gap-2.5 overflow-hidden text-left">
      <span
        className={`flex ${boxClass} shrink-0 items-center justify-center shadow-xs ${
          isDarkSurface
            ? 'bg-[#16A34A] text-white ring-1 ring-white/20'
            : 'bg-[#15803D] text-white'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={iconClass}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3v18" />
          <path d="M12 7c-2.5 0-4.5-1.5-4.5-4 2.5 0 4.5 1.5 4.5 4Z" />
          <path d="M12 7c2.5 0 4.5-1.5 4.5-4-2.5 0-4.5 1.5-4.5 4Z" />
          <path d="M12 12.5c-2.8 0-5-1.7-5-4.2 2.8 0 5 1.7 5 4.2Z" />
          <path d="M12 12.5c2.8 0 5-1.7 5-4.2-2.8 0-5 1.7-5 4.2Z" />
          <path d="M12 18c-2.8 0-5-1.7-5-4.2 2.8 0 5 1.7 5 4.2Z" />
          <path d="M12 18c2.8 0 5-1.7 5-4.2-2.8 0-5 1.7-5 4.2Z" />
        </svg>
      </span>
      {showText && (
        <span className="min-w-0">
          <span
            className={`block truncate text-[13.5px] font-semibold tracking-[-0.015em] ${
              isDarkSurface ? 'text-white' : 'text-[#1F2937]'
            }`}
          >
            {title}
          </span>
          {subtitle && (
            <span
              className={`block truncate text-[11px] font-normal ${
                isDarkSurface ? 'text-[#DCFCE7]/80' : 'text-[#64748B]'
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
