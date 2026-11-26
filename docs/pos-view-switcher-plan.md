# Point of Sale Grid & Table View Switcher Plan

## 1. Current Implementation Audit

Inspection of `src/modules/PosModule.tsx` and `src/components/skeletons/PosCheckoutSkeleton.tsx`:
- **Product Catalog (`PosModule.tsx`):** Left 8-column workspace renders a search/barcode bar, category filter (`All Items`, `Rice`, `Feeds`), pricing tier toggle (`Retail`, `Wholesale`), and a responsive 3-column card grid (`filteredProducts`). Product cards currently omit a product thumbnail/image slot and only support grid layout.
- **Skeleton (`PosCheckoutSkeleton.tsx`):** Hardcodes the 3×3 card grid skeleton in the left 8-column pane, with no table-mode skeleton layout.
- **Preference Persistence:** The application persists store state in `localStorage` (`src/services/posStore.ts`).

## 2. Minimal Implementation Plan

1. **Preference Helper (`src/utils/posViewPreference.ts`):** Persist `'grid' | 'table'` in `localStorage` (`rfpos_pos_catalog_view_v1`) defaulting to `'grid'`, so the selected mode survives sidebar navigation and Electron/browser restarts.
2. **Shared Product Thumbnail (`src/components/pos/ProductThumbnail.tsx`):** Offline-safe category thumbnail (`Rice` grain emblem / `Feeds` sack emblem) rendered at card size (`md`) in Grid View and compact row size (`sm`) in Table View.
3. **Dual-Mode Skeleton (`PosCheckoutSkeleton.tsx`):** Add `viewMode?: 'grid' | 'table'` prop (defaulting to the persisted preference) so initial loading renders a matching grid or compact product table skeleton with zero layout shift.
4. **View Switcher (`PosModule.tsx`):** Add compact Grid/Table toggle buttons (`LayoutGrid` / `Table2` icons) beside the category & tier controls, sharing `filteredProducts`, `addToCart`, pricing tier, and search/barcode behavior identically across both views.
