import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  LogOut,
  Package,
  Search,
  Settings,
  User,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NAV_ITEMS } from '../../data/mockData';
import { useAuth } from '../../hooks/useAuth';
import { usePosStore } from '../../hooks/usePosStore';
import { canAccessNav } from '../../services/authService';
import type { NavItemId, NotificationItem } from '../../types/dashboard';
import { AnimatedPopover } from '../ui/AnimatedPopover';
import { Avatar } from '../ui/Avatar';

interface HeaderProps {
  activeNav: NavItemId;
  onSelectNav: (id: NavItemId) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onLogout: () => void;
}

export function Header({
  activeNav,
  onSelectNav,
  notifications,
  onMarkAllRead,
  onLogout,
}: HeaderProps) {
  const store = usePosStore();
  const session = useAuth();
  const activeRole = session?.role ?? 'Manager';
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const currentNav = NAV_ITEMS.find((item) => item.id === activeNav) ?? NAV_ITEMS[0];
  const unreadCount = notifications.filter((n) => n.unread).length;

  const formattedDate = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date());
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K to focus global search
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
        setProfileOpen(false);
        searchInputRef.current?.blur();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { products: [], receipts: [], pages: [] };

    const pages = NAV_ITEMS.filter(
      (n) => canAccessNav(activeRole, n.id) && n.label.toLowerCase().includes(q)
    ).slice(0, 3);
    const products = store.products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q)
      )
      .slice(0, 3);
    const receipts = store.transactions
      .filter(
        (t) =>
          t.receiptNo.toLowerCase().includes(q) || t.customer.toLowerCase().includes(q)
      )
      .slice(0, 3);

    return { pages, products, receipts };
  }, [searchQuery, store.products, store.transactions]);

  const hasResults =
    searchResults.pages.length > 0 ||
    searchResults.products.length > 0 ||
    searchResults.receipts.length > 0;

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-6">
      {/* Left: Breadcrumb & Page Title */}
      <div className="flex min-w-0 items-center gap-3">
        <div key={currentNav.id} className="min-w-0 animate-saas-fade">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
            <span>Workspace</span>
            <span>/</span>
            <span className="text-[#15803D]">{currentNav.label}</span>
          </div>
          <h1 className="truncate text-[15px] font-semibold tracking-[-0.015em] text-[#1F2937]">
            {currentNav.label}
          </h1>
        </div>
      </div>

      {/* Right: Search, Date, Notifications, User Profile */}
      <div className="flex items-center gap-2.5">
        {/* Global Search */}
        <div ref={searchContainerRef} className="relative hidden md:block">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#64748B]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, receipts, customers..."
              aria-label="Global search"
              className="h-8 w-64 rounded-lg border border-[#E2E8F0] bg-[#F0FDF4]/60 pl-8 pr-14 text-xs text-[#1F2937] placeholder:text-[#64748B]/80 transition-[width,border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none focus:w-80 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/15 lg:w-72"
            />
            <kbd className="pointer-events-none absolute right-2 hidden rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-[#64748B] sm:inline-block">
              Ctrl K
            </kbd>
          </div>

          <AnimatedPopover
            open={searchFocused && searchQuery.trim().length > 0}
            className="absolute right-0 mt-1.5 w-80 rounded-xl border border-zinc-200 bg-white p-2 shadow-lg"
          >
            {!hasResults ? (
              <div className="px-3 py-4 text-center text-xs text-zinc-500">
                No matches for &ldquo;{searchQuery}&rdquo;
              </div>
            ) : (
              <div className="space-y-2">
                {searchResults.pages.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Navigation
                    </div>
                    {searchResults.pages.map((page) => (
                      <button
                        key={page.id}
                        type="button"
                        onClick={() => {
                          onSelectNav(page.id);
                          setSearchFocused(false);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-100 cursor-pointer"
                      >
                        <span className="font-medium text-zinc-900">{page.label}</span>
                        <span className="text-[11px] text-zinc-400">Go to module</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.products.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Products
                    </div>
                    {searchResults.products.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          onSelectNav('products');
                          setSearchFocused(false);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-zinc-100 cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Package className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span className="truncate font-medium text-zinc-900">{prod.name}</span>
                        </div>
                        <span className="ml-2 shrink-0 text-[11px] tabular-nums text-zinc-500">
                          {prod.stockKg.toLocaleString('en-US', { maximumFractionDigits: 2 })} kg left
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.receipts.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Recent Receipts
                    </div>
                    {searchResults.receipts.map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => {
                          onSelectNav('sales-history');
                          setSearchFocused(false);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-zinc-100 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-zinc-900">{tx.receiptNo}</span>
                          <span className="ml-1.5 text-zinc-500">· {tx.customer}</span>
                        </div>
                        <span className="ml-2 shrink-0 font-medium tabular-nums text-zinc-900">
                          ${tx.amount.toFixed(2)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </AnimatedPopover>
        </div>

        {/* Current Date Pill */}
        <div className="hidden items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-1.5 text-xs font-medium text-zinc-600 lg:flex">
          <Calendar className="h-3.5 w-3.5 text-zinc-400" />
          <span className="tabular-nums">{formattedDate}</span>
        </div>

        <div className="hidden h-5 w-px bg-zinc-200 sm:block" />

        {/* Notification Bell */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200/80 bg-white text-zinc-600 transition-[background-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-900 active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span
                className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-emerald-600 ring-2 ring-white"
                aria-label={`${unreadCount} unread notifications`}
              />
            )}
          </button>

          <AnimatedPopover
            open={notifOpen}
            className="absolute right-0 mt-2 w-80 rounded-xl border border-zinc-200 bg-white shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-zinc-900">Notifications</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    {unreadCount} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 transition-colors hover:text-emerald-800 cursor-pointer"
                >
                  <Check className="h-3 w-3" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-72 divide-y divide-zinc-100 overflow-y-auto">
              {notifications.map((item) => (
                <div
                  key={item.id}
                  className={`flex gap-2.5 px-3.5 py-2.5 transition-colors duration-150 ${
                    item.unread ? 'bg-emerald-50/35' : 'bg-white'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                      item.type === 'alert'
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-emerald-50 text-emerald-600'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-zinc-900">{item.title}</p>
                      {item.unread && (
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-4 text-zinc-500">
                      {item.description}
                    </p>
                    <p className="mt-1 text-[10px] text-zinc-400">{item.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </AnimatedPopover>
        </div>

        {/* User Avatar & Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-expanded={profileOpen}
            className="flex items-center gap-2 rounded-lg border border-zinc-200/80 bg-white py-1 pl-1.5 pr-2 transition-[background-color,transform] duration-150 hover:bg-zinc-50 active:scale-[0.985] motion-reduce:active:scale-100 cursor-pointer"
          >
            <Avatar initials={session?.initials ?? 'ES'} size="sm" />
            <div className="hidden text-left sm:block">
              <div className="text-xs font-medium leading-none text-zinc-900">
                {session?.name ?? 'Elena Santos'}
              </div>
              <div className="mt-0.5 text-[10px] leading-none text-zinc-500">
                {session?.role ?? 'Manager'}
              </div>
            </div>
            <ChevronDown
              className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-150 motion-reduce:transition-none ${
                profileOpen ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </button>

          <AnimatedPopover
            open={profileOpen}
            className="absolute right-0 mt-2 w-56 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg"
          >
            <div className="border-b border-zinc-100 px-2.5 py-2">
              <div className="text-xs font-semibold text-zinc-900">
                {session?.name ?? 'Elena Santos'}
              </div>
              <div className="text-[11px] text-zinc-500">
                {session?.email ?? 'elena@riceandfeeds.pos'}
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Shift Active · {session?.assignedRegister ?? 'Register 01'}
              </div>
            </div>

            <div className="py-1">
              {canAccessNav(activeRole, 'users') && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectNav('users');
                    setProfileOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-100 cursor-pointer"
                >
                  <User className="h-3.5 w-3.5 text-zinc-400" />
                  User Management
                </button>
              )}
              {canAccessNav(activeRole, 'settings') && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectNav('settings');
                    setProfileOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-100 cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5 text-zinc-400" />
                  Store Settings
                </button>
              )}
            </div>

            <div className="border-t border-zinc-100 pt-1">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </AnimatedPopover>
        </div>
      </div>
    </header>
  );
}
