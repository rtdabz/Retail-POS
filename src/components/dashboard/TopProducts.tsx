import { useState } from 'react';
import { TOP_PRODUCTS } from '../../data/mockData';
import type { TopProduct } from '../../types/dashboard';
import { formatCurrency } from '../analytics';
import { ProgressBar } from '../progress';
import { Badge } from '../ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import { SegmentedControl } from '../ui/SegmentedControl';

type CategoryFilter = 'All' | 'Rice' | 'Feeds';

const CATEGORY_OPTIONS: { id: CategoryFilter; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Rice', label: 'Rice' },
  { id: 'Feeds', label: 'Feeds' },
];

interface TopProductsProps {
  products?: TopProduct[];
}

export function TopProducts({ products = TOP_PRODUCTS }: TopProductsProps) {
  const [filter, setFilter] = useState<CategoryFilter>('All');

  const items =
    filter === 'All'
      ? products
      : products.filter((item) => item.category === filter);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Top-Selling Products</CardTitle>
          <CardDescription>Best movers by revenue today</CardDescription>
        </div>

        <SegmentedControl
          options={CATEGORY_OPTIONS}
          value={filter}
          onChange={setFilter}
          size="xs"
          ariaLabel="Product category filter"
        />
      </CardHeader>

      <CardContent className="flex-1 space-y-3.5 pt-4">
        {items.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-center text-xs text-zinc-500">
            No {filter.toLowerCase()} products sold in this period.
          </div>
        ) : (
          items.map((product, index) => (
            <div key={product.id} className="space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-[11px] font-semibold text-zinc-600 tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium text-zinc-900">
                        {product.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <Badge variant={product.category === 'Rice' ? 'brand' : 'neutral'}>
                        {product.category}
                      </Badge>
                      <span>{product.packSize}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {product.unitsSold.toLocaleString('en-US', { maximumFractionDigits: 2 })}{' '}
                        {product.unitLabel ? `${product.unitLabel} sold` : 'sold'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div className="text-[13px] font-semibold text-zinc-900 tabular-nums">
                    {formatCurrency(product.revenue)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 tabular-nums">
                    {product.stockRemaining.toLocaleString('en-US', { maximumFractionDigits: 2 })}{' '}
                    {product.unitLabel ? `${product.unitLabel} ` : ''}in stock
                  </div>
                </div>
              </div>

              <ProgressBar
                value={product.sharePercent}
                max={100}
                size="sm"
                tone={product.category === 'Rice' ? 'brand' : 'neutral'}
                ariaLabel={`${product.name} revenue share`}
              />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
