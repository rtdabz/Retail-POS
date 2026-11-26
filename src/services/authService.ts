import { posStore } from './posStore';
import type { NavItemId } from '../types/dashboard';
import type { StaffRole, StaffUser } from '../types/pos';

const AUTH_STORAGE_KEY = 'rfpos_auth_v1';

export interface AuthSession {
  userId: string;
  name: string;
  initials: string;
  email: string;
  role: StaffRole;
  assignedRegister: string;
  signedInAt: string;
}

const ROLE_ALLOWED_NAV: Record<StaffRole, NavItemId[]> = {
  Manager: [
    'overview',
    'pos',
    'products',
    'inventory',
    'purchases',
    'suppliers',
    'customers',
    'sales-history',
    'reports',
    'users',
    'settings',
    'ai-assistant',
  ],
  Cashier: [
    'overview',
    'pos',
    'products',
    'inventory',
    'customers',
    'sales-history',
    'ai-assistant',
  ],
  Warehouse: [
    'overview',
    'products',
    'inventory',
    'purchases',
    'suppliers',
    'ai-assistant',
  ],
};

const ROLE_DEFAULT_NAV: Record<StaffRole, NavItemId> = {
  Manager: 'overview',
  Cashier: 'pos',
  Warehouse: 'inventory',
};

type AuthListener = () => void;
const authListeners = new Set<AuthListener>();

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(AUTH_STORAGE_KEY) ??
      window.sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed || !parsed.userId || !parsed.email || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

let currentSession: AuthSession | null = readStoredSession();

function persistSession(session: AuthSession | null, remember = true): void {
  currentSession = session;
  if (typeof window !== 'undefined') {
    try {
      if (session) {
        if (remember) {
          window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
          window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
        } else {
          window.sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
          window.localStorage.removeItem(AUTH_STORAGE_KEY);
        }
      } else {
        window.localStorage.removeItem(AUTH_STORAGE_KEY);
        window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors gracefully
    }
  }
  authListeners.forEach((listener) => listener());
}

export function canAccessNav(role: StaffRole, navId: NavItemId): boolean {
  return ROLE_ALLOWED_NAV[role].includes(navId);
}

export function getDefaultNavForRole(role: StaffRole): NavItemId {
  return ROLE_DEFAULT_NAV[role];
}

export const authService = {
  getSession(): AuthSession | null {
    return currentSession;
  },

  subscribe(listener: AuthListener): () => void {
    authListeners.add(listener);
    return () => {
      authListeners.delete(listener);
    };
  },

  signIn(input: { email: string; password: string; remember?: boolean }): AuthSession {
    const cleanEmail = input.email.trim().toLowerCase();
    const password = input.password;

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Enter a valid staff email address.');
    }
    if (!password || password.length < 4) {
      throw new Error('Password must be at least 4 characters.');
    }

    const staffList: StaffUser[] = posStore.getState().users;
    const matched = staffList.find((u) => u.email.toLowerCase() === cleanEmail);

    if (!matched) {
      throw new Error('No staff account matches that email address.');
    }

    if (matched.status !== 'Active') {
      throw new Error(
        `${matched.name}'s account is currently inactive. Contact a Store Manager.`
      );
    }

    const session: AuthSession = {
      userId: matched.id,
      name: matched.name,
      initials: matched.initials,
      email: matched.email,
      role: matched.role,
      assignedRegister: matched.assignedRegister,
      signedInAt: new Date().toISOString(),
    };

    persistSession(session, input.remember ?? true);
    return session;
  },

  signOut(): void {
    persistSession(null);
  },
};
