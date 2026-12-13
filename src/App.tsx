import { lazy, useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { ModuleSkeleton } from './components/skeletons';
import { LazyBoundary } from './components/ui/LazyBoundary';
import { ConfirmModal } from './components/ui/modal';
import { Toast } from './components/ui/Toast';
import { usePosStore } from './hooks/usePosStore';
import { useAuth } from './hooks/useAuth';
import {
  getModuleComponent,
  isEagerModule,
  preloadFrequentModules,
} from './modules/moduleRegistry';
import LoginPage from './pages/LoginPage';
import {
  authService,
  canAccessNav,
  getDefaultNavForRole,
  type AuthSession,
} from './services/authService';
import type { NavItemId, NotificationItem } from './types/dashboard';

export type AppRoute = 'landing' | 'login' | 'app' | 'owner-setup';

const LandingPage = lazy(() => import('./pages/LandingPage'));

function isDesktopRegister() {
  return typeof window !== 'undefined' && 'retailPosDesktop' in window && window.retailPosDesktop === true;
}

function ownerToken() {
  return window.location.hash.match(/^#\/owner-setup\/([a-f0-9]{64})$/)?.[1];
}

const productHashes = { products: '#/app/products', 'add-product': '#/app/products/new' };

function editProductId() {
  return window.location.hash.match(/^#\/app\/products\/([^/]+)\/edit$/)?.[1];
}

function productRoute(): NavItemId | undefined {
  if (editProductId()) return 'edit-product';
  if (window.location.hash === productHashes.products) return 'products';
  if (window.location.hash === productHashes['add-product']) return 'add-product';
}

function readRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash.replace(/^#/, '');
  const path = window.location.pathname;
  if (ownerToken() && authService.needsSetup()) return 'owner-setup';
  if (productRoute()) return 'app';
  if (hash.startsWith('/owner-setup') || hash === '/login' || path === '/login') return 'login';
  if (hash === '/app' || hash === '/dashboard' || path === '/app') return 'app';
  return isDesktopRegister() ? 'login' : 'landing';
}

function setLocationRoute(nextRoute: AppRoute): void {
  if (typeof window === 'undefined') return;
  const targetHash =
    nextRoute === 'login' ? '#/login' : nextRoute === 'app' ? '#/app' : '#/';
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
}

export function App() {
  const session = useAuth();
  const [route, setRoute] = useState<AppRoute>(() => {
    const initial = readRouteFromLocation();
    if (initial === 'app' && !authService.getSession()) {
      return 'login';
    }
    return initial;
  });

  const [editingId, setEditingId] = useState(editProductId);
  const [activeNav, setActiveNav] = useState<NavItemId>(() =>
    session ? (productRoute() ?? getDefaultNavForRole(session.role)) : 'overview'
  );
  const store = usePosStore();
  const [readAlerts, setReadAlerts] = useState<string[]>([]);
  useEffect(() => {
    setReadAlerts([]);
    setStockLookup({ sku: '', revision: 0 });
    setSettingsDirty(false);
  }, [store.branchId]);
  const notifications: NotificationItem[] = store.settings.lowStockAlertsEnabled
    ? store.products.filter(p => p.active && p.stockKg <= p.reorderPointKg).map(p => ({
      id: p.id, type: 'alert', title: p.stockKg ? 'Low stock' : 'Out of stock',
      description: p.name + ' · ' + p.stockKg + ' ' + p.retailUnit + ' remaining', time: 'Current inventory',
      unread: !readAlerts.includes(p.id),
    })) : [];
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [exitAfterLogout, setExitAfterLogout] = useState(false);

  useEffect(() => {
    // Let the workspace unmount and remove its unsaved-change guard before closing.
    // Electron quits when its last register window closes.
    if (exitAfterLogout && !session) window.close();
  }, [exitAfterLogout, session]);

  useEffect(() => {
    const message = (e: Event) => setToastMessage((e as CustomEvent<string>).detail);
    window.addEventListener('pos-message', message);
    return () => window.removeEventListener('pos-message', message);
  }, []);

  useEffect(() => {
    if (!session) return;
    const refresh = () => { void authService.refresh().catch(() => {}); };
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, [session?.binding]);

  // Synchronize hash navigation in the browser and the desktop register.
  useEffect(() => {
    const handleHashChange = () => {
      const target = readRouteFromLocation();
      if (target === 'app' && !authService.getSession()) {
        setRoute('login');
        setLocationRoute('login');
        return;
      }
      const page = productRoute();
      setEditingId(editProductId());
      if (page) setActiveNav(page);
      else if (target === 'app') setActiveNav(current =>
        current === 'add-product' || current === 'edit-product' ? 'products' : current);
      setRoute(target);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Preload frequent modules once authenticated inside workspace
  useEffect(() => {
    if (route !== 'app' || !session) return;
    return preloadFrequentModules();
  }, [route, session]);

  const navigateTo = (nextRoute: AppRoute) => {
    if (nextRoute === 'app' && !authService.getSession()) {
      setRoute('login');
      setLocationRoute('login');
      return;
    }
    setRoute(nextRoute);
    setLocationRoute(nextRoute);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0 });
    }
  };

  const [stockLookup, setStockLookup] = useState({ sku: '', revision: 0 });
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [pendingNav, setPendingNav] = useState<{ id: NavItemId; sku: string }>();
  const handleSelectNav = (id: NavItemId, sku = '') => {
    if (settingsDirty && activeNav === 'settings' && id !== 'settings') {
      setPendingNav({ id, sku });
      return;
    }
    selectNav(id, sku);
  };
  const selectNav = (id: NavItemId, sku: string) => {
    if (session && !canAccessNav(session.role, id)) {
      setToastMessage(`Role "${session.role}" does not have access to this module.`);
      return;
    }
    if (id === 'add-product' || id === 'products') {
      const hash = productHashes[id];
      if (id === 'add-product' && !productRoute()) {
        window.history.replaceState(null, '', productHashes.products);
      }
      if (id === 'products' && window.history.state?.fromCatalog) {
        window.history.back();
      } else if (id === 'add-product' && productRoute() !== id) {
        window.history.pushState({ fromCatalog: true }, '', hash);
      } else {
        window.history.replaceState(null, '', hash);
      }
    } else if (productRoute()) {
      window.history.replaceState(null, '', '#/app');
    }
    if (id === 'inventory') setStockLookup(prev => ({ sku, revision: prev.revision + 1 }));
    setActiveNav(id);
    window.scrollTo({ top: 0 });
  };

  const handleLoginSuccess = (newSession: AuthSession) => {
    setActiveNav(getDefaultNavForRole(newSession.role));
    setToastMessage(`Signed in as ${newSession.name} (${newSession.role}).`);
    navigateTo('app');
  };

  const handleOpenLogoutDialog = () => {
    setLogoutDialogOpen(true);
  };

  const handleMarkAllRead = () => {
    setReadAlerts(notifications.map(n => n.id));
    setToastMessage('All notifications marked as read.');
  };

  const handleConfirmLogout = async () => {
    try {
      await authService.signOut();
    } catch {
      setLogoutDialogOpen(false);
      return;
    }
    setLogoutDialogOpen(false);
    if (isDesktopRegister()) {
      setExitAfterLogout(true);
      return;
    }
    setToastMessage('Signed out of workspace.');
    navigateTo('login');
  };

  const resolvedNav: NavItemId =
    session && !canAccessNav(session.role, activeNav)
      ? getDefaultNavForRole(session.role)
      : activeNav;

  const ActiveModule = getModuleComponent(resolvedNav);
  const moduleElement = (
    <ActiveModule
      key={resolvedNav === 'inventory' ? stockLookup.revision : resolvedNav}
      initialSku={resolvedNav === 'inventory' ? stockLookup.sku : undefined}
      editingProduct={resolvedNav === 'edit-product'
        ? store.products.find(product => encodeURIComponent(product.id) === editingId) ?? null
        : undefined}
      onEditProduct={(id: string) => {
        const encodedId = encodeURIComponent(id);
        window.history.pushState({ fromCatalog: true }, '', `${productHashes.products}/${encodedId}/edit`);
        setEditingId(encodedId);
        setActiveNav('edit-product');
        window.scrollTo({ top: 0 });
      }}
      onDirtyChange={setSettingsDirty}
      onNavigate={handleSelectNav}
      onBackToOverview={() => handleSelectNav('overview')}
      onNotify={setToastMessage}
    />
  );

  return (
    <>
      {route === 'landing' ? (
        <LazyBoundary fallback={<main role="status" className="p-8">Loading Retail POS…</main>}>
          <LandingPage
            session={session}
            onNavigateLogin={() => navigateTo('login')}
            onOpenWorkspace={() => navigateTo('app')}
          />
        </LazyBoundary>
      ) : route === 'login' || route === 'owner-setup' || !session ? (
        <LoginPage
          key={route}
          setupToken={route === 'owner-setup' ? ownerToken() : undefined}
          onSuccess={handleLoginSuccess}
          onBackToLanding={isDesktopRegister() ? undefined : () => navigateTo('landing')}
        />
      ) : (
        <AppShell
          key={session.binding}
          activeNav={resolvedNav}
          onSelectNav={handleSelectNav}
          notifications={session.role === 'Owner' ? notifications : []}
          onMarkAllRead={handleMarkAllRead}
          onLogout={handleOpenLogoutDialog}
        >
          {isEagerModule(resolvedNav) ? (
            moduleElement
          ) : (
            <LazyBoundary
              resetKey={resolvedNav}
              fallback={<ModuleSkeleton moduleId={resolvedNav} />}
            >
              {moduleElement}
            </LazyBoundary>
          )}
        </AppShell>
      )}

      <ConfirmModal open={!!pendingNav && settingsDirty} title="Discard unsaved settings?"
        message="Leaving this page will discard your changes." tone="warning"
        confirmLabel="Discard changes" cancelLabel="Keep editing"
        onClose={() => setPendingNav(undefined)}
        onConfirm={() => {
          if (pendingNav) selectNav(pendingNav.id, pendingNav.sku);
          setPendingNav(undefined);
        }} />
      <ConfirmModal
        open={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        onConfirm={handleConfirmLogout}
        title={isDesktopRegister() ? 'Sign out and close Retail POS?' : `Sign out of ${session?.assignedRegister ?? 'Register 01'}?`}
        description={isDesktopRegister()
          ? 'Closing the app clears unfinished and held orders. Close the cash shift separately. To switch users and keep orders, use Lock register.'
          : 'Orders remain available to this account in this tab. Close the cash shift separately.'}
        confirmLabel={isDesktopRegister() ? 'Sign out and close' : 'Confirm Sign Out'}
      >
        {settingsDirty && <p>Signing out will discard unsaved settings.</p>}
        You are currently signed in as{' '}
        <strong className="font-semibold text-zinc-900">
          {session?.name ?? 'Operator'}
        </strong>{' '}
        ({session?.role ?? 'Staff'}) on{' '}
        <strong className="font-semibold text-zinc-900">
          {store.settings.branchName} · {session?.assignedRegister ?? 'Register 01'}
        </strong>
        .
      </ConfirmModal>

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </>
  );
}
