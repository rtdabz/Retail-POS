# Green-Dominant 60–30–10 Design System — Audit & Migration Plan

## 1. Current Color Inconsistencies

1. **Workspace & Surface Palette:** `AppShell`, `index.css`, and `index.html` currently use `#f8fafc` (`bg-slate-50`) and `#18181b` (`zinc-900`) instead of the 60% **Soft Green (`#F0FDF4`)** / **White (`#FFFFFF`)** / **Main Text (`#1F2937`)** / **Secondary Text (`#64748B`)** / **Border (`#E2E8F0`)** tokens.
2. **Sidebar Architecture (30% Primary/Deep Green):** `Sidebar.tsx` currently uses a white background with gray text and pale green active pills. Under 60–30–10, the sidebar uses **Deep Forest (`#14532D`)** background, white navigation text/icons, **Light Green (`#DCFCE7`)** active navigation background with crisp Deep Forest text, and **Emerald (`#16A34A`)** interaction accents.
3. **Inconsistent Brand Greens:** Existing components mix `emerald-600` (`#059669`), `teal-500` (`#14b8a6`), and `sky-600` (`#0284c7`) instead of standardized **Deep Forest (`#14532D`)**, **Primary Green (`#15803D`)**, **Emerald (`#16A34A`)**, **Light Green (`#DCFCE7`)**, and **Soft Green (`#F0FDF4`)**.
4. **Yellow/Amber/Gold Leakage in Decorative & Chart Elements:**
   - `ProductThumbnail.tsx`: `Feeds` icon badge uses decorative `bg-amber-50 text-amber-700 border-amber-200`.
   - `chartConfig.ts`: `CATEGORY_PALETTE` includes `#d97706` (amber) and `#0284c7` (sky); `PROGRESS_TONE_CLASSES.warning` uses `#f59e0b`.
   - `OverviewTab.tsx` / `SegmentedProgress.tsx`: Payment and stock segment stripes introduce `bg-amber-500` / `bg-teal-500` rather than green shades + neutral gray, and `GoalProgress.tsx` defaults `<75%` progress badges to `warning` amber.
   - `SummaryCards.tsx`: Warning KPI uses `amber` icons where low-stock metric tone applies; retain `#D97706` strictly for true semantic alerts/low-stock indicators and replace decorative amber/yellow elsewhere.
5. **Progress Tracks & Table Hovers:** Progress tracks use `bg-zinc-100` instead of **Light Green (`#DCFCE7`)** with **Emerald (`#16A34A`)** fills; tables use `hover:bg-zinc-50/80` rather than subtle **Light Green / Soft Green (`hover:bg-[#F0FDF4]` or `hover:bg-[#DCFCE7]/50`)**.

## 2. Prioritized Rollout

1. **P0 — Centralized Tokens (`src/theme/tokens.ts` + `src/index.css`):** Define all 11 official hex tokens (`#14532D` through `#D97706`), `:root` + `.dark` CSS custom properties, and Tailwind `@theme` tokens.
2. **P0 — App Shell, Sidebar, Header, Buttons, Cards, Form Inputs & Badges:** Convert Sidebar to Deep Forest (`#14532D`), workspace to Soft Green (`#F0FDF4`), cards/header to White (`#FFFFFF`) with `#E2E8F0` borders, and buttons to `#16A34A` / `#15803D` / `#DCFCE7`.
3. **P1 — Charts, Progress Indicators, Thumbnails, Skeletons & Modals:** Remove decorative amber/teal/sky from charts and `ProductThumbnail`; unify Recharts & ProgressBars on coordinated green shades + neutral gray (`#64748B`); align `SaaSModal` & skeletons.
4. **P1 — Landing Page, Login Page & All Feature Modules:** Update surfaces, borders, subtle Light Green table row hovers, and status semantics consistently across all 11 modules plus public auth flows.
