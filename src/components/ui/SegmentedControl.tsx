import { useLayoutEffect, useRef, useState } from 'react';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'xs' | 'sm';
  ariaLabel?: string;
}

/**
 * Reusable segmented control with a smoothly gliding active indicator pill.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  ariaLabel,
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const activeButton = buttonRefs.current[value];
    if (!activeButton) return;

    setThumb({
      left: activeButton.offsetLeft,
      width: activeButton.offsetWidth,
      ready: true,
    });
  }, [value, options]);

  const paddingClass = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className="relative inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F0FDF4]/80 p-0.5"
    >
      {/* Sliding active pill */}
      {thumb.ready && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-md bg-[#DCFCE7] shadow-2xs ring-1 ring-[#16A34A]/25 transition-[transform,width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
          style={{
            width: `${thumb.width}px`,
            transform: `translateX(${thumb.left}px)`,
          }}
        />
      )}

      {options.map((opt) => {
        const isActive = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              buttonRefs.current[opt.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onKeyDown={event => {
              const current = options.indexOf(opt);
              const index = event.key === 'ArrowRight' ? (current + 1) % options.length
                : event.key === 'ArrowLeft' ? (current + options.length - 1) % options.length
                : event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : -1;
              if (index < 0) return;
              event.preventDefault();
              const next = options[index].id;
              onChange(next);
              buttonRefs.current[next]?.focus();
            }}
            onClick={() => onChange(opt.id)}
            className={`relative z-10 rounded-md font-medium transition-colors duration-150 cursor-pointer select-none active:scale-[0.98] motion-reduce:active:scale-100 ${paddingClass} ${
              isActive ? 'font-semibold text-[#14532D]' : 'text-[#64748B] hover:text-[#1F2937]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
