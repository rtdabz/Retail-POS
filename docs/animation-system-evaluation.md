# SaaS Animation & Micro-Interaction Evaluation

## 1. Existing Component Audit

An inspection of `src/` shows the current application has solid structural styling and a skeleton loading system, but interactive transitions are largely instantaneous:

| Area / Component | Current Behavior | Identified Gaps |
| --- | --- | --- |
| **Page Switching** (`App.tsx`, `AppShell.tsx`) | `activeNav` swaps `OverviewDashboard` and `ModulePlaceholder` immediately. | No fade/slide entrance when switching modules; needs keyed page transitions that do not replay on same-page data updates. |
| **Sidebar Navigation** (`Sidebar.tsx`) | Width collapses smoothly (`duration-200`), but navigation groups are static and the active bar snaps abruptly. | Missing animated sliding active indicator, collapsible group submenus with smooth height/opacity transitions, and subtle press feedback. |
| **Header Popovers** (`Header.tsx`) | Search results, notifications, and profile dropdown mount/unmount abruptly via conditional rendering. | Need smooth open/close fade + subtle scale/slide (`150ms–180ms`) without layout shift. |
| **Buttons & Cards** (`Button.tsx`, `Card.tsx`, `SummaryCards.tsx`) | Only color transitions are applied; cards appear statically once loaded. | Missing subtle press micro-interaction (`active:scale-[0.985]`) on buttons and cohesive entrance/hover polish on dashboard cards. |
| **Segmented Tabs** (`SalesChart.tsx`, `TopProducts.tsx`, `RecentTransactions.tsx`) | Period/category/status toggles duplicate inline button classes and swap active background abruptly. | Should share one reusable `SegmentedControl` primitive with a smoothly sliding indicator pill. |
| **Tables** (`RecentTransactions.tsx`) | Static rows with background hover only. | Lacks expandable row detail drawer with smooth height/opacity transition for inspecting receipt summaries. |
| **Modals & Toasts** (`App.tsx`) | Toast mounts/unmounts instantly with no auto-dismiss; no reusable `Dialog` modal primitive exists. | Need lightweight animated `Dialog` (backdrop + panel transition) and `Toast` (slide/fade enter & exit). |
| **State Transitions** (`AsyncStateBoundary.tsx`) | Swaps between `loading` (skeleton), `empty`, `error`, and `loaded` instantaneously. | Should smoothly fade state transitions (`~200ms`) while preserving content during background refetches. |

## 2. Animation Architecture & Constraints

- **Zero Extra Dependencies:** Built purely with CSS custom properties, GPU-composited `transform`/`opacity` keyframes, CSS Grid `0fr → 1fr` height transitions, and a tiny `useAnimatedPresence` hook for mount/exit choreography—ideal for low-spec Windows Electron machines.
- **Timing Tokens:**
  - Micro-interactions (buttons, nav hover, segmented pills, popovers): `150ms–200ms` (`cubic-bezier(0.16, 1, 0.3, 1)`).
  - State & toast transitions: `200ms–220ms`.
  - Page transitions & dialogs: `260ms–280ms`.
- **Accessibility:** Full `@media (prefers-reduced-motion: reduce)` support disables transforms, keyframe motion, and transitions globally.
- **POS Safety:** Fast POS filtering, table interactions, and background refetches never introduce blocking delays or synthetic spinners.
