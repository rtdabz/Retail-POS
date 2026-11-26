import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/ui/FormField';
import { usePosStore } from '../hooks/usePosStore';
import { authService, type AuthSession } from '../services/authService';

interface LoginPageProps {
  onSuccess: (session: AuthSession) => void;
  onBackToLanding: () => void;
}

export default function LoginPage({ onSuccess, onBackToLanding }: LoginPageProps) {
  const store = usePosStore();

  const [email, setEmail] = useState('elena@riceandfeeds.pos');
  const [password, setPassword] = useState('pos1234');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const activeStaff = store.users.filter((u) => u.status === 'Active');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const nextFieldErrors: { email?: string; password?: string } = {};
    const cleanEmail = email.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextFieldErrors.email = 'Enter a valid staff email address.';
    }
    if (!password || password.length < 4) {
      nextFieldErrors.password = 'Enter a password with at least 4 characters.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setAuthError(null);
      return;
    }

    setFieldErrors({});
    setAuthError(null);
    setSubmitting(true);

    // Brief async transition so submission lock and loading state remain visible
    await new Promise((resolve) => window.setTimeout(resolve, 180));

    try {
      const session = authService.signIn({
        email: cleanEmail,
        password,
        remember: rememberSession,
      });
      onSuccess(session);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in with these credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white text-[#1F2937] lg:grid-cols-12">
      {/* Left Context Panel (Desktop - Deep Forest / Soft Green anchor) */}
      <aside className="hidden flex-col justify-between border-r border-[#E2E8F0] bg-[#14532D] p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <div className="flex items-center justify-between gap-4">
          <BrandLogo
            tone="dark"
            title={store.settings.storeName}
            subtitle={`${store.settings.branchName} · ${store.settings.registerId}`}
          />
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DCFCE7] transition-colors hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </button>
        </div>

        <div className="max-w-md space-y-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#DCFCE7]">
              Authorized Store Access
            </p>
            <h1 className="mt-2 font-[var(--font-display)] text-2xl font-semibold tracking-[-0.02em] text-white">
              Counter &amp; Warehouse Terminal
            </h1>
            <p className="mt-2 text-xs leading-5 text-[#DCFCE7]/85">
              Sign in with your store role to open live POS billing, base-kilogram stock
              adjustments, supplier receiving, and customer account ledgers.
            </p>
          </div>

          <div className="divide-y divide-white/10 rounded-lg border border-white/15 bg-[#15803D]/40 text-xs">
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[#DCFCE7]/80">Branch Terminal</span>
              <span className="font-medium text-white">
                {store.settings.branchName} · {store.settings.registerId}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[#DCFCE7]/80">Inventory Base Unit</span>
              <span className="font-medium text-white">Kilogram (kg)</span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[#DCFCE7]/80">Selling Modes</span>
              <span className="font-medium text-white">Retail (kg) &amp; Wholesale (sack)</span>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-[#DCFCE7]/75">
          All checkout receipts, refunds, and stock changes are recorded under the signed-in
          operator.
        </div>
      </aside>

      {/* Right Prominent Sign-In Form */}
      <main className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:col-span-7">
        {/* Mobile Header */}
        <div className="flex items-center justify-between lg:hidden">
          <BrandLogo size="sm" title={store.settings.storeName} />
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </button>
        </div>

        <div className="mx-auto my-auto w-full max-w-[380px] py-8 animate-saas-fade">
          <div>
            <h2 className="font-[var(--font-display)] text-xl font-semibold tracking-[-0.02em] text-zinc-900">
              Sign in to workspace
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Enter your operator credentials to start your shift.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <FormField
              label="Staff Email"
              htmlFor="login-email"
              required
              error={fieldErrors.email}
            >
              <Input
                id="login-email"
                type="email"
                autoComplete="username"
                placeholder="elena@riceandfeeds.pos"
                value={email}
                hasError={Boolean(fieldErrors.email)}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  setAuthError(null);
                }}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="login-password"
              required
              error={fieldErrors.password}
            >
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  hasError={Boolean(fieldErrors.password)}
                  className="pr-9"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    setAuthError(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-2.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </FormField>

            <div className="flex items-center justify-between pt-0.5 text-xs">
              <label
                htmlFor="login-remember"
                className="inline-flex items-center gap-2 text-zinc-600 cursor-pointer"
              >
                <input
                  id="login-remember"
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500/20"
                />
                Keep session active on this terminal
              </label>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-lg border border-[#DC2626]/30 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]"
              >
                {authError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submitting}
              className="h-10 w-full"
            >
              Sign In
            </Button>
          </form>

          {/* Quiet Role Account Switcher */}
          <div className="mt-7 border-t border-[#E2E8F0] pt-5">
            <div className="text-[11px] font-medium text-[#64748B]">
              Select a registered terminal operator
            </div>
            <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#F0FDF4]/50">
              {activeStaff.map((staff) => {
                const isSelected = email.trim().toLowerCase() === staff.email.toLowerCase();
                return (
                  <button
                    key={staff.id}
                    type="button"
                    onClick={() => {
                      setEmail(staff.email);
                      setPassword('pos1234');
                      setFieldErrors({});
                      setAuthError(null);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#DCFCE7] text-[#14532D]'
                        : 'text-[#1F2937] hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="font-medium text-[#1F2937]">{staff.name}</div>
                      <div className="text-[11px] text-[#64748B]">{staff.email}</div>
                    </div>
                    <span className="text-[11px] font-medium text-[#15803D]">{staff.role}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="text-center text-[11px] text-zinc-400 lg:text-left">
          Rice &amp; Feeds POS · Authorized Store Terminal
        </div>
      </main>
    </div>
  );
}
