import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';

interface ChartContainerProps {
  title: string;
  description?: string;
  headerAction?: ReactNode;
  summaryStrip?: ReactNode;
  legend?: ReactNode;
  isRefetching?: boolean;
  height?: number;
  children: ReactNode;
  className?: string;
}

/**
 * Standardized SaaS card shell for Recharts visualizations.
 * Keeps fixed plot height to prevent layout shifts during updates.
 */
export function ChartContainer({
  title,
  description,
  headerAction,
  summaryStrip,
  legend,
  isRefetching = false,
  height = 230,
  children,
  className = '',
}: ChartContainerProps) {
  return (
    <Card className={`flex flex-col ${className}`}>
      <CardHeader className="flex-wrap">
        <div className="flex items-center gap-2.5">
          <div>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {isRefetching && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
              <RefreshCw className="h-3 w-3 animate-spin motion-reduce:animate-none" />
              Updating
            </span>
          )}
        </div>

        {headerAction && <div className="flex items-center gap-2">{headerAction}</div>}
      </CardHeader>

      <CardContent
        className={`flex-1 pt-4 transition-opacity duration-150 ${
          isRefetching ? 'opacity-75' : 'opacity-100'
        }`}
      >
        {(summaryStrip || legend) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-3.5">
            {summaryStrip ?? <div />}
            {legend}
          </div>
        )}

        <div style={{ width: '100%', height }} className="min-w-0">
          {children}
        </div>
      </CardContent>
    </Card>
  );
}
