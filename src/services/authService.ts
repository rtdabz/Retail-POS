import type { StaffRole } from '../types/pos';
import type { NavItemId } from '../types/dashboard';
export { authService, type AuthSession } from './workspace.ts';

export const PRIMARY_NAV: Record<StaffRole, NavItemId[]> = {
  Owner: ['overview', 'pos', 'sales-history', 'inventory', 'purchases', 'customers', 'reports', 'settings'],
  'Branch Manager': ['pos','sales-history','customers','inventory','reports','users','branches'],
  Cashier: ['pos', 'sales-history', 'customers', 'inventory'],
};

export const sections: Partial<Record<NavItemId, NavItemId>> = {
  products: 'inventory', 'add-product': 'inventory', 'edit-product': 'inventory', suppliers: 'purchases', users: 'settings', branches: 'settings',
};

export function canAccessNav(role: StaffRole, id: NavItemId) {
  return role === 'Owner' || PRIMARY_NAV[role]?.includes(id) === true;
}

export function getDefaultNavForRole(role: StaffRole): NavItemId {
  return role === 'Owner' ? 'overview' : 'pos';
}
