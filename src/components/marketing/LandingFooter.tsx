import { ArrowRight } from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { Reveal } from './Reveal';

interface LandingFooterProps {
  hasSession: boolean;
  onPrimaryAction: () => void;
  onScrollToSection: (id: string) => void;
}

export function LandingFooter({
  hasSession,
  onPrimaryAction,
  onScrollToSection,
}: LandingFooterProps) {
  return (
    <>
      {/* Final Deep Forest CTA Band */}
      <section className="border-b border-[#15803D]/30 bg-[#14532D] py-14 text-white">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal>
            <div className="flex flex-col justify-between gap-6 rounded-xl border border-white/15 bg-white/[0.04] p-6 sm:p-8 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#DCFCE7]">
                  Store Terminal Ready
                </p>
                <h2 className="mt-1.5 font-[var(--font-display)] text-xl font-semibold tracking-[-0.02em] text-white sm:text-2xl">
                  Ready to start a shift or review warehouse balances?
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#DCFCE7]/85">
                  Sign in with an active Owner or Cashier account to open
                  the live workspace.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="group inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-[13px] font-semibold text-[#14532D] shadow-xs transition-[background-color,transform] duration-150 hover:bg-[#DCFCE7] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
                >
                  {hasSession ? 'Return to Workspace' : 'Sign In to Workspace'}
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" />
                </button>
                <button
                  type="button"
                  onClick={() => onScrollToSection('preview')}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-white/25 bg-transparent px-4 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 cursor-pointer"
                >
                  Inspect Product Preview
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Structured Commercial Footer */}
      <footer className="bg-white py-10">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="flex flex-col justify-between gap-8 border-b border-[#E2E8F0] pb-8 md:flex-row md:items-start">
            <div className="max-w-sm">
              <BrandLogo
                size="sm"
                title="Retail POS"
                subtitle="Main Branch · Desktop & Web Terminal"
              />
              <p className="mt-3 text-xs leading-5 text-[#64748B]">
                Commercial point-of-sale, dual-unit kilogram inventory, and supplier receiving
                software built for agricultural retail and wholesale operations.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 text-xs sm:gap-12">
              <div>
                <div className="font-semibold text-[#1F2937]">Product</div>
                <ul className="mt-2.5 space-y-2 text-[#64748B]">
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('preview')}
                      className="transition-colors hover:text-[#14532D] cursor-pointer"
                    >
                      Interface Showcase
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('capabilities')}
                      className="transition-colors hover:text-[#14532D] cursor-pointer"
                    >
                      Capabilities
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('modules')}
                      className="transition-colors hover:text-[#14532D] cursor-pointer"
                    >
                      Operational Modules
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('workflow')}
                      className="transition-colors hover:text-[#14532D] cursor-pointer"
                    >
                      Daily Workflow
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <div className="font-semibold text-[#1F2937]">Terminal</div>
                <ul className="mt-2.5 space-y-2 text-[#64748B]">
                  <li>
                    <button
                      type="button"
                      onClick={onPrimaryAction}
                      className="font-medium text-[#15803D] transition-colors hover:text-[#14532D] cursor-pointer"
                    >
                      {hasSession ? 'Open Workspace' : 'Sign In'}
                    </button>
                  </li>
                  <li>Register 01 · Active</li>
                  <li>Base Unit: Kilogram (kg)</li>
                  <li>80mm / 58mm Receipts</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-[#64748B]">
            <span>Retail POS · Retail &amp; Wholesale Operations</span>
            <span>Main Branch · Unified Retail (kg) &amp; Wholesale (sack) Ledger</span>
          </div>
        </div>
      </footer>
    </>
  );
}
