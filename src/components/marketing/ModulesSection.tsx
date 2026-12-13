import {
  ArrowRight,
  Boxes,
  Check,
  MonitorCheck,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Reveal } from './Reveal';

interface ModulesSectionProps {
  hasSession: boolean;
  onPrimaryAction: () => void;
}

const MODULE_GROUPS = [
  {
    index: '01',
    name: 'Operations',
    audience: 'Front Counter',
    icon: MonitorCheck,
    description:
      'High-speed register execution for loose kilograms, full sacks, and live daily shift visibility.',
    items: [
      'Overview Dashboard',
      'Point of Sale (Grid & Table)',
      'Mixed Retail/Wholesale Cart',
    ],
  },
  {
    index: '02',
    name: 'Catalog & Stock',
    audience: 'Warehouse & Dock',
    icon: Boxes,
    description:
      'Dual-tier SKU definitions, bay balances in kilograms, and mill purchase order receiving.',
    items: [
      'Products & Dual Pricing',
      'Warehouse Inventory (kg)',
      'Purchase Orders & Suppliers',
    ],
  },
  {
    index: '03',
    name: 'Sales & Insights',
    audience: 'Accounts & Finance',
    icon: TrendingUp,
    description:
      'Farm credit tracking, immutable receipt auditing, category share reporting, and CSV exports.',
    items: [
      'Customer & Farm Credit',
      'Receipt History & Refunds',
      'Revenue & CSV Reporting',
    ],
  },
  {
    index: '04',
    name: 'Administration',
    audience: 'Management & Controls',
    icon: ShieldCheck,
    description:
      'Role permissions across store terminals, receipt paper formatting, tax, and alert thresholds.',
    items: [
      'Staff Accounts & Roles',
      'Register Configuration',
      'Tax & Reorder Thresholds',
    ],
  },
] as const;

export function ModulesSection({ hasSession, onPrimaryAction }: ModulesSectionProps) {
  return (
    <section
      id="modules"
      className="scroll-mt-16 border-b border-[#E2E8F0] bg-white py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#15803D]">
                Integrated Platform
              </p>
              <h2 className="mt-2 font-[var(--font-display)] text-2xl font-semibold tracking-[-0.02em] text-[#1F2937] sm:text-[28px]">
                Complete operational modules
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#475569]">
                Every department operates on one synchronized workspace—connecting counter sales,
                bay stock, farm receivables, and terminal controls.
              </p>
            </div>
            <Button variant="outline" size="md" onClick={onPrimaryAction} className="group">
              {hasSession ? 'Go to Dashboard' : 'Terminal Sign In'}
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" />
            </Button>
          </div>
        </Reveal>

        {/* Connected 2x2 Platform Matrix */}
        <Reveal delayMs={60}>
          <div className="mt-9 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#E2E8F0] shadow-[0_1px_3px_rgba(20,83,45,0.04)] md:grid-cols-2">
            {MODULE_GROUPS.map((group, idx) => {
              const Icon = group.icon;
              return (
                <div
                  key={group.name}
                  className="flex flex-col justify-between bg-white p-6 transition-colors duration-150 hover:bg-[#FAFDFB] sm:p-7"
                >
                  <Reveal delayMs={idx * 55} yOffset={6} className="flex h-full flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#16A34A]/20 bg-[#F0FDF4] text-[#15803D]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div>
                            <span className="text-[10.5px] font-semibold tracking-[0.06em] text-[#64748B] tabular-nums">
                              MODULE {group.index}
                            </span>
                            <h3 className="text-[15px] font-semibold text-[#1F2937]">
                              {group.name}
                            </h3>
                          </div>
                        </div>

                        <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                          {group.audience}
                        </span>
                      </div>

                      <p className="mt-3 text-[13px] leading-5.5 text-[#475569]">
                        {group.description}
                      </p>
                    </div>

                    <ul className="mt-5 divide-y divide-[#E2E8F0]/70 border-t border-[#E2E8F0]">
                      {group.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs font-medium text-[#1F2937] first:pt-3 last:pb-0"
                        >
                          <span className="flex items-center gap-2">
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                              <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                            </span>
                            <span>{item}</span>
                          </span>
                          <span className="text-[11px] font-normal text-[#94A3B8]">Included</span>
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
