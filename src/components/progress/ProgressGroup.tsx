import type { ReactNode } from 'react';
import type { SemanticTone } from '../analytics/chartConfig';
import { ProgressGroupSkeleton } from '../skeletons/ProgressSkeleton';
import { ProgressBar } from './ProgressBar';

export interface ProgressGroupItem {
  id: string;
  label: string;
  value: number;
  max?: number;
  supportingText?: string;
  showPercent?: boolean;
  tone?: SemanticTone;
}

interface ProgressGroupProps {
  items: ProgressGroupItem[];
  gap?: 'sm' | 'md';
  size?: 'sm' | 'md';
  animateCounter?: boolean;
  isLoading?: boolean;
  startDelayMs?: number;
  header?: ReactNode;
  className?: string;
}

export function ProgressGroup({
  items,
  gap = 'md',
  size = 'md',
  animateCounter = false,
  isLoading = false,
  startDelayMs,
  header,
  className = '',
}: ProgressGroupProps) {
  if (isLoading) {
    return <ProgressGroupSkeleton rows={Math.max(3, items.length)} />;
  }

  return (
    <div className={className}>
      {header && <div className="mb-3">{header}</div>}
      <div className={gap === 'sm' ? 'space-y-3' : 'space-y-4'}>
        {items.map((item) => (
          <ProgressBar
            key={item.id}
            label={item.label}
            value={item.value}
            max={item.max}
            supportingText={item.supportingText}
            showPercent={item.showPercent}
            animateCounter={animateCounter}
            size={size}
            tone={item.tone}
            startDelayMs={startDelayMs}
          />
        ))}
      </div>
    </div>
  );
}
