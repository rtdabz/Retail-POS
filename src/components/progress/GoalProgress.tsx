import type { SemanticTone } from '../analytics/chartConfig';
import { Badge } from '../ui/Badge';
import { GoalProgressSkeleton } from '../skeletons/ProgressSkeleton';
import { ProgressBar } from './ProgressBar';

interface GoalProgressProps {
  title: string;
  achieved: number;
  target: number;
  formatValue?: (val: number) => string;
  subtitle?: string;
  tone?: SemanticTone;
  isLoading?: boolean;
  startDelayMs?: number;
  className?: string;
}

export function GoalProgress({
  title,
  achieved,
  target,
  formatValue = (val) => val.toLocaleString('en-US'),
  subtitle,
  tone = 'brand',
  isLoading = false,
  startDelayMs,
  className = '',
}: GoalProgressProps) {
  if (isLoading) {
    return <GoalProgressSkeleton />;
  }

  const safeTarget = target > 0 ? target : 1;
  const safeAchieved = Math.max(0, achieved);
  const pct = Math.round((safeAchieved / safeTarget) * 100);
  const isExceeded = safeAchieved >= safeTarget;
  const delta = Math.abs(safeTarget - safeAchieved);

  return (
    <div
      className={`rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-zinc-500">{title}</div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-xl font-semibold tracking-tight text-zinc-900">
              {formatValue(safeAchieved)}
            </span>
            <span className="text-xs text-zinc-400">/ {formatValue(safeTarget)}</span>
          </div>
        </div>

        <Badge variant={isExceeded ? 'success' : 'brand'} dot>
          {isExceeded ? 'Target Met' : `${pct}%`}
        </Badge>
      </div>

      <div className="mt-3">
        <ProgressBar
          value={safeAchieved}
          max={safeTarget}
          size="md"
          tone={isExceeded ? 'success' : tone}
          startDelayMs={startDelayMs}
          ariaLabel={title}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
        <span>{subtitle ?? (isExceeded ? 'Target exceeded' : `${formatValue(delta)} remaining`)}</span>
        <span className="font-medium text-zinc-700">{pct}% achieved</span>
      </div>
    </div>
  );
}
