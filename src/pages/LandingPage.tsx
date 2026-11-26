import { ArrowRight } from 'lucide-react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { ProductScreenPreview } from '../components/marketing/ProductScreenPreview';
import { Button } from '../components/ui/Button';
import type { AuthSession } from '../services/authService';

interface LandingPageProps {
  session: AuthSession | null;
  onNavigateLogin: () => void;
  onOpenWorkspace: () => void;
}

const CAPABILITY_ROWS = [
  {
    name: 'Point of Sale Checkout',
    scope: 'Retail kg & Wholesale sack',
    summary:
      'Switch catalog views between retail kilogram pricing and wholesale sack/bag pricing, accept mixed lines on a single receipt, and scan barcodes directly from desktop registers.',
  },
  {
    name: 'Base-Kilogram Inventory',
    scope: 'Single source of physical truth',
    summary:
      'Track warehouse stock in kilograms across every SKU. Wholesale sack sales, receiving docks, and cycle count adjustments convert automatically using each product’s sack capacity.',
  },
  {
    name: 'Purchasing & Mill Receiving',
    scope: 'Pending, partial & received POs',
    summary:
      'Issue supplier purchase orders by wholesale unit count, inspect incoming mill deliveries, and credit converted kilograms directly to bay inventory.',
  },
  {
    name: 'Sales History & Credit Ledger',
    scope: 'Immutable receipt snapshots',
    summary:
      'Retain original unit prices, selling units, and kilogram conversions on every receipt even after price updates. Process refunds cleanly with automatic stock restoration.',
  },
  {
    name: 'Reporting & Role Access',
    scope: 'Category revenue & exports',
    summary:
      'Monitor Rice versus Feeds revenue shares, payment method breakdowns, CSV exports, and staff terminal permissions for Managers, Cashiers, and Warehouse operators.',
  },
];

const MODULE_GROUPS = [
  {
    group: '01 · Operations',
    items: ['Overview Dashboard', 'Point of Sale (Grid & Table)', 'Mixed Retail/Wholesale Cart'],
  },
  {
    group: '02 · Catalog & Stock',
    items: ['Products & Dual Pricing', 'Warehouse Inventory (kg)', 'Purchase Orders & Suppliers'],
  },
  {
    group: '03 · Sales & Insights',
    items: ['Customer & Farm Credit', 'Receipt History & Refunds', 'Revenue & CSV Reporting'],
  },
  {
    group: '04 · Administration',
    items: ['Staff Accounts & Roles', 'Register Configuration', 'Tax & Reorder Thresholds'],
  },
];

