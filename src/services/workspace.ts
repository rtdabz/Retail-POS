import { migrateMainDrafts } from './orderDrafts.ts';
import type { BranchSaveInput, TransferInput } from '../types/branches';
import type { PosStoreState, Product, StaffRole } from '../types/pos';
import type { createEngine } from './storeEngine';
import { POS_SEED_STATE } from '../data/posSeedData.ts';

export interface AuthSession {
  userId: string;
  name: string;
  email: string;
  initials: string;
  role: StaffRole;
  assignedRegister: string;
  signedInAt: string;
  binding: string;
}

let state = POS_SEED_STATE;
let allRecords = state;
let session: AuthSession | null = null;
let version = 0;
let setup = false;
let testStore = false;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function apply(reply: {session?: AuthSession; state?: PosStoreState; version?: number; setup?: boolean}) {
  session = reply.session ?? null;
  setup = Boolean(reply.setup);
  allRecords = reply.state ?? POS_SEED_STATE;
  if (session && allRecords.branchId === 'main') {
    migrateMainDrafts(session.userId, allRecords.settings.branchName, allRecords.settings.registerId);
  }
  // Operational screens use current records. Reports and the archive retain the original IDs.
  state = {
    ...allRecords,
    products: allRecords.products.filter(p => !p.archivedAt),
    customers: allRecords.customers.filter(c => !c.archivedAt),
    suppliers: allRecords.suppliers.filter(s => !s.archivedAt),
    users: allRecords.users.filter(u => !u.archivedAt),
  };
  version = reply.version ?? 0;
  listeners.forEach(listener => listener());
}

function notify(message: string) {
  window.dispatchEvent(new CustomEvent('pos-message', { detail: message }));
}

export type CatalogChoice = Pick<Product, 'id' | 'name' | 'sku' | 'barcode' | 'packSize'>;

export interface InventorySummary {
  id: string;
  name: string;
  sku: string;
  unit: string;
  inactive: boolean;
  total: number;
  inTransit: number;
  balances: Partial<Record<string, {quantity: number; threshold: number}>>;
}

const inventoryWrites = new Set(['assignProduct','addProduct','completeSale','refundTransaction','returnSaleItems','voidTransaction',
  'receivePurchaseOrder','adjustStock','repackRice','createPurchaseOrder','sendTransfer','receiveTransfer']);

async function request(action: string, args: unknown[] = [], approval?: string) {
  const binding = session?.binding;
  const expectedVersion = version;
  try {
    // A lost response leaves the key in this tab for the next identical submission.
    let pendingKey: string | undefined;
    let requestId: string | undefined;
    if (inventoryWrites.has(action)) {
      const bytes = new TextEncoder().encode(JSON.stringify([binding, action, args]));
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      pendingKey = 'inventory-request:' + Array.from(new Uint8Array(hash)).join('-');
      requestId = sessionStorage.getItem(pendingKey) ?? crypto.randomUUID();
      sessionStorage.setItem(pendingKey, requestId);
    }
    const response = await fetch('/api/pos', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, args, version: expectedVersion, binding, approval, requestId }),
    });
    const reply = await response.json();
    if (pendingKey && sessionStorage.getItem(pendingKey) === requestId) sessionStorage.removeItem(pendingKey);
    if (binding !== session?.binding) throw new Error('Operator changed. Reload the register.');
    if (!response.ok) {
      if (response.status === 410) {
        apply({});
        window.dispatchEvent(new Event('device-revoked'));
      }
      if (response.status === 401) apply({});
      if (response.status === 409 && session) await refresh();
      throw new Error(reply.error);
    }
    if (action === 'status') testStore = Boolean(reply.testStore);
    if (action === 'status' && binding && binding !== reply.session?.binding) {
      apply({});
      return;
    }
    if (!binding || !reply.version || reply.version >= version) apply(reply);
    if (reply.warning) {
      if (action === 'backup') throw new Error(reply.warning);
      window.setTimeout(() => notify(reply.warning), 250);
    }
    return reply.result;
  } catch (error) {
    const message = error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
      ? error.message : 'Register unavailable. Reconnect and check records before retrying.';
    notify(message);
    throw new Error(message);
  }
}
async function refresh() { await request('status'); }

