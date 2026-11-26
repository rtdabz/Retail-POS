import {
  PROGRESS_ANIMATION_CONFIG,
  PROGRESS_TONE_CLASSES,
  type SemanticTone,
} from '../analytics/chartConfig';
import { useProgressAnimation } from '../../hooks/useProgressAnimation';
import { ProgressBarSkeleton } from '../skeletons/ProgressSkeleton';

export type ProgressSize = 'sm' | 'md' | 'lg';

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  supportingText?: string;
  showPercent?: boolean;
  animateCounter?: boolean;
  size?: ProgressSize;
  tone?: SemanticTone;
  isLoading?: boolean;
  durationMs?: number;
  startDelayMs?: number;
  className?: string;
  ariaLabel?: string;
}

const TRACK_HEIGHT: Record<ProgressSize, string> = {
  sm: 'h-1.5',
  md: 'h-2',
  lg: 'h-2.5',
};

export function ProgressBar({
  value,
  max = 100,
  label,
  supportingText,
  showPercent = false,
  animateCounter = false,
  size = 'sm',
  tone = 'brand',
  isLoading = false,
  durationMs = PROGRESS_ANIMATION_CONFIG.durationMs,
  startDelayMs = PROGRESS_ANIMATION_CONFIG.startDelayMs,
  className = '',
  ariaLabel,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const safeValue = Number.isFinite(value) ? Math.max(0, value) : 0;
  const actualPercent = (safeValue / safeMax) * 100;
  const visualTarget = Math.min(100, actualPercent);

  const { fillPercent, counterValue, transitionDuration } = useProgressAnimation({
    targetPercent: visualTarget,
    targetCounterValue: actualPercent,
    durationMs,
    startDelayMs,
    isReady: !isLoading,
    animateCounter,
  });

  if (isLoading) {
    return <ProgressBarSkeleton hasLabel={Boolean(label || supportingText)} size={size} />;
  }

  const toneStyle = PROGRESS_TONE_CLASSES[tone];
  const formattedPercent = `${Math.round(animateCounter ? counterValue : actualPercent)}%`;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {(label || supportingText || showPercent) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? (
            <span className="truncate font-medium text-zinc-900">{label}</span>
          ) : (
            <span />
          )}
          <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
            {supportingText && <span className="text-zinc-500">{supportingText}</span>}
            {showPercent && (
              <span className={`font-semibold ${actualPercent > 100 ? 'text-emerald-700' : 'text-zinc-900'}`}>
                {formattedPercent}
              </span>
            )}
          </div>
        </div>
      )}

      <div
        role="progressbar"
        aria-label={ariaLabel ?? label ?? 'Progress'}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(safeValue)}
        className={`w-full overflow-hidden rounded-full ${toneStyle.track} ${TRACK_HEIGHT[size]}`}
      >
        <div
          className={`h-full rounded-full ${toneStyle.fill}`}
          style={{
            width: `${fillPercent}%`,
            transitionProperty: 'width',
            transitionDuration,
            transitionTimingFunction: PROGRESS_ANIMATION_CONFIG.easing,
          }}
        />
      </div>
    </div>
  );
}
