# Global SaaS Modal System — Audit & Prioritization

## 1. Existing Modal & Drawer Inventory

| Module | Current Component | Purpose | Prior Gaps | Migration Target |
| :--- | :--- | :--- | :--- | :--- |
| **App Shell (`App.tsx`)** | `Dialog` | Sign out confirmation | No portal, no focus trap/restore, hardcoded ID | `ConfirmModal` |
| **Overview (`DashboardModule`)** | None | Links directly to action modules | — | Keep intact |
| **Point of Sale (`PosModule`)** | `Dialog` | Completed receipt summary & print | Lacks portal & focus restore; hardcoded ID | `DetailsModal` |
| **Products (`ProductsModule`)** | `Drawer` | Add / Edit Product multi-column form | No submit loading/lock, no focus trap or scroll lock | `FormModal` (`size="lg"`) |
| **Inventory (`InventoryModule`)** | `Dialog` | Adjust Warehouse Stock (reference modal) | No portal, no focus trap/restore, `<form id>` boilerplate | `FormModal` (`size="md"`) |
| **Purchases (`PurchasesModule`)** | `Drawer` (x2) | Create Purchase Order form + Inspect PO details | Inline `<form id>` boilerplate, no focus trap or scroll lock | `FormModal` (`size="md"`) + `DetailsModal` (`size="md"`) |
| **Suppliers (`SuppliersModule`)** | `Dialog` + `Drawer` | Add Supplier form + Supplier profile side panel | `<form id>` boilerplate, no focus trap/restore, no submit lock | `FormModal` (`size="md"`) + enhanced `Drawer` |
| **Customers (`CustomersModule`)** | `Dialog` + `Drawer` | Add Customer form + Customer profile side panel | `<form id>` boilerplate, no focus trap/restore, no submit lock | `FormModal` (`size="md"`) + enhanced `Drawer` |
| **Sales History (`SalesHistoryModule`)** | `Dialog` + `Drawer` | Refund confirmation + Receipt inspection panel | Missing destructive button variant; drawer lacks focus trap/scroll lock | `ConfirmModal` (`tone="danger"`) + enhanced `Drawer` |
| **Reports & Analytics (`ReportsModule`)** | None | Inline charts, period filters & CSV export | — | Keep intact |
| **User Management (`UsersModule`)** | `Dialog` | Add Staff User form | `<form id>` boilerplate, no focus trap/restore, no submit lock | `FormModal` (`size="md"`) |
| **Settings (`SettingsModule`)** | `Dialog` | Reset demo dataset confirmation | Primary green button used for destructive reset; no focus trap/restore | `ConfirmModal` (`tone="danger"`) |

## 2. Prioritized Fixes

1. **P0 — Stacking Context & Positioning (`createPortal`):** Parent containers using `.animate-saas-page` (`transform`) trap `position: fixed` overlays inside transformed sections. All modals and drawers must portal into `document.body`.
2. **P0 — Keyboard & Focus Management (`useModalBehavior`):** Add modal-stack Escape handling (closes only top-most modal), Tab/Shift+Tab focus trapping, initial focus placement, and focus restoration to the triggering control on close.
3. **P0 — Background Scroll Lock:** Lock body scrolling with scrollbar-width compensation via a reference-counted counter so opening, stacking, or closing modals never causes layout jump or background scrolling.
4. **P1 — Reference Modal Layout Standard (`SaaSModal`):** Standardize around the Inventory Adjust Warehouse Stock design (`ModalHeader`, scrollable `ModalBody`, sticky `ModalFooter` with Cancel + primary/destructive actions, max viewport height `calc(100dvh - 2rem)` for Electron & smaller desktop windows).
5. **P1 — Duplicate Submit & Accidental Close Guards:** Support `closeOnBackdropClick`, track mousedown-on-backdrop to prevent drag-select accidental closes, add `Button` `'danger'` variant & `isLoading`, and lock closing/submission during async saves.
6. **P1 — GPU-Safe Animations:** Coordinate fade/scale/translate entrance & exit via `useAnimatedPresence`, respect `prefers-reduced-motion`, and avoid heavy backdrop blurs or layer artifacts that cause black flickering in Chromium/Electron.
7. **P2 — Composable Specialized Patterns:** Implement `FormModal`, `ConfirmModal`, `DetailsModal`, and `SelectionModal` to eliminate per-module `<form id>` and footer button duplication.