export const authService = {
  isTestStore: () => testStore,
  subscribe, getSession: () => session, needsSetup: () => setup, refresh,
  async signIn(input: {email: string; password: string; remember: boolean}) {
    await request('login', [input]);
    if (!session) throw new Error('Unable to open session.');
    return session;
  },
  async setupOwner(input: {setupToken: string; email: string; password: string; remember: boolean; name: string; pin: string; importLocal: boolean}) {
    if (!setup) throw new Error('This store has already been set up. Sign in instead.');
    const legacy = setup && input.importLocal ? localStorage.getItem('rfpos_store_v2') : null;
    await request('setup', [{ ...input, legacy: legacy ? JSON.parse(legacy) : undefined }]);
    if (!session) throw new Error('Unable to open session.');
    if (legacy && localStorage.getItem('rfpos_store_v2') === legacy) localStorage.removeItem('rfpos_store_v2');
    return session;
  },
  async signOut() {
    try { await request('logout'); }
    finally { apply({}); }
  },
};

type Engine = ReturnType<typeof createEngine>;
function mutation<K extends keyof Engine>(name: K) {
  return (...args: Parameters<Engine[K]>): Promise<ReturnType<Engine[K]>> => request(name, args);
}

export const posStore = {
  availableProducts: (): Promise<CatalogChoice[]> => request('availableProducts'),
  assignProduct: (id: string): Promise<void> => request('assignProduct', [id]),
  consolidatedInventory: (): Promise<InventorySummary[]> => request('getConsolidatedInventory'),
  legacyHistory: (): Promise<unknown[]> => request('legacyHistory'),
  returnSaleItems: (id: string, quantities: number[], revision: number, approval?: string) =>
    request('returnSaleItems', [id, quantities, revision], approval),
  voidTransaction: (id: string, approval?: string) => request('voidTransaction', [id], approval),
  switchBranch: (id: string) => request('switchBranch', [id]),
  saveBranch: (input: BranchSaveInput) => request('saveBranch', [input]),
  sendTransfer: (input: TransferInput) => request('sendTransfer', [input]),
  receiveTransfer: (id: string) => request('receiveTransfer', [id]),
  subscribe, getState: () => state, getAllRecords: () => allRecords,
  setArchived: mutation('setArchived'),
  completeSale: (input: Parameters<Engine['completeSale']>[0] & { expectedTotal: number }, approval?: string):
    Promise<ReturnType<Engine['completeSale']>> => request('completeSale', [input], approval),
  addStaffUser: (input: Omit<Parameters<Engine['addStaffUser']>[0], 'assignedRegister'> & { branchIds: string[] }, password: string):
    Promise<ReturnType<Engine['addStaffUser']>> => request('addStaffUser', [input, password]),
  refundTransaction: (id: string, approval?: string) => request('refundTransaction', [id], approval),
  settleTransactionCredit: (id: string, approval?: string) => request('settleTransactionCredit', [id], approval),
  addProduct: mutation('addProduct'), updateProduct: mutation('updateProduct'),
  addSupplier: mutation('addSupplier'), addCustomer: mutation('addCustomer'),
  setBranchAccess: (id: string, enabled: boolean) => request('setBranchAccess', [id, enabled]),
  updateStaffUser: (id: string, patch: {status?: 'Active' | 'Inactive'; role?: StaffRole; branchIds?: string[]}) =>
    request('updateStaffUser', [id, patch]),
  repackRice: mutation('repackRice'),
  adjustStock: mutation('adjustStock'),
  createPurchaseOrder: mutation('createPurchaseOrder'), receivePurchaseOrder: mutation('receivePurchaseOrder'),
  updateSettings: mutation('updateSettings'),
  resetCashierPassword: (id: string, password: string) => request('resetCashierPassword', [id, password]),
  updateCredit: (id: string, limit: number) => request('updateCredit', [id, limit]),
  openShift: (cash: number) => request('openShift', [cash]),
  closeShift: (cash: number, id?: string) => request('closeShift', [cash,id]),
  changeSecrets: (current: string, password: string, pin: string) => request('changeSecrets', [{current,password,pin}]),
  backup: () => request('backup'),
};
