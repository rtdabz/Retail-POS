import { createElement, type ComponentType } from 'react';
import type { NavItemId } from '../../types/dashboard';
import { ChartSkeleton } from './ChartSkeleton';
import { CustomersSkeleton } from './CustomersSkeleton';
import {
  ActivityTabSkeleton,
  AttentionsTabSkeleton,
  DashboardSkeleton,
  OverviewTabSkeleton,
  ReportsTabSkeleton,
} from './DashboardSkeleton';
import { InventorySkeleton } from './InventorySkeleton';
import { PosCheckoutSkeleton } from './PosCheckoutSkeleton';
import { ProductsSkeleton } from './ProductsSkeleton';
import {
  CircularProgressSkeleton,
  GoalProgressSkeleton,
  ProgressBarSkeleton,
  ProgressGroupSkeleton,
  SegmentedProgressSkeleton,
} from './ProgressSkeleton';
import { PurchasesSkeleton } from './PurchasesSkeleton';
import { ReportsSkeleton } from './ReportsSkeleton';
import { SalesHistorySkeleton } from './SalesHistorySkeleton';
import { SettingsSkeleton } from './SettingsSkeleton';
import { SuppliersSkeleton } from './SuppliersSkeleton';
import { UsersSkeleton } from './UsersSkeleton';
import { AiAssistantSkeleton } from './AiAssistantSkeleton';

export {
  ActivityTabSkeleton,
  AiAssistantSkeleton,
  AttentionsTabSkeleton,
  ChartSkeleton,
  CircularProgressSkeleton,
  CustomersSkeleton,
  DashboardSkeleton,
  GoalProgressSkeleton,
  InventorySkeleton,
  OverviewTabSkeleton,
  PosCheckoutSkeleton,
  ProductsSkeleton,
  ProgressBarSkeleton,
  ProgressGroupSkeleton,
  PurchasesSkeleton,
  ReportsSkeleton,
  ReportsTabSkeleton,
  SalesHistorySkeleton,
  SegmentedProgressSkeleton,
  SettingsSkeleton,
  SuppliersSkeleton,
  UsersSkeleton,
};

const MODULE_SKELETON_MAP: Record<NavItemId, ComponentType> = {
  overview: DashboardSkeleton,
  pos: PosCheckoutSkeleton,
  products: ProductsSkeleton,
  'add-product': ProductsSkeleton,
  'edit-product': ProductsSkeleton,
  inventory: InventorySkeleton,
  purchases: PurchasesSkeleton,
  suppliers: SuppliersSkeleton,
  customers: CustomersSkeleton,
  'sales-history': SalesHistorySkeleton,
  reports: ReportsSkeleton,
  branches: UsersSkeleton,
  users: UsersSkeleton,
  settings: SettingsSkeleton,
  'ai-assistant': AiAssistantSkeleton,
};

export function ModuleSkeleton({ moduleId }: { moduleId: NavItemId }) {
  const SkeletonComponent = MODULE_SKELETON_MAP[moduleId] ?? DashboardSkeleton;
  return createElement(SkeletonComponent);
}
