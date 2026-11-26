import { Skeleton } from './Skeleton';

interface SkeletonTextProps {
  lines?: number;
  lineHeightClass?: string;
  gapClass?: string;
  lastLineWidthClass?: string;
  className?: string;
}

/** Multi-line text placeholder matching SaaS typography line heights. */
export function SkeletonText({
  lines = 2,
  lineHeightClass = 'h-3',
  gapClass = 'space-y-2',
  lastLineWidthClass = 'w-3/4',
  className = '',
}: SkeletonTextProps) {
  const count = Math.max(1, lines);

  return (
    <div className={`${gapClass} ${className}`} aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => {
        const isLast = count > 1 && index === count - 1;
        return (
          <Skeleton
            key={index}
            radius="sm"
            className={`${lineHeightClass} ${isLast ? lastLineWidthClass : 'w-full'}`}
          />
        );
      })}
    </div>
  );
}
