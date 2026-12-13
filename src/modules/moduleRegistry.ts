import { lazy, type ComponentType } from 'react';
import type { NavItemId } from '../types/dashboard';
import PosModule from './PosModule';

export interface ModuleProps {
  onNavigate: (id: NavItemId) => void;
  onBackToOverview: () => void;
}

type ModuleLoader = () => Promise<{ default: ComponentType<any> }>;

const MODULE_LOADERS: Partial<Record<NavItemId, ModuleLoader>> = {
  overview: () => import('./DashboardModule'),
  'add-product': () => import('./ProductForm'),
  products: () => import('./ProductsModule'),
  inventory: () => import('./InventoryModule'),
  purchases: () => import('./PurchasesModule'),
  suppliers: () => import('./SuppliersModule'),
  customers: () => import('./CustomersModule'),
  'sales-history': () => import('./SalesHistoryModule'),
  reports: () => import('./ReportsModule'),
  branches: () => import('./BranchesModule'),
  users: () => import('./UsersModule'),
  settings: () => import('./SettingsModule'),
  'ai-assistant': () => import('./AiAssistantModule'),
};

const LAZY_MODULES: Record<NavItemId, ComponentType<any>> = {
  overview: lazy(MODULE_LOADERS.overview!),
  // Keep POS / Checkout eager so critical register interactions open instantaneously.
  pos: PosModule,
  'add-product': lazy(MODULE_LOADERS['add-product']!),
  'edit-product': lazy(MODULE_LOADERS['add-product']!),
  products: lazy(MODULE_LOADERS.products!),
  inventory: lazy(MODULE_LOADERS.inventory!),
  purchases: lazy(MODULE_LOADERS.purchases!),
  suppliers: lazy(MODULE_LOADERS.suppliers!),
  customers: lazy(MODULE_LOADERS.customers!),
  'sales-history': lazy(MODULE_LOADERS['sales-history']!),
  reports: lazy(MODULE_LOADERS.reports!),
  branches: lazy(MODULE_LOADERS.branches!),
  users: lazy(MODULE_LOADERS.users!),
  settings: lazy(MODULE_LOADERS.settings!),
  'ai-assistant': lazy(MODULE_LOADERS['ai-assistant']!),
};

const preloadedIds = new Set<NavItemId>(['pos']);

export function getModuleComponent(id: NavItemId): ComponentType<any> {
  return LAZY_MODULES[id];
}

export function isEagerModule(id: NavItemId): boolean {
  return id === 'pos';
}

export function preloadModule(id: NavItemId): void {
  if (preloadedIds.has(id)) return;
  const loader = MODULE_LOADERS[id];
  if (!loader) return;

  preloadedIds.add(id);
  void loader().catch(() => {
    // Allow retry if a transient preload error occurs.
    preloadedIds.delete(id);
  });
}

export function preloadFrequentModules(): () => void {
  const frequent: NavItemId[] = ['products', 'inventory', 'sales-history'];

  const runPreload = () => {
    frequent.forEach((id) => preloadModule(id));
  };

  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    const idleId = window.requestIdleCallback(runPreload, { timeout: 1500 });
    return () => window.cancelIdleCallback(idleId);
  }

  const timerId = globalThis.setTimeout(runPreload, 800);
  return () => globalThis.clearTimeout(timerId);
}
