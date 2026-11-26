export type PosCatalogView = 'grid' | 'table';

const POS_VIEW_STORAGE_KEY = 'rfpos_pos_catalog_view_v1';

export function getPosViewPreference(): PosCatalogView {
  if (typeof window === 'undefined') return 'grid';
  try {
    const saved = window.localStorage.getItem(POS_VIEW_STORAGE_KEY);
    return saved === 'table' ? 'table' : 'grid';
  } catch {
    return 'grid';
  }
}

export function setPosViewPreference(view: PosCatalogView): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POS_VIEW_STORAGE_KEY, view);
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}
