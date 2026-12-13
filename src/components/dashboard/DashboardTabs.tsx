import { useAuth } from '../../hooks/useAuth';
import { canAccessNav } from '../../services/authService';
import { Activity, AlertTriangle, BarChart3, LayoutGrid } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import type { DashboardTabId } from '../../types/dashboard';

interface DashboardTabsProps {
  activeTab: DashboardTabId;
  onSelectTab: (tab: DashboardTabId) => void;
  onPreloadTab?: (tab: DashboardTabId) => void;
  attentionCount: number;
}

const TABS: {
  id: DashboardTabId;
  label: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'attentions', label: 'Stock alerts', icon: AlertTriangle },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'activity', label: 'Activity', icon: Activity },
];

export function DashboardTabs({
  activeTab,
  onSelectTab,
  onPreloadTab,
  attentionCount,
}: DashboardTabsProps) {
  const role = useAuth()?.role ?? 'Cashier';
  const buttonRefs = useRef<Partial<Record<DashboardTabId, HTMLButtonElement | null>>>({});
  const [underline, setUnderline] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const activeEl = buttonRefs.current[activeTab];
    if (!activeEl) return;

    setUnderline({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    });
  }, [activeTab, attentionCount]);

  return (
    <div className="border-b border-[#E2E8F0]">
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="relative -mb-px flex items-center gap-1 overflow-x-auto"
      >
        {underline.ready && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-[#16A34A] transition-[transform,width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
            style={{
              width: `${underline.width}px`,
              transform: `translateX(${underline.left}px)`,
            }}
          />
        )}

        {TABS.filter(tab => (tab.id !== 'reports' || canAccessNav(role, 'reports')) &&
          (tab.id !== 'activity' || canAccessNav(role, 'sales-history'))).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                buttonRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onMouseEnter={() => onPreloadTab?.(tab.id)}
              onFocus={() => onPreloadTab?.(tab.id)}
              onClick={() => onSelectTab(tab.id)}
              className={`group inline-flex shrink-0 items-center gap-2 rounded-t-lg px-3 py-2.5 text-[13px] transition-colors duration-150 active:scale-[0.985] motion-reduce:active:scale-100 cursor-pointer ${
                isActive
                  ? 'font-semibold text-[#14532D]'
                  : 'font-medium text-[#64748B] hover:bg-[#DCFCE7]/40 hover:text-[#1F2937]'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 transition-colors duration-150 ${
                  isActive
                    ? 'text-[#16A34A]'
                    : 'text-[#64748B] group-hover:text-[#15803D]'
                }`}
              />
              <span>{tab.label}</span>
              {tab.id === 'attentions' && attentionCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums transition-colors ${
                    isActive
                      ? 'bg-amber-100 text-[#D97706]'
                      : 'bg-amber-50 text-[#D97706] ring-1 ring-inset ring-[#D97706]/25'
                  }`}
                >
                  {attentionCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
