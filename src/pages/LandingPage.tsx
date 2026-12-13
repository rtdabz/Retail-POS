import { ArrowRight, Check } from 'lucide-react';
import { useCallback } from 'react';
import { CapabilitiesSection } from '../components/marketing/CapabilitiesSection';
import { LandingFooter } from '../components/marketing/LandingFooter';
import { LandingNavbar } from '../components/marketing/LandingNavbar';
import { ModulesSection } from '../components/marketing/ModulesSection';
import { ProductScreenPreview } from '../components/marketing/ProductScreenPreview';
import { WorkflowSection } from '../components/marketing/WorkflowSection';
import { Button } from '../components/ui/Button';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { AuthSession } from '../services/authService';

interface LandingPageProps {
  session: AuthSession | null;
  onNavigateLogin: () => void;
  onOpenWorkspace: () => void;
}

const HERO_BASELINES = [
  'Dual-tier pricing (kg & sack)',
  'Unified base-kilogram ledger',
  'Mill PO & bay receiving',
  'Role-scoped terminal access',
] as const;

export default function LandingPage({
  session,
  onNavigateLogin,
  onOpenWorkspace,
}: LandingPageProps) {
  const reducedMotion = useReducedMotion();
  const handlePrimaryAction = session ? onOpenWorkspace : onNavigateLogin;

  const scrollToSection = useCallback(
    (id: string) => {
      if (id === 'top') {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
        return;
      }
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    },
    [reducedMotion]
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-[#1F2937]">
      <LandingNavbar
        session={session}
        onNavigateLogin={onNavigateLogin}
        onOpenWorkspace={onOpenWorkspace}
        onScrollToSection={scrollToSection}
      />

      <main id="top">
        {/* Hero & Integrated Product Showcase */}
        <section className="border-b border-[#E2E8F0] bg-gradient-to-b from-white via-[#F9FCFA] to-[#F0FDF4]/80 pt-10 pb-14 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="max-w-3xl animate-saas-hero">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#16A34A]/20 bg-[#F0FDF4] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-[#15803D]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
                Retail &amp; Wholesale Software
              </div>

              <h1 className="mt-4 font-[var(--font-display)] text-3xl font-semibold tracking-[-0.028em] text-[#1F2937] sm:text-4xl sm:leading-[1.14] lg:text-[42px] lg:leading-[1.12]">
                Counter sales, kilogram inventory, and wholesale purchasing in one system.
              </h1>

              <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#475569] sm:text-base">
                Built for rice dealers, grocery stores, and warehouse counters managing
                loose retail kilograms alongside full wholesale sack orders on unified stock
                balances.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="md"
                  onClick={handlePrimaryAction}
                  className="group h-10 px-4 text-[13.5px]"
                >
                  {session ? 'Open POS Workspace' : 'Sign In to Workspace'}
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" />
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => scrollToSection('capabilities')}
                  className="h-10 px-4 text-[13.5px]"
                >
                  Explore Capabilities
                </Button>
              </div>

              <ul
                aria-label="Core platform specifications"
                className="mt-7 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-[#E2E8F0] pt-5 text-xs text-[#475569] sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center"
              >
                {HERO_BASELINES.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                      <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                    </span>
                    <span className="font-medium text-[#1F2937]">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Interactive Product Interface Showcase */}
            <div id="preview" className="mt-9 scroll-mt-20 animate-saas-preview sm:mt-11">
              <ProductScreenPreview />
            </div>
          </div>
        </section>

        <CapabilitiesSection />

        <ModulesSection
          hasSession={Boolean(session)}
          onPrimaryAction={handlePrimaryAction}
        />

        <WorkflowSection />
      </main>

      <LandingFooter
        hasSession={Boolean(session)}
        onPrimaryAction={handlePrimaryAction}
        onScrollToSection={scrollToSection}
      />
    </div>
  );
}
