import { buildDashboardOverview, posStore } from './posStore';
import type {
  CategoryReportItem,
  InventoryWarningItem,
  KpiMetric,
  LowStockItem,
  NavItemId,
  OutOfStockItem,
  PaymentBreakdownItem,
  StoreActivityItem,
  TopProduct,
  TransactionRecord,
} from '../types/dashboard';

export interface DashboardOverviewPayload {
  todaySales: number;
  totalWeightKg: number;
  soldSummary: string;
  unpaid: number;
  kpis: KpiMetric[];
  topProducts: TopProduct[];
  recentTransactions: TransactionRecord[];
  lowStockAlerts: LowStockItem[];
  outOfStockItems: OutOfStockItem[];
  inventoryWarnings: InventoryWarningItem[];
  paymentBreakdown: PaymentBreakdownItem[];
  categoryReport: CategoryReportItem[];
  activityLog: StoreActivityItem[];
}

function waitWithSignal(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    function onAbort() {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchDashboardOverview(
  signal: AbortSignal
): Promise<DashboardOverviewPayload> {
  await waitWithSignal(450, signal);
  return buildDashboardOverview(posStore.getAllRecords());
}

export async function fetchModuleBootstrap(
  moduleId: NavItemId,
  signal: AbortSignal
): Promise<{ moduleId: NavItemId; syncedAt: string }> {
  await waitWithSignal(300, signal);
  return {
    moduleId,
    syncedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}
