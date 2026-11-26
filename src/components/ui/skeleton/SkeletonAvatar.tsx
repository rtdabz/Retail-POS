import { Skeleton } from './Skeleton';

interface SkeletonAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SkeletonAvatarProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
};

/** Circular avatar placeholder matching Avatar sizes. */
export function SkeletonAvatar({ size = 'md', className = '' }: SkeletonAvatarProps) {
  return <Skeleton radius="full" className={`shrink-0 ${SIZE_CLASSES[size]} ${className}`} />;
}
