import { Skeleton, SkeletonCard } from '../ui/skeleton';

/**
 * Full-page skeleton loader mirroring the AI Assistant two-pane SaaS chat workspace.
 */
export function AiAssistantSkeleton() {
  return (
    <div
      className="flex flex-1 min-h-0 min-w-0 flex-col gap-4 overflow-hidden lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]"
      role="status"
      aria-busy="true"
      aria-label="Loading AI assistant workspace"
    >
      {/* Left 3 cols: Recent conversations rail */}
      <div className="hidden lg:flex lg:col-span-3 lg:h-full lg:flex-col min-h-0">
        <SkeletonCard
          hasHeader={false}
          className="flex h-full min-h-0 flex-col"
          contentClassName="flex flex-1 flex-col gap-3 p-4"
        >
          <Skeleton className="h-9 w-full" radius="lg" />
          <div className="space-y-2 pt-1">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-1.5 rounded-lg border border-zinc-100 p-2.5">
                <Skeleton className="h-3.5 w-3/4" radius="sm" />
                <Skeleton className="h-2.5 w-1/2" radius="sm" />
              </div>
            ))}
          </div>
        </SkeletonCard>
      </div>

      {/* Right 9 cols: Full-page chat conversation area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:col-span-9 lg:h-full">
        <SkeletonCard
          hasHeader={false}
          className="flex h-full min-h-0 flex-col overflow-hidden"
          contentClassName="flex min-h-0 flex-1 flex-col justify-between p-0"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-36" radius="sm" />
              <Skeleton className="h-3 w-72" radius="sm" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-24" radius="lg" />
              <Skeleton className="h-8 w-20" radius="lg" />
            </div>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
            <Skeleton className="h-11 w-11" radius="lg" />
            <Skeleton className="h-4 w-56" radius="sm" />
            <div className="grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-16 w-full" radius="lg" />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-zinc-100 p-4">
            <Skeleton className="h-10 flex-1" radius="lg" />
            <Skeleton className="h-10 w-24" radius="lg" />
          </div>
        </SkeletonCard>
      </div>
    </div>
  );
}