export default function LandingPage({
  session,
  onNavigateLogin,
  onOpenWorkspace,
}: LandingPageProps) {
  const handlePrimaryAction = session ? onOpenWorkspace : onNavigateLogin;

  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
          <button
            type="button"
            onClick={() => scrollToSection('top')}
            className="focus:outline-none cursor-pointer"
          >
            <BrandLogo title="Rice & Feeds POS" subtitle="Commercial Operations Suite" />
          </button>

          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-7 text-xs font-medium text-[#64748B] md:flex"
          >
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="transition-colors hover:text-[#14532D] cursor-pointer"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('modules')}
              className="transition-colors hover:text-[#14532D] cursor-pointer"
            >
              Modules
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('workflow')}
              className="transition-colors hover:text-[#14532D] cursor-pointer"
            >
              Workflow
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            {session ? (
              <>
                <span className="hidden text-xs text-zinc-500 sm:inline">
                  Signed in as <strong className="font-medium text-zinc-900">{session.name}</strong>
                </span>
                <Button variant="primary" size="sm" onClick={onOpenWorkspace}>
                  Open Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={onNavigateLogin}>
                  Sign In
                </Button>
                <Button variant="primary" size="sm" onClick={onNavigateLogin}>
                  Access Terminal
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="border-b border-zinc-200/80 bg-white pt-12 pb-14 lg:pt-16 lg:pb-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl animate-saas-fade">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-emerald-700">
                Agricultural Retail &amp; Wholesale Software
              </p>
              <h1 className="mt-2.5 font-[var(--font-display)] text-3xl font-semibold tracking-[-0.025em] text-zinc-900 sm:text-4xl sm:leading-[1.14]">
                Counter sales, kilogram stock control, and bulk sack purchasing in one system.
              </h1>
              <p className="mt-4 text-sm leading-6 text-zinc-600 sm:text-[15px]">
                Built for rice dealers, poultry feed distributors, and warehouse counters managing
                loose retail kilograms alongside full wholesale sack orders on unified stock
                balances.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button variant="primary" size="md" onClick={handlePrimaryAction}>
                  {session ? 'Open POS Workspace' : 'Sign In to Workspace'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => scrollToSection('capabilities')}
                >
                  System Capabilities
                </Button>
              </div>
            </div>

            {/* Real Application Screen Showcase */}
            <div className="mt-10">
              <ProductScreenPreview />
            </div>
          </div>
        </section>

        {/* Purposeful Core Capabilities */}
        <section
          id="capabilities"
          className="border-b border-[#E2E8F0] bg-[#F0FDF4] py-14"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#14532D]">
                Operational precision from dock to counter
              </h2>
              <p className="mt-2.5 text-xs leading-5 text-[#64748B]">
                Every workflow shares the same base kilogram ledger so retail loose weights,
                wholesale sacks, supplier receipts, and returns stay reconciled without manual
                re-entry.
              </p>
            </div>

            <div className="lg:col-span-8">
              <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white">
                {CAPABILITY_ROWS.map((item) => (
                  <div
                    key={item.name}
                    className="grid grid-cols-1 gap-2 p-4 transition-colors hover:bg-[#F0FDF4]/60 sm:grid-cols-12 sm:gap-4 sm:px-5 sm:py-4"
                  >
                    <div className="sm:col-span-4">
                      <div className="text-[13.5px] font-semibold text-[#1F2937]">{item.name}</div>
                      <div className="mt-0.5 text-[11px] font-medium text-[#15803D]">
                        {item.scope}
                      </div>
                    </div>
                    <p className="text-xs leading-5 text-[#64748B] sm:col-span-8">{item.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Modules & Daily Workflow */}
        <section id="modules" className="border-b border-[#E2E8F0] bg-white py-14">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#1F2937]">
                  Complete operational modules
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Organized by front-counter speed, warehouse accuracy, and management visibility.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={handlePrimaryAction}>
                {session ? 'Go to Dashboard' : 'Terminal Sign In'}
              </Button>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {MODULE_GROUPS.map((group) => (
                <div
                  key={group.group}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F0FDF4]/60 p-4"
                >
                  <div className="text-xs font-semibold text-[#14532D]">{group.group}</div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-[#64748B]">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#16A34A]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div
              id="workflow"
              className="mt-10 grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white md:grid-cols-3 md:divide-x md:divide-y-0"
            >
              {[
                {
                  step: 'Step 01 · Role Authentication',
                  detail:
                    'Cashiers, Warehouse leads, and Store Managers sign in with role-scoped terminal permissions.',
                },
                {
                  step: 'Step 02 · Mixed Counter Billing',
                  detail:
                    'Combine retail kilograms and configured wholesale sacks in one checkout with live stock caps.',
                },
                {
                  step: 'Step 03 · Stock & Shift Ledger',
                  detail:
                    'Track PO deliveries, cycle adjustments, refunds, and daily revenue splits without discrepancies.',
                },
              ].map((step) => (
                <div key={step.step} className="p-4 sm:p-5">
                  <div className="text-xs font-semibold text-[#15803D]">{step.step}</div>
                  <p className="mt-1.5 text-xs leading-5 text-[#64748B]">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Compact Workspace Access CTA */}
        <section className="border-b border-[#E2E8F0] bg-[#14532D] py-10 text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
            <div>
              <h2 className="text-base font-semibold text-white">
                Ready to start a shift or review warehouse balances?
              </h2>
              <p className="mt-0.5 text-xs text-[#DCFCE7]/85">
                Sign in using an active store operator account to enter the workspace.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="primary" size="md" onClick={handlePrimaryAction}>
                {session ? 'Return to Workspace' : 'Sign In to Workspace'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Compact Footer */}
      <footer className="bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-zinc-500">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" title="Rice & Feeds POS" />
            <span className="hidden text-zinc-300 sm:inline">|</span>
            <span className="hidden sm:inline">Main Branch · Desktop &amp; Web Terminal</span>
          </div>

          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('modules')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Modules
            </button>
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              {session ? 'Workspace' : 'Sign In'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
