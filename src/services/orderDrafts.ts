import type { SellingType } from '../types/pos';

export interface OrderDraft {
  customerId: string;
  sellingMode: SellingType;
  cart: { productId: string; sellingType: SellingType; quantity: number }[];
}

interface RegisterDrafts {
  active?: OrderDraft;
  held: OrderDraft[];
}

const memory = new Map<string, RegisterDrafts>();

function validDraft(draft: OrderDraft) {
  return typeof draft.customerId === 'string' &&
    ['Retail', 'Wholesale'].includes(draft.sellingMode) &&
    Array.isArray(draft.cart) && draft.cart.length > 0 &&
    draft.cart.every(line => typeof line.productId === 'string' &&
      ['Retail', 'Wholesale'].includes(line.sellingType) &&
      Number.isFinite(line.quantity) && line.quantity > 0);
}

// The original single-store register keyed drafts by a mutable display name.
export function migrateMainDrafts(userId: string, branchName: string, register: string) {
  const oldKey = JSON.stringify(['pos-order-v1', userId, branchName, register]);
  const newKey = JSON.stringify(['pos-order-v2', userId, 'main', register]);
  try {
    const saved = sessionStorage.getItem(oldKey);
    if (saved && !sessionStorage.getItem(newKey)) {
      sessionStorage.setItem(newKey, saved);
      sessionStorage.removeItem(oldKey);
    }
  } catch { /* Session storage is optional. */ }
}

// Keep tender and payment credentials out of recoverable orders.
export function readDrafts(key: string): RegisterDrafts {
  const cached = memory.get(key);
  if (cached) return cached;
  try {
    const saved: RegisterDrafts = JSON.parse(sessionStorage.getItem(key) ?? '{}');
    if (Array.isArray(saved.held) && saved.held.every(validDraft) &&
        (!saved.active || validDraft(saved.active))) return saved;
  } catch { /* Storage may be disabled or contain an old draft. */ }
  return { held: [] };
}

export function saveDrafts(key: string, drafts: RegisterDrafts) {
  memory.set(key, drafts);
  try {
    if (!drafts.active && !drafts.held.length) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(drafts));
  } catch {
    // Navigation still works in memory. Avoid reviving a stale sale after reload.
    try { sessionStorage.removeItem(key); } catch { /* Storage disabled. */ }
  }
}
