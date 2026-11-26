# Landing Page & Login Page — Audit & Implementation Plan

## 1. Current State Evaluation

- **Public Entry & Authentication Gap:** `src/App.tsx` previously booted directly into the authenticated `AppShell` dashboard with no public landing page and no standalone sign-in view.
- **Hardcoded User Session:** `Header.tsx`, `Sidebar.tsx`, and `App.tsx` hardcoded `Elena Santos` (`ES`, `Manager`), preventing role-based login testing (`Manager`, `Cashier`, `Warehouse`) from `posStore.getState().users` and making Sign Out keep the demo session active.
- **Asset & Preview Strategy:** No static bitmap marketing assets exist in the workspace. Instead of decorative illustrations or placeholder images, the landing page will render structured desktop application frames using live application UI styling and `POS_SEED_STATE` domain data across Overview, Point of Sale, Inventory, and Purchasing.

## 2. Priority Improvements

1. **P0 — Session & Role Authentication (`authService.ts`):** Authenticate against `posStore` staff accounts (`Active` status required; `Inactive` blocked cleanly), persist session safely in `localStorage` (`rfpos_auth_v1`), support role-aware default landing tabs and permissions (`Manager`, `Cashier`, `Warehouse`), and connect Sign Out to clear the active shift cleanly.
2. **P0 — Shared Brand Mark (`BrandLogo.tsx`):** Extract the Rice & Feeds SVG mark from `Sidebar.tsx` so Landing, Login, and AppShell share one consistent identity.
3. **P1 — Public B2B SaaS Landing Page (`LandingPage.tsx`):** Clean sticky white header, restrained hero introducing retail (`kg`) + wholesale (`sack`) operations, interactive real-screen POS preview frame (no floating orbs or fake stats), structured capability & module overview, and compact footer.
4. **P1 — Focused Split-Layout Login Page (`LoginPage.tsx`):** Calm split desktop layout (left branch/operations context, right prominent sign-in form), standard `FormField` inputs, password visibility toggle, client validation, loading lock via `Button.isLoading`, and quiet role-fill rows for quick verification.
5. **P1 — Hash-Safe Routing (`App.tsx`):** Sync `#/` (landing), `#/login` (sign-in), and `#/app` (authenticated workspace) so browser back/forward and Electron builds route cleanly without 404s.
