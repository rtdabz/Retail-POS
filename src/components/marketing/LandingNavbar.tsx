import { ArrowRight, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AuthSession } from '../../services/authService';
import { BrandLogo } from '../brand/BrandLogo';
import { Button } from '../ui/Button';

interface LandingNavbarProps {
  session: AuthSession | null;
  onNavigateLogin: () => void;
  onOpenWorkspace: () => void;
  onScrollToSection: (id: string) => void;
}

const NAV_LINKS = [
  { id: 'preview', label: 'Interface' },
  { id: 'capabilities', label: 'Capabilities' },
  { id: 'modules', label: 'Modules' },
  { id: 'workflow', label: 'Workflow' },
] as const;

export function LandingNavbar({
  session,
  onNavigateLogin,
  onOpenWorkspace,
  onScrollToSection,
}: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleNavClick = (id: string) => {
    setMobileMenuOpen(false);
    onScrollToSection(id);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-[2px] [-webkit-app-region:drag] [&_a]:[-webkit-app-region:no-drag] [&_button]:[-webkit-app-region:no-drag]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
        <button
          type="button"
          onClick={() => handleNavClick('top')}
          className="rounded-lg text-left transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/40 cursor-pointer"
        >
          <BrandLogo title="Retail POS" subtitle="Commercial Operations Suite" />
        </button>

        {/* Desktop Primary Links */}
        <nav aria-label="Primary sections" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNavClick(link.id)}
              className="group relative rounded-md px-3 py-1.5 text-[13px] font-medium text-[#64748B] transition-colors duration-150 hover:bg-[#F0FDF4] hover:text-[#14532D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/35 cursor-pointer"
            >
              {link.label}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3 bottom-1 left-3 h-[1.5px] origin-left scale-x-0 rounded-full bg-[#16A34A] transition-transform duration-200 ease-out group-hover:scale-x-100 motion-reduce:transition-none"
              />
            </button>
          ))}
        </nav>

        {/* Desktop Workspace / Auth Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          {session ? (
            <>
              <span className="hidden items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#64748B] lg:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                <span>
                  <strong className="font-medium text-[#1F2937]">{session.name}</strong> ·{' '}
                  {session.role}
                </span>
              </span>
              <Button variant="primary" size="sm" onClick={onOpenWorkspace} className="group">
                Open Workspace
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={onNavigateLogin}>
                Sign In
              </Button>
              <Button variant="primary" size="sm" onClick={onNavigateLogin} className="group">
                Access Terminal
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" />
              </Button>
            </>
          )}
        </div>

        {/* Mobile Actions & Menu Toggle */}
        <div className="flex items-center gap-2 md:hidden">
          <Button
            variant="primary"
            size="sm"
            onClick={session ? onOpenWorkspace : onNavigateLogin}
          >
            {session ? 'Workspace' : 'Sign In'}
          </Button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#1F2937] transition-colors hover:bg-[#F0FDF4] hover:text-[#14532D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/35 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      <div
        id="mobile-nav-drawer"
        aria-hidden={!mobileMenuOpen}
        className="saas-collapse bg-white md:hidden"
        data-open={mobileMenuOpen}
      >
        <div className="saas-collapse-inner">
          <nav
            aria-label="Mobile navigation"
            className="space-y-1 border-t border-[#E2E8F0] px-5 py-3"
          >
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNavClick(link.id)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium text-[#1F2937] transition-colors hover:bg-[#F0FDF4] hover:text-[#14532D] cursor-pointer"
              >
                <span>{link.label}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" />
              </button>
            ))}

            <div className="mt-2 border-t border-[#E2E8F0] pt-3">
              {session ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-[#64748B]">
                    Signed in as <strong className="text-[#1F2937]">{session.name}</strong>
                  </div>
                  <Button variant="primary" size="sm" onClick={onOpenWorkspace}>
                    Open Workspace
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateLogin();
                    }}
                  >
                    Sign In
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateLogin();
                    }}
                  >
                    Access Terminal
                  </Button>
                </div>
              )}
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
