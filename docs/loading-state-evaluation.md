# Existing Loading State Evaluation & Skeleton Architecture Plan

## 1. Current State Audit

An inspection of `c:\Users\toman\Retail-POS\src` shows that all views currently render synchronously from static sample data (`src/data/mockData.ts`):

| Area / File | Current Behavior | Identified Gaps |
| --- | --- | --- |
| `OverviewDashboard.tsx` | Renders `SummaryCards`, `SalesChart`, `TopProducts`, `RecentTransactions`, and `LowStockAlerts` synchronously on mount. | No initial loading state, no background refetch state, and no empty or error fallback boundaries. |
| `SalesChart.tsx` | Switches `period` (`today`, `7d`, `30d`) synchronously via local state. | Switching timeframes provides no async transition or background-refetch feedback while keeping the existing chart visible. |
| `TopProducts.tsx` & `RecentTransactions.tsx` | Filter static arrays in memory; `RecentTransactions` does not render a dedicated empty state if filtered results are empty. | No skeleton placeholders matching list/table geometry; no unified empty/error handling. |
| `LowStockAlerts.tsx` | Renders all 5 alert rows directly. | No empty state ("All stock healthy") or loading skeleton matching the alert row progress bars. |
| `ModulePlaceholder.tsx` | Displays a single static card immediately for `pos`, `products`, `inventory`, `purchases`, `suppliers`, `customers`, `sales-history`, `reports`, `users`, and `settings`. | Every module shares a generic placeholder with no module-specific skeleton geometry to prevent layout shift once real data fetching is wired up. |
| `src/index.css` & `src/components/ui/*` | Contains typography, scrollbar, `Card`, `Badge`, `Button`, and `Avatar` primitives. | Lacks `Skeleton` primitives, subtle shimmer keyframes, dark/light-compatible neutral skeleton tokens, and `@media (prefers-reduced-motion: reduce)` handling. |

## 2. Improvements to Implement

1. **Design-System-Aligned Skeleton Tokens & Accessibility**
   - Add a lightweight CSS shimmer animation (`@keyframes skeleton-shimmer`) in `src/index.css` using neutral zinc/slate surface tokens compatible with light and dark themes.
   - Disable shimmer motion under `@media (prefers-reduced-motion: reduce)` so reduced-motion users see calm, static neutral placeholders.

2. **Reusable Skeleton Primitives (`src/components/ui/skeleton/`)**
   - Build `Skeleton`, `SkeletonText`, `SkeletonAvatar`, `SkeletonCard`, `SkeletonTable`, and `SkeletonChart` matching exact padding, border radii (`rounded-xl`, `rounded-lg`, `rounded-md`), borders (`border-zinc-200/85`), and shadows of existing UI components to eliminate cumulative layout shift (CLS).

3. **Module-Specific Skeleton Layouts (`src/components/skeletons/`)**
   - Provide dedicated, geometry-matched layouts for **Dashboard**, **Products & Inventory**, **POS / Checkout**, **Sales History**, **Customers**, **Reports**, and **Settings** built exclusively by composing the reusable primitives.

4. **Unified Async State & Background Refetch Handling**
   - Introduce `useAsyncQuery` (`src/hooks/useAsyncQuery.ts`) and `AsyncStateBoundary` (`src/components/ui/AsyncStateBoundary.tsx`) to separate:
     - **Initial loading** (`isInitialLoading`): renders the matching skeleton layout.
     - **Background refetch** (`isRefetching`): preserves existing rendered content and displays a subtle non-blocking refresh indicator.
     - **Empty state**: renders a calm, contextual empty state.
     - **Error state**: renders a clear retryable error state without losing layout structure.
