import { useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { ModuleSkeleton } from './components/skeletons';
import { LazyBoundary } from './components/ui/LazyBoundary';
import { ConfirmModal } from './components/ui/modal';
import { Toast } from './components/ui/Toast';
import { INITIAL_NOTIFICATIONS } from './data/mockData';
import { useAuth } from './hooks/useAuth';
import {
  getModuleComponent,
  isEagerModule,
  preloadFrequentModules,
} from './modules/moduleRegistry';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import {
  authService,
  canAccessNav,
  getDefaultNavForRole,
  type AuthSession,
} from './services/authService';
import type { NavItemId, NotificationItem } from './types/dashboard';

export type AppRoute = 'landing' | 'login' | 'app';

function readRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash.replace(/^#/, '');
  const path = window.location.pathname;
  if (hash === '/login' || path === '/login') return 'login';
  if (hash === '/app' || hash === '/dashboard' || path === '/app') return 'app';
  return 'landing';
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

  const [activeNav, setActiveNav] = useState<NavItemId>(() =>
    session ? getDefaultNavForRole(session.role) : 'overview'
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  // Synchronize URL hash navigation (works on web servers and Electron file:// bundles)
  useEffect(() => {
    const handleHashChange = () => {
      const target = readRouteFromLocation();
      if (target === 'app' && !authService.getSession()) {
        setRoute('login');
        setLocationRoute('login');
        return;
      }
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

  const handleSelectNav = (id: NavItemId) => {
    if (session && !canAccessNav(session.role, id)) {
      setToastMessage(`Role "${session.role}" does not have access to this module.`);
      return;
    }
    setActiveNav(id);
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
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    setToastMessage('All notifications marked as read.');
  };

  const handleConfirmLogout = () => {
    setLogoutDialogOpen(false);
    authService.signOut();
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
      onNavigate={handleSelectNav}
      onBackToOverview={() => handleSelectNav('overview')}
      onNotify={setToastMessage}
    />
  );

  return (
    <>
      {route === 'landing' ? (
        <LandingPage
          session={session}
          onNavigateLogin={() => navigateTo('login')}
          onOpenWorkspace={() => navigateTo('app')}
        />
      ) : route === 'login' || !session ? (
        <LoginPage
          onSuccess={handleLoginSuccess}
          onBackToLanding={() => navigateTo('landing')}
        />
      ) : (
        <AppShell
          activeNav={resolvedNav}
          onSelectNav={handleSelectNav}
          notifications={notifications}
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

      <ConfirmModal
        open={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        onConfirm={handleConfirmLogout}
        title={`Sign out of ${session?.assignedRegister ?? 'Register 01'}?`}
        description="Your local workspace state remains saved for the next shift."
        confirmLabel="Confirm Sign Out"
      >
        You are currently signed in as{' '}
        <strong className="font-semibold text-zinc-900">
          {session?.name ?? 'Operator'}
        </strong>{' '}
        ({session?.role ?? 'Staff'}) on{' '}
        <strong className="font-semibold text-zinc-900">
          Main Branch · {session?.assignedRegister ?? 'Register 01'}
        </strong>
        .
      </ConfirmModal>

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </>
  );
}
