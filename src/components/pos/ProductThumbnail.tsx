import { Package, Wheat } from 'lucide-react';
import type { ProductCategory } from '../../types/pos';

interface ProductThumbnailProps {
  category: ProductCategory;
  size?: 'sm' | 'md';
}

/**
 * Offline-safe product category visual thumbnail aligned to the monochromatic green system.
 */
export function ProductThumbnail({ category, size = 'md' }: ProductThumbnailProps) {
  const isRice = category === 'Rice';
  const dimClass = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-lg';
  const iconClass = size === 'sm' ? 'h-4 w-4' : 'h-4.5 w-4.5';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border ${dimClass} ${
        isRice
          ? 'border-[#16A34A]/25 bg-[#DCFCE7] text-[#15803D]'
          : 'border-[#E2E8F0] bg-[#F0FDF4] text-[#14532D]'
      }`}
    >
      {isRice ? <Wheat className={iconClass} /> : <Package className={iconClass} />}
    </span>
  );
}
