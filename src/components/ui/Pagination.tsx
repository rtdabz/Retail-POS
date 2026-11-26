import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

type PageToken = number | 'ellipsis-left' | 'ellipsis-right';

function buildPageTokens(currentPage: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 3) {
    tokens.push('ellipsis-left');
  } else if (windowStart === 3) {
    tokens.push(2);
  }

  for (let p = windowStart; p <= windowEnd; p++) {
    tokens.push(p);
  }

  if (windowEnd < totalPages - 2) {
    tokens.push('ellipsis-right');
  } else if (windowEnd === totalPages - 2) {
    tokens.push(totalPages - 1);
  }

  tokens.push(totalPages);
  return tokens;
}

interface PaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  variant?: 'flush' | 'card';
  ariaLabel?: string;
  className?: string;
}

export function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  itemLabel,
  variant = 'flush',
  ariaLabel = 'Pagination',
  className = '',
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);
  const pageTokens = buildPageTokens(safePage, totalPages);
  const suffix = itemLabel ? ` ${itemLabel}` : '';

  const baseClass =
    variant === 'card'
      ? 'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/85 bg-white px-4 py-3 text-xs text-[#64748B] shadow-[0_1px_2px_rgba(16,24,40,0.04)]'
      : 'flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0]/80 px-5 py-3 text-xs text-[#64748B]';

  return (
    <nav aria-label={ariaLabel} className={`${baseClass} ${className}`.trim()}>
      <span className="tabular-nums">
        {totalItems === 0 ? (
          <>
            Showing <strong className="font-medium text-[#1F2937]">0</strong> of{' '}
            <strong className="font-medium text-[#1F2937]">0</strong>
            {suffix}
          </>
        ) : (
          <>
            Showing <strong className="font-medium text-[#1F2937]">{start}</strong>–
            <strong className="font-medium text-[#1F2937]">{end}</strong> of{' '}
            <strong className="font-medium text-[#1F2937]">{totalItems}</strong>
            {suffix}
          </>
        )}
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </Button>

        <div className="flex flex-wrap items-center gap-1">
          {pageTokens.map((token) =>
            typeof token !== 'number' ? (
              <span
                key={token}
                aria-hidden="true"
                className="px-1.5 text-xs text-[#64748B] select-none"
              >
                …
              </span>
            ) : (
              <button
                key={token}
                type="button"
                onClick={() => onPageChange(token)}
                aria-current={token === safePage ? 'page' : undefined}
                aria-label={`Page ${token}`}
                className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-medium tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/35 ${
                  token === safePage
                    ? 'border-[#16A34A] bg-[#16A34A] text-white shadow-xs'
                    : 'border-[#E2E8F0] bg-white text-[#1F2937] hover:border-[#BBF7D0] hover:bg-[#F0FDF4] hover:text-[#14532D]'
                }`}
              >
                {token}
              </button>
            )
          )}
        </div>

        <Button
          size="sm"
          variant="outline"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </nav>
  );
}
