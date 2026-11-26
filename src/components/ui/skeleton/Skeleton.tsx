import type { CSSProperties } from 'react';

export type SkeletonRadius = 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full';

export interface SkeletonProps {
  className?: string;
  radius?: SkeletonRadius;
  animate?: boolean;
  style?: CSSProperties;
}

const RADIUS_CLASSES: Record<SkeletonRadius, string> = {
  none: 'rounded-none',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  full: 'rounded-full',
};

/** Base skeleton surface with subtle shimmer and reduced-motion fallback. */
export function Skeleton({
  className = '',
  radius = 'md',
  animate = true,
  style,
}: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`block skeleton-surface ${animate ? 'skeleton-shimmer' : ''} ${RADIUS_CLASSES[radius]} ${className}`}
    />
  );
}
