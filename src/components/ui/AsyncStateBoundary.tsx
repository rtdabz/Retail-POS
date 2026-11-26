import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import type { QueryStatus } from '../../hooks/useAsyncQuery';
import { Button } from './Button';
import { Card, CardContent } from './Card';

interface AsyncStateBoundaryProps {
  status: QueryStatus;
  skeleton: ReactNode;
  children: ReactNode;
  isRefetching?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  inlineRefetchBanner?: boolean;
  className?: string;
}

/**
 * Separates loading, empty, error, and loaded states consistently.
 * Preserves rendered children during background refetches (`isRefetching`).
 */
export function AsyncStateBoundary({
  status,
  skeleton,
  children,
  isRefetching = false,
  error,
  onRetry,
  emptyTitle = 'No records available',
  emptyDescription = 'There is nothing to display for the current selection.',
  emptyAction,
  inlineRefetchBanner = false,
  className = '',
}: AsyncStateBoundaryProps) {
  if (status === 'loading') {
    return <>{skeleton}</>;
  }

  if (status === 'error') {
    return (
      <div key="state-error" className="animate-saas-fade">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-zinc-900">Unable to load data</h3>
            <p className="mt-1 max-w-sm text-xs text-zinc-500">
              {error ?? 'An unexpected error occurred while fetching this section.'}
            </p>
            {onRetry && (
              <div className="mt-4">
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Try again
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === 'empty') {
    return (
      <div key="state-empty" className="animate-saas-fade">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500">
              <Inbox className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-zinc-900">{emptyTitle}</h3>
            <p className="mt-1 max-w-sm text-xs text-zinc-500">{emptyDescription}</p>
            {emptyAction && <div className="mt-4">{emptyAction}</div>}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div key="state-loaded" className={`relative animate-saas-fade ${className}`.trim()}>
      {inlineRefetchBanner && isRefetching && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/95 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 shadow-xs"
        >
          <RefreshCw className="h-3 w-3 animate-spin motion-reduce:animate-none" />
          Syncing
        </div>
      )}
      {children}
    </div>
  );
}
