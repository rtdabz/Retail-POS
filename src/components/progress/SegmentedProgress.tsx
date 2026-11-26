import { PROGRESS_ANIMATION_CONFIG } from '../analytics/chartConfig';
import { useProgressAnimation } from '../../hooks/useProgressAnimation';
import { SegmentedProgressSkeleton } from '../skeletons/ProgressSkeleton';

export interface ProgressSegment {
  id: string;
  label: string;
  value: number;
  colorClass?: string;
  dotClass?: string;
  supportingText?: string;
}

interface SegmentedProgressProps {
  segments: ProgressSegment[];
  total?: number;
  size?: 'sm' | 'md';
  showLegend?: boolean;
  isLoading?: boolean;
  durationMs?: number;
  startDelayMs?: number;
  className?: string;
  ariaLabel?: string;
}

const DEFAULT_SEGMENT_COLORS = [
  { fill: 'bg-[#16A34A]', dot: 'bg-[#16A34A]' },
  { fill: 'bg-[#15803D]', dot: 'bg-[#15803D]' },
  { fill: 'bg-[#14532D]', dot: 'bg-[#14532D]' },
  { fill: 'bg-[#64748B]', dot: 'bg-[#64748B]' },
  { fill: 'bg-[#94A3B8]', dot: 'bg-[#94A3B8]' },
];

export function SegmentedProgress({
  segments,
  total,
  size = 'md',
  showLegend = true,
  isLoading = false,
  durationMs = PROGRESS_ANIMATION_CONFIG.durationMs,
  startDelayMs = PROGRESS_ANIMATION_CONFIG.startDelayMs,
  className = '',
  ariaLabel = 'Segmented progress',
}: SegmentedProgressProps) {
  const computedTotal =
    total !== undefined
      ? total
      : segments.reduce((sum, seg) => sum + Math.max(0, seg.value), 0);

  const hasData = computedTotal > 0 && segments.some((s) => s.value > 0);

  const { fillPercent, transitionDuration } = useProgressAnimation({
    targetPercent: hasData ? 100 : 0,
    durationMs,
    startDelayMs,
    isReady: !isLoading,
  });

  if (isLoading) {
    return <SegmentedProgressSkeleton segments={Math.max(2, segments.length)} showLegend={showLegend} />;
  }

  const heightClass = size === 'sm' ? 'h-1.5' : 'h-2';
  const scaleFactor = fillPercent / 100;

  return (
    <div className={`space-y-2 ${className}`}>
      <div
        role="img"
        aria-label={ariaLabel}
        className={`flex w-full overflow-hidden rounded-full bg-[#DCFCE7]/80 ${heightClass}`}
      >
        {hasData &&
          segments.map((seg, index) => {
            const safeVal = Math.max(0, seg.value);
            const pct = (safeVal / computedTotal) * 100 * scaleFactor;
            const fallback = DEFAULT_SEGMENT_COLORS[index % DEFAULT_SEGMENT_COLORS.length];

            return (
              <div
                key={seg.id}
                title={`${seg.label}: ${Math.round((safeVal / computedTotal) * 100)}%`}
                className={`h-full first:rounded-l-full last:rounded-r-full ${
                  seg.colorClass ?? fallback.fill
                }`}
                style={{
                  width: `${pct}%`,
                  transitionProperty: 'width',
                  transitionDuration,
                  transitionTimingFunction: PROGRESS_ANIMATION_CONFIG.easing,
                }}
              />
            );
          })}
      </div>

      {showLegend && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {segments.map((seg, index) => {
            const safeVal = Math.max(0, seg.value);
            const pct = computedTotal > 0 ? Math.round((safeVal / computedTotal) * 100) : 0;
            const fallback = DEFAULT_SEGMENT_COLORS[index % DEFAULT_SEGMENT_COLORS.length];

            return (
              <div key={seg.id} className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600">
                <span className={`h-2 w-2 rounded-full ${seg.dotClass ?? fallback.dot}`} />
                <span className="font-medium text-zinc-700">{seg.label}</span>
                <span className="tabular-nums text-zinc-500">
                  {seg.supportingText ?? `${pct}%`}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
