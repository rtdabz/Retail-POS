# Analytics & Progress Visualization Audit

## 1. Existing Implementation Inspection

| Component | Current Implementation | Identified Issues & Priority |
| --- | --- | --- |
| `SalesChart.tsx` | Custom inline SVG `<path>`/`<svg>` area chart with hand-coded gridlines, coordinate math, and inline tooltip. | **P0:** Non-standard chart engine; no shared container, formatter utilities, legend primitive, or reusable `LineChart` / `BarChart` / `DonutChart` / `ComposedChart` support via Recharts. |
| `TopProducts.tsx` | Inline `<div className="h-1.5 ..."><div style={{ width }} /></div>` bar. | **P1:** Duplicated progress markup; lacks independent 0% → target entrance animation after skeleton exit and has no reduced-motion guard on the width fill. |
| `LowStockAlerts.tsx` & `AttentionsTab.tsx` | Inline progress bars (`ratio = current / reorderPoint`). | **P1:** Duplicated bar styling, zero values (`0 / 15`) have no dedicated empty track state, and no overall stock-health `SegmentedProgress` overview exists. |
| `ReportsTab.tsx` | Static KPI tiles and inline HTML percentage bars for category sales & payment breakdown. | **P1:** Category distributions and payment comparisons are better communicated using Recharts `DonutChart` / `BarChart`, `CircularProgress` (stock health), and `GoalProgress` (daily revenue target). |
| `OverviewTab.tsx` | Text-only Business Summary strip at the bottom of the Overview tab. | **P2:** Can visually reinforce Payment Mix with a compact `SegmentedProgress` bar without crowding the view. |
| `src/components/skeletons/` | Contains `SkeletonChart.tsx` and `SkeletonListCard.tsx`, but lacks a dedicated `ProgressSkeleton` for circular, segmented, and goal progress widgets. | **P1:** Needs `ChartSkeleton` and `ProgressSkeleton` variants synchronized cleanly so skeleton loading completes before progress entrance animations begin. |

## 2. Prioritized Architecture Plan

1. **Install Recharts** and verify React 19 + TypeScript compatibility.
2. **Centralize Analytics Tokens & Formatters** (`src/components/analytics/`): currency, compact currency, percentage, quantity/weight, date formatting, semantic palette, and reduced-motion-aware animation settings.
3. **Build Reusable SaaS Progress Components** (`src/components/progress/`): `ProgressBar`, `SegmentedProgress`, `CircularProgress`, `GoalProgress`, and `ProgressGroup`, powered by `useProgressAnimation` (`800–1200ms` ease-out fill delayed cleanly until after skeleton exit, stable across rerenders and background refetches).
4. **Build Standardized Recharts Components** (`src/components/charts/`): `ChartContainer`, `ChartTooltip`, `ChartLegend`, `AreaChart`, `LineChart`, `BarChart`, `DonutChart`, and `ComposedChart`.
5. **Integrate Across Dashboard & Reports** while keeping `DashboardTabs`, `LazyBoundary`, `AsyncStateBoundary`, and `ModulePlaceholder` business logic intact.
