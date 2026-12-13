import type { ProductCategory } from './pos';
export type NavItemId =
  | 'overview'
  | 'pos'
  | 'products'
  | 'add-product'
  | 'edit-product'
  | 'inventory'
  | 'purchases'
  | 'suppliers'
  | 'customers'
  | 'sales-history'
  | 'reports'
  | 'branches'
  | 'users'
  | 'settings'
  | 'ai-assistant';

export type DashboardTabId = 'overview' | 'attentions' | 'reports' | 'activity';

export type NavGroupId = 'operations' | 'catalog' | 'sales' | 'admin' | 'support';

export interface NavItem {
  id: NavItemId;
  label: string;
  group: NavGroupId;
  description: string;
  badge?: string;
}

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  sublabel: string;
  delta: string;
  trend: 'up' | 'down' | 'neutral';
  tone: 'emerald' | 'zinc' | 'amber' | 'rose';
}

export type ChartPeriod = 'today' | '7d' | '30d';

export interface SalesDataPoint {
  label: string;
  fullLabel: string;
  totalSales: number;
  riceSales: number;
  transactions: number;
}

export interface TransactionRecord {
  id: string;
  receiptNo: string;
  customer: string;
  customerType: 'Walk-in' | 'Wholesale' | 'Farm Account';
  itemsSummary: string;
  totalWeightKg: number;
  quantitySummary?: string;
  paymentMethod: 'Cash' | 'Card' | 'Bank Transfer' | 'Credit Terms';
  amount: number;
  status: 'Completed' | 'Pending' | 'Refunded';
  timestamp: string;
}

export interface TopProduct {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  packSize: string;
  unitsSold: number;
  unitLabel?: string;
  revenue: number;
  sharePercent: number;
  stockRemaining: number;
}

export interface LowStockItem {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  currentStock: number;
  reorderPoint: number;
  unitLabel: string;
  supplier: string;
  severity: 'Critical' | 'Low';
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  type: 'alert' | 'order' | 'system';
  unread: boolean;
}

export interface OutOfStockItem {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  reorderPoint: number;
  unitLabel: string;
  supplier: string;
  lastSold: string;
}

export interface InventoryWarningItem {
  id: string;
  title: string;
  detail: string;
  category: 'Inventory' | 'Credit' | 'Receiving' | 'Hardware';
  severity: 'High' | 'Medium';
  time: string;
  targetNav: NavItemId;
  actionLabel: string;
}

export interface PaymentBreakdownItem {
  method: TransactionRecord['paymentMethod'];
  count: number;
  amount: number;
  sharePercent: number;
}

export interface CategoryReportItem {
  category: string;
  skus: number;
  stockUnits: number;
  stockSummary?: string;
  revenueToday: number;
  sharePercent: number;
}

export interface StoreActivityItem {
  id: string;
  title: string;
  description: string;
  category: 'Inventory' | 'Products' | 'System';
  actor: string;
  timestamp: string;
}
