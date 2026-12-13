import { ChevronRight } from 'lucide-react';
import { Reveal } from './Reveal';

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Role Authentication',
    phase: 'Shift Start',
    detail:
      'Owners and cashiers sign in with role-scoped terminal permissions.',
    output: 'Scoped register & audit attribution',
  },
  {
    number: '02',
    title: 'Mixed Counter Billing',
    phase: 'Checkout',
    detail:
      'Combine retail kilograms and configured wholesale sacks in one checkout with live stock caps.',
    output: 'Mixed receipt & automatic kg deduction',
  },
  {
    number: '03',
    title: 'Stock & Shift Ledger',
    phase: 'Reconciliation',
    detail:
      'Track PO deliveries, cycle adjustments, refunds, and daily revenue splits without discrepancies.',
    output: 'Reconciled bays & category reporting',
  },
] as const;

export function WorkflowSection() {
  return (
    <section
      id="workflow"
      className="scroll-mt-16 border-b border-[#E2E8F0] bg-[#F0FDF4]/65 py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#15803D]">
              Daily Workflow
            </p>
            <h2 className="mt-2 font-[var(--font-display)] text-2xl font-semibold tracking-[-0.02em] text-[#1F2937] sm:text-[28px]">
              A connected process from shift open to close
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#475569]">
              Every register sale, supplier delivery, and inventory adjustment follows one linear
              operational chain.
            </p>
          </div>
        </Reveal>

        {/* Connected Operational Process */}
        <div className="relative mt-10">
          {/* Desktop Continuous Connector Rail */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[22px] right-[16%] left-[16%] hidden h-px bg-[#CBD5E1] md:block"
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-6">
            {WORKFLOW_STEPS.map((step, idx) => (
              <Reveal key={step.number} delayMs={idx * 80} className="relative flex flex-col">
                {/* Progression Step Node Row */}
                <div className="mb-4 flex items-center gap-3 md:justify-between">
                  <div className="relative z-10 inline-flex items-center gap-2.5 rounded-full border border-[#16A34A]/30 bg-white py-1 pr-3 pl-1 shadow-2xs">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#14532D] text-[11px] font-semibold text-white tabular-nums">
                      {step.number}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#15803D]">
                      {step.phase}
                    </span>
                  </div>

                  {idx < WORKFLOW_STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="relative z-10 hidden h-6 w-6 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#15803D] md:inline-flex"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                {/* Connected Step Body */}
                <div className="flex flex-1 flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(20,83,45,0.04)] transition-[border-color,box-shadow] duration-150 hover:border-[#16A34A]/40">
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#1F2937]">{step.title}</h3>
                    <p className="mt-2 text-[13px] leading-5.5 text-[#475569]">{step.detail}</p>
                  </div>

                  <div className="mt-5 border-t border-[#E2E8F0]/80 pt-3">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#64748B]">
                      Shift Output
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-[#14532D]">{step.output}</div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
