import { useState, type ReactNode } from 'react';
import type { NavItemId, NotificationItem } from '../../types/dashboard';
import { PageTransition } from '../ui/PageTransition';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { SupportChatBubble } from './SupportChatBubble';

interface AppShellProps {
  activeNav: NavItemId;
  onSelectNav: (id: NavItemId) => void;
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const isFixedViewport = activeNav === 'pos' || activeNav === 'ai-assistant';

  return (
    <div
      className={`bg-[var(--bg-workspace)] text-[var(--rf-text-main)] ${
        isFixedViewport ? 'h-dvh overflow-hidden' : 'min-h-screen'
      }`}
    >
      <Sidebar
        activeNav={activeNav}
        onSelectNav={onSelectNav}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onLogout={onLogout}
      />

      <div
        className={`flex flex-col transition-[padding-left] duration-200 ease-out ${
          isFixedViewport ? 'h-full min-h-0 min-w-0 overflow-hidden' : 'min-h-screen'
        } ${sidebarCollapsed ? 'pl-[68px]' : 'pl-[244px]'}`}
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
              ? 'flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden px-6 py-4'
              : 'flex-1 px-6 py-5'
          }
        >
          <div
            className={
              isFixedViewport
                ? 'mx-auto flex h-full w-full max-w-[1440px] min-h-0 min-w-0 flex-col overflow-hidden'
                : 'mx-auto max-w-[1440px]'
            }
          >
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

      <SupportChatBubble />
    </div>
  );
}
