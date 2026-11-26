# Module Loading Audit & Dashboard Organization Plan

## 1. Audit of Existing Skeletons & Loading States

Inspection of `src/components/skeletons/`, `src/components/dashboard/`, and `src/modules/` revealed the following inconsistencies:

| Module / Component | Current Loading State | Identified Issues & Priority |
| --- | --- | --- |
| **Dashboard** (`OverviewDashboard.tsx`, `DashboardSkeleton.tsx`) | `useAsyncQuery` (`keepPreviousData: true`) + `DashboardSkeleton` + `LazyBoundary` on chart/table. | **P1:** Top Products and Low Stock Alerts use inline `<SkeletonCard>` loops instead of reusable list/alert skeleton primitives. Also, Dashboard stacks 5 heavy sections in one view and needs tab-aware skeletons (`Overview`, `Attentions`, `Reports`, `Activity`). |
| **Products & Inventory** (`ProductsInventorySkeleton.tsx`) | Both `ProductsModule` and `InventoryModule` share one `ProductsInventorySkeleton`. | **P1:** Products (catalog, pack sizes, retail/wholesale pricing) and Inventory (warehouse stock counts, weight in kg, reorder bars, stock alerts) have distinct layouts and need separate `ProductsSkeleton` and `InventorySkeleton` layouts. |
| **POS / Checkout** (`PosCheckoutSkeleton.tsx`) | Split-pane skeleton with inline duplicated card classes (`rounded-xl border ...`). | **P2:** Duplicates `SkeletonCard` surface styles instead of reusing `SkeletonCard`; `PosModule` is eagerly loaded (good for latency) but delegates to `ModulePlaceholder` with `keepPreviousData: false`. |
| **Sales History** (`SalesHistorySkeleton.tsx`) | Toolbar + inline duplicated shift tiles + `SkeletonTable`. | **P2:** Duplicates card surface styles for shift summary tiles and filter bar instead of shared `SkeletonToolbar` / `SkeletonStatTile` primitives. |
| **Customers & Suppliers** (`CustomersSkeleton.tsx`) | Filter bar + `SkeletonTable` with `SkeletonAvatar`. | **P2:** Duplicates toolbar layout instead of reusing `SkeletonToolbar`. |
| **Reports** (`ReportsSkeleton.tsx`) | Toolbar + 4 KPI cards + `SkeletonChart` + breakdown card + `SkeletonTable`. | **P2:** Duplicates toolbar and progress-bar list markup instead of shared `SkeletonToolbar` and `SkeletonListCard`. |
| **Settings & Users** (`SettingsSkeleton.tsx`) | Left vertical tabs + stacked form cards using inline duplicated surface classes. | **P2:** Duplicates card surface styles instead of reusing `SkeletonCard`. |
| **Module Shell** (`ModulePlaceholder.tsx`) | Uses `keepPreviousData: false` in `useAsyncQuery`. | **P0:** Clicking refresh/reload wipes out rendered content instead of preserving it during background refetches (`isRefetching`). Also lacks explicit empty-state differentiation. |

## 2. Prioritized Implementation Plan

1. **Standardize Reusable Skeleton Primitives (`src/components/ui/skeleton/`)**
   - Add `SkeletonToolbar`, `SkeletonStatTile`, and `SkeletonListCard` so every module skeleton composes shared primitives without duplicating card borders, shadows, or spacing.
2. **Create Dedicated Module Skeleton Layouts (`src/components/skeletons/`)**
   - Split `ProductsInventorySkeleton` into `ProductsSkeleton` and `InventorySkeleton`.
   - Refactor `DashboardSkeleton`, `PosCheckoutSkeleton`, `SalesHistorySkeleton`, `CustomersSkeleton`, `ReportsSkeleton`, and `SettingsSkeleton` to compose shared primitives.
   - Add dedicated Dashboard tab skeletons (`AttentionsTabSkeleton`, `ReportsTabSkeleton`, `ActivityTabSkeleton`) for lazy-loaded Dashboard tabs.
   - Fix `ModulePlaceholder.tsx` to preserve content on background refetches (`keepPreviousData: true`) while cleanly separating initial loading, background refetch, empty, and error states.
3. **Implement Dashboard Tab Navigation (`Overview`, `Attentions`, `Reports`, `Activity`)**
   - Keep the Dashboard header bar, `Refresh` action, and tab bar mounted across tab switches (never reloading the whole Dashboard).
   - Organize content cleanly without duplication:
     - **Overview:** 4 KPI cards, Sales Performance chart, Top-Selling Products, compact Business Summary strip.
     - **Attentions:** Low-stock products, out-of-stock products, inventory warnings, and actionable store alerts.
     - **Reports:** Sales summaries, inventory valuation/health report, transaction payment/tier breakdown, and product performance summary.
     - **Activity:** Recent transactions table (with expandable rows) and live store/inventory/system activity log.
