import { useAuth } from '../../hooks/useAuth';
import { sections } from '../../services/authService';
import { NAV_ITEMS } from '../../data/mockData';
import { useEffect, useState, type ReactNode } from 'react';
import type { NavItemId, NotificationItem } from '../../types/dashboard';
import { PageTransition } from '../ui/PageTransition';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  activeNav: NavItemId;
  onSelectNav: (id: NavItemId, sku?: string) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function AppShell({
  activeNav,
  onSelectNav,
  notifications,
  onMarkAllRead,
  onLogout,
  children,
}: AppShellProps) {
  const owner = useAuth()?.role === 'Owner';
  const parent = sections[activeNav] ?? activeNav;
  const child = Object.entries(sections).find(([,id]) => id === parent)?.[0] as NavItemId | undefined;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.innerWidth < 1280);
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 1279px)');
    const update = () => setSidebarCollapsed(narrow.matches);
    narrow.addEventListener('change', update);
    return () => narrow.removeEventListener('change', update);
  }, []);
  const isFixedViewport = activeNav === 'pos' || activeNav === 'ai-assistant';

  return (
    <div
      className={`bg-[var(--bg-workspace)] text-[var(--rf-text-main)] ${
        isFixedViewport ? 'h-dvh overflow-hidden' : 'min-h-screen'
      }`}
    >
      <Sidebar
        activeNav={activeNav}
        onSelectNav={id => {
          if (window.innerWidth < 1280) setSidebarCollapsed(true);
          onSelectNav(id);
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onLogout={onLogout}
      />

      <div
        className={`flex flex-col transition-[padding-left] duration-200 ease-out ${
          isFixedViewport ? 'h-full min-h-0 min-w-0 overflow-hidden' : 'min-h-screen'
        } ${sidebarCollapsed ? 'pl-[68px]' : 'pl-[68px] xl:pl-[244px]'}`}
      >
        <Header
          activeNav={activeNav}
          onSelectNav={onSelectNav}
          notifications={notifications}
          onMarkAllRead={onMarkAllRead}
          onLogout={onLogout}
        />

        <main
          className={
            isFixedViewport
              ? 'flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden px-2 py-2 sm:px-4 sm:py-3'
              : 'flex-1 px-3 py-5 sm:px-6'
          }
        >
          <div
            className={
              isFixedViewport
                ? 'mx-auto flex h-full w-full max-w-[1440px] min-h-0 min-w-0 flex-col overflow-hidden'
                : 'mx-auto max-w-[1440px]'
            }
          >
            {owner && child && activeNav !== 'add-product' && activeNav !== 'edit-product' && <nav aria-label="Section" className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">
              {[parent, child, ...(parent === 'settings' ? ['branches' as const] : [])].map(id => (
                <button key={id} onClick={() => onSelectNav(id)} aria-current={id === activeNav ? 'page' : undefined}
                  className={`border-b-2 px-4 py-3 text-sm font-medium ${id === activeNav ? 'border-emerald-800 text-emerald-900' : 'border-transparent text-slate-600 hover:bg-white'}`}>
                  {id === 'users' ? 'Staff & permissions' : NAV_ITEMS.find(item => item.id === id)?.label}
                </button>
              ))}
            </nav>}
            <PageTransition
              transitionKey={activeNav}
              className={
                isFixedViewport
                  ? 'flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden'
                  : ''
              }
            >
              {children}
            </PageTransition>
          </div>
        </main>
      </div>

    </div>
  );
}
