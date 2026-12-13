import {
  BarChart3,
  Bot,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  ScanBarcode,
  Settings,
  Truck,
  Store,
  UserCog,
  Users,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { NAV_GROUPS, NAV_ITEMS } from '../../data/mockData';
import { useAuth } from '../../hooks/useAuth';
import { usePosStore } from '../../hooks/usePosStore';
import { preloadModule } from '../../modules/moduleRegistry';
import { PRIMARY_NAV, sections } from '../../services/authService';
import type { NavGroupId, NavItemId } from '../../types/dashboard';
import { BrandLogo } from '../brand/BrandLogo';
import { Avatar } from '../ui/Avatar';

interface SidebarProps {
  activeNav: NavItemId;
  onSelectNav: (id: NavItemId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onLogout: () => void;
}

const NAV_ICONS: Record<NavItemId, ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  pos: ScanBarcode,
  products: Package,
  'add-product': Package,
  'edit-product': Package,
  inventory: Boxes,
  purchases: ClipboardList,
  suppliers: Truck,
  customers: Users,
  'sales-history': Receipt,
  reports: BarChart3,
  branches: Store,
  users: UserCog,
  settings: Settings,
  'ai-assistant': Bot,
};

export function Sidebar({
  activeNav,
  onSelectNav,
  collapsed,
  onToggleCollapse,
  onLogout,
}: SidebarProps) {
  const store = usePosStore();
  const session = useAuth();
  const activeRole = session?.role ?? 'Cashier';
  const selected = activeRole === 'Owner' ? sections[activeNav] ?? activeNav : activeNav;
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Partial<Record<NavItemId, HTMLButtonElement | null>>>({});

  const [openGroups, setOpenGroups] = useState<Record<NavGroupId, boolean>>({
    operations: true,
    catalog: true,
    sales: true,
    admin: true,
    support: true,
  });

  const [indicator, setIndicator] = useState<{
    top: number;
    height: number;
    visible: boolean;
  }>({ top: 0, height: 0, visible: false });

  const toggleGroup = (groupId: NavGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Measure active item position relative to scrollable nav so the accent bar glides smoothly
  useLayoutEffect(() => {
    const navEl = navRef.current;
    const activeEl = itemRefs.current[selected];
    const activeItem = NAV_ITEMS.find((item) => item.id === selected);

    if (!navEl || !activeEl || !activeItem) {
      setIndicator((prev) => ({ ...prev, visible: false }));
      return;
    }

    const groupIsOpen = collapsed || openGroups[activeItem.group];
    if (!groupIsOpen) {
      setIndicator((prev) => ({ ...prev, visible: false }));
      return;
    }

    const navRect = navEl.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();

    setIndicator({
      top: itemRect.top - navRect.top + navEl.scrollTop + 6,
      height: Math.max(0, itemRect.height - 12),
      visible: true,
    });
  }, [selected, collapsed, openGroups]);

  return (
    <aside
      aria-label="Primary Sidebar"
      className={`fixed inset-y-0 left-0 z-30 flex flex-col border-r border-[#15803D]/35 bg-[var(--bg-sidebar)] text-white transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
        collapsed ? 'w-[68px]' : 'w-[244px] max-xl:shadow-xl'
      }`}
    >
      {/* Brand header */}
      <div
        className={`flex h-14 shrink-0 items-center border-b border-white/10 px-3 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectNav(activeRole === 'Owner' ? 'overview' : 'pos')}
          className={`flex items-center gap-2.5 overflow-hidden text-left cursor-pointer transition-transform duration-150 active:scale-[0.985] motion-reduce:active:scale-100 focus:outline-none ${
            collapsed ? 'justify-center' : ''
          }`}
          title="Retail POS"
        >
          <BrandLogo
            tone="dark"
            showText={!collapsed}
            title={store.settings.storeName}
            subtitle={`${store.settings.branchName} · ${store.settings.registerId}`}
          />
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/75 transition-[background-color,color,transform] duration-150 hover:bg-white/10 hover:text-white active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Expand trigger when collapsed */}
      {collapsed && (
        <div className="flex justify-center border-b border-white/10 py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="flex h-7 w-9 items-center justify-center rounded-md text-white/75 transition-[background-color,color,transform] duration-150 hover:bg-white/10 hover:text-white active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation groups with animated sliding active bar */}
      <nav ref={navRef} className="relative flex-1 space-y-3.5 overflow-y-auto px-2.5 py-3.5">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 left-[14px] z-10 w-[3px] rounded-full bg-[#16A34A] transition-[transform,height,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
            indicator.visible ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            height: `${indicator.height}px`,
            transform: `translateY(${indicator.top}px)`,
          }}
        />

        {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.map(item =>
            activeRole === 'Cashier' && item.id === 'inventory' ? { ...item, label: 'Stock Lookup' } : item
          ).filter(
            (item) => item.group === group.id && PRIMARY_NAV[activeRole].includes(item.id)
          );
          if (items.length === 0) return null;
          const isOpen = collapsed || openGroups[group.id];

          return (
            <div key={group.id}>
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className="mb-1 flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#DCFCE7]/70 transition-colors duration-150 hover:text-white cursor-pointer"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                      isOpen ? 'rotate-0' : '-rotate-90'
                    }`}
                  />
                </button>
              ) : (
                <div className="mx-auto mb-1.5 h-px w-6 bg-white/15" />
              )}

              <div className="saas-collapse" data-open={isOpen}>
                <div className="saas-collapse-inner">
                  <ul className="space-y-0.5">
                    {items.map((item) => {
                      const Icon = NAV_ICONS[item.id];
                      // Nested pages use the parent marker without filling the row.
                      const isActive = selected === item.id;

                      return (
                        <li key={item.id}>
                          <button
                            ref={(el) => {
                              itemRefs.current[item.id] = el;
                            }}
                            type="button"
                            onMouseEnter={() => preloadModule(item.id)}
                            onFocus={() => preloadModule(item.id)}
                            onClick={() => onSelectNav(item.id)}
                            aria-label={item.label}
                            title={collapsed ? item.label : undefined}
                            aria-current={isActive ? 'page' : undefined}
                            className={`group relative flex w-full items-center gap-2.5 rounded-lg py-2 text-[13px] transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.985] motion-reduce:active:scale-100 motion-reduce:transition-none cursor-pointer ${
                              collapsed ? 'justify-center px-0' : 'pl-3.5 pr-2.5'
                            } ${
                              isActive
                                ? 'bg-white font-semibold text-[#14532D] shadow-2xs'
                                : 'font-normal text-white/90 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-[1.04] motion-reduce:group-hover:scale-100 ${
                                isActive
                                  ? 'text-[#15803D]'
                                  : 'text-white/75 group-hover:text-white'
                              }`}
                            />
                            {!collapsed && (
                              <>
                                <span className="flex-1 truncate text-left">{item.label}</span>
                                {item.badge && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors duration-150 ${
                                      isActive
                                        ? 'bg-[#16A34A] text-white'
                                        : 'bg-white/15 text-[#DCFCE7]'
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom user profile & logout */}
      <div className="shrink-0 border-t border-white/10 p-2.5">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Avatar initials={session?.initials ?? 'RD'} size="sm" />
            <button
              type="button"
              onClick={onLogout}
              title="Log out"
              aria-label="Log out"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white/75 transition-[background-color,color,transform] duration-150 hover:bg-white/15 hover:text-white active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#15803D]/35 px-2.5 py-2 ring-1 ring-white/15">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar initials={session?.initials ?? 'RD'} size="md" />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">
                  {session?.name ?? 'Operator'}
                </div>
                <div className="truncate text-[11px] text-[#DCFCE7]/80">
                  {session?.role}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/75 transition-[background-color,color,transform] duration-150 hover:bg-white/15 hover:text-white active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
