import {
  PROGRESS_ANIMATION_CONFIG,
  PROGRESS_TONE_CLASSES,
  type SemanticTone,
} from '../analytics/chartConfig';
import { useProgressAnimation } from '../../hooks/useProgressAnimation';
import { CircularProgressSkeleton } from '../skeletons/ProgressSkeleton';

interface CircularProgressProps {
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  tone?: SemanticTone;
  label?: string;
  sublabel?: string;
  isLoading?: boolean;
  durationMs?: number;
  startDelayMs?: number;
  className?: string;
}

const SIZE_CONFIG = {
  sm: { px: 44, stroke: 4, textClass: 'text-[11px]' },
  md: { px: 64, stroke: 5, textClass: 'text-xs' },
  lg: { px: 84, stroke: 6, textClass: 'text-sm' },
} as const;

export function CircularProgress({
  value,
  max = 100,
  size = 'md',
  tone = 'brand',
  label,
  sublabel,
  isLoading = false,
  durationMs = PROGRESS_ANIMATION_CONFIG.durationMs,
  startDelayMs = PROGRESS_ANIMATION_CONFIG.startDelayMs,
  className = '',
}: CircularProgressProps) {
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
    animateCounter: true,
  });

  if (isLoading) {
    return <CircularProgressSkeleton size={size} hasLabel={Boolean(label)} />;
  }

  const cfg = SIZE_CONFIG[size];
  const radius = (cfg.px - cfg.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - fillPercent / 100);
  const strokeColor = PROGRESS_TONE_CLASSES[tone].stroke;
  const trackStroke =
    tone === 'warning' || tone === 'danger' || tone === 'neutral' ? '#E2E8F0' : '#DCFCE7';

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <div
        className="relative inline-flex shrink-0 items-center justify-center"
        style={{ width: cfg.px, height: cfg.px }}
        role="progressbar"
        aria-label={label ?? 'Circular progress'}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(safeValue)}
      >
        <svg width={cfg.px} height={cfg.px} className="-rotate-90" aria-hidden="true">
          <circle
            cx={cfg.px / 2}
            cy={cfg.px / 2}
            r={radius}
            fill="none"
            stroke={trackStroke}
            strokeWidth={cfg.stroke}
          />
          <circle
            cx={cfg.px / 2}
            cy={cfg.px / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={cfg.stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transitionProperty: 'stroke-dashoffset',
              transitionDuration,
              transitionTimingFunction: PROGRESS_ANIMATION_CONFIG.easing,
            }}
          />
        </svg>

        <span
          className={`absolute font-semibold text-zinc-900 tabular-nums ${cfg.textClass}`}
        >
          {Math.round(counterValue)}%
        </span>
      </div>

      {(label || sublabel) && (
        <div className="min-w-0">
          {label && <div className="text-xs font-medium text-zinc-900">{label}</div>}
          {sublabel && <div className="mt-0.5 text-[11px] text-zinc-500">{sublabel}</div>}
        </div>
      )}
    </div>
  );
}
