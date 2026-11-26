# Lazy Loading & Black Flickering Investigation Report

## 1. Root Cause Analysis: Temporary Black Flickering

An inspection of `src/` and the compiled CSS (`dist/assets/*.css`) identified four specific mechanisms causing temporary black/dark flashes during rendering and transitions:

| Priority | Root Cause | Affected Files | Exact Mechanism |
| --- | --- | --- | --- |
| **P0** | **Tailwind v4 `dark:` media-query mismatch on skeletons vs. light-only content** | `src/index.css`, `SkeletonCard.tsx`, `SkeletonTable.tsx`, `SkeletonChart.tsx`, `DashboardSkeleton.tsx`, `PosCheckoutSkeleton.tsx`, `SalesHistorySkeleton.tsx`, `SettingsSkeleton.tsx` | Compiled CSS emits `@media (prefers-color-scheme: dark) { .dark\:bg-zinc-900 { ... } }` while `src/index.css` scopes `--skeleton-base` to `.dark` and content components (`Card`, `AppShell`, `Sidebar`) are light-only (`bg-white`). On Windows/Electron systems in OS Dark Mode, skeletons render near-black (`#18181b`) and flash to white (`#ffffff`) upon load completion. |
| **P1** | **`backdrop-filter: blur(...)` combined with `opacity`/`transform` layer promotion** | `Header.tsx` (`backdrop-blur-xs`), `Dialog.tsx` (`backdrop-blur-[1px]`), `SalesChart.tsx` (`backdrop-blur-xs`) | In Chromium/Electron on Windows D3D11/ANGLE, animating `opacity` from `0` or compositing child popovers over/inside `backdrop-filter` surfaces can briefly expose uninitialized dark backing textures during GPU layer promotion. |
| **P1** | **Unpainted `html` canvas + translucent `AppShell` (`bg-slate-50/70`) + stacked `opacity: 0` entrance animations** | `src/index.css`, `AppShell.tsx`, `PageTransition.tsx`, `AsyncStateBoundary.tsx`, `SummaryCards.tsx` | `html` lacked an explicit background color while `AppShell` used translucent `bg-slate-50/70`. Stacking `animate-saas-page` (`opacity: 0`), `animate-saas-fade` (`opacity: 0`), and `animate-saas-card` (`opacity: 0`) simultaneously could expose unpainted/dark Electron frame regions and double-dip opacity during `Suspense` → `AsyncStateBoundary` handoffs. |
| **P2** | **Heavy multi-layer `::after` GPU promotion on 25+ skeleton blocks** | `src/index.css` (`.skeleton-shimmer::after`) | Creating dozens of simultaneous infinite `translateX` compositing layers inside an `opacity` transition strains low-spec Windows Electron GPUs. Adding explicit `isolation`/`contain: paint` and avoiding nested `opacity: 0` wrappers prevents tile drop artifacts. |

## 2. Prioritized Fix & Lazy-Loading Plan

1. **Fix Black Flickering (Minimal, Targeted CSS & Component Fixes)**
   - Configure `@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css` so Tailwind `dark:*` utilities match class-based dark mode instead of misfiring on OS `prefers-color-scheme: dark`.
   - Set an explicit solid `background-color` on `html, body` and solid `bg-slate-50` on `AppShell.tsx`.
   - Remove `backdrop-blur-*` from `Header.tsx`, `Dialog.tsx` backdrop, and `SalesChart.tsx` tooltip (preserving exact light surface appearance with crisp borders/shadows).
   - Remove the `opacity: 0` fade-in wrapper on `AsyncStateBoundary` `status === 'loading'` so `Suspense` skeleton fallbacks and `AsyncStateBoundary` loading states hand off seamlessly without an opacity dip, and keep `PageTransition` as the single top-level opacity/slide boundary.

2. **Implement Page-Level & Heavy-Component Lazy Loading**
   - **Baseline bundle size (before lazy loading):** `dist/assets/index-rCeV1Dd1.js` = `309.13 kB` (`88.80 kB` gzip) in a single monolithic JS chunk.
   - Split major modules into separate lazy chunks (`Dashboard`, `Products`, `Inventory`, `Purchases`, `Suppliers`, `Customers`, `SalesHistory`, `Reports`, `Users`, `Settings`) via `React.lazy()` + `Suspense` + reusable `LazyBoundary` (combining `ErrorBoundary` with retry + module-specific skeleton fallback).
   - Keep `Point of Sale` (`PosModule`) eagerly loaded so checkout interactions open immediately with zero network/chunk latency.
   - Split heavy dashboard widgets (`SalesChart`, `RecentTransactions`, `TopProducts`, `LowStockAlerts`) into separate lazy chunks with `<SkeletonChart />` and `<SkeletonTable />` Suspense fallbacks.
   - Add hover/focus/idle preloading (`preloadModule`) for frequently visited modules (`overview`, `products`, `inventory`, `sales-history`).
