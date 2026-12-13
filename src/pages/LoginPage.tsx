import { ArrowLeft, ArrowRight, Check, Database, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, Mail, Store, UserRound } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { HarvestLandscape } from '../components/brand/HarvestLandscape';
import { authService, type AuthSession } from '../services/authService';

interface LoginPageProps {
  setupToken?: string;
  onSuccess: (session: AuthSession) => void;
  onBackToLanding?: () => void;
}

type Field = 'name' | 'email' | 'password' | 'pin' | 'records';
type Errors = Partial<Record<Field, string>>;

function localRecords() {
  try {
    return localStorage.getItem('rfpos_store_v2') !== null;
  } catch {
    return null;
  }
}

const recordOptions = [
  { migrate: true, icon: Database, title: 'Import existing records',
    detail: 'Move sales, stock and customers into this store, including demo records. Recreate staff logins separately.' },
  { migrate: false, icon: Store, title: 'Start with an empty store',
    detail: 'Keep the old records in this browser. They won’t appear in the new store.' },
];

export default function LoginPage({ onSuccess, onBackToLanding, setupToken }: LoginPageProps) {
  const setup = Boolean(setupToken) && authService.needsSetup();
  const [hasLegacy] = useState(() => setup && localRecords());
  const [secondStep, setSecondStep] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [importLocal, setImportLocal] = useState<boolean>();
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const security = setup && secondStep;
  const firstStep = setup && !secondStep;

  function changeStep(next: boolean) {
    setShowPassword(false);
    setErrors({});
    setAuthError('');
    setSecondStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function clearError(field: Field) {
    setErrors(prev => ({ ...prev, [field]: undefined }));
    setAuthError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const invalid: Errors = {};
    if (!security) {
      if (setup && !name.trim()) invalid.name = 'Enter your name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) invalid.email = 'Enter a valid email address.';
      if (!password) invalid.password = 'Enter your password.';
      else if (setup && password.trim().length < 12) invalid.password = 'Use at least 12 characters.';
    } else {
      if (!/^\d{6}$/.test(pin)) invalid.pin = 'Enter all six digits.';
      if (hasLegacy && importLocal === undefined) invalid.records = 'Choose how to handle your existing records.';
    }
    setErrors(invalid);
    setAuthError('');
    if (Object.keys(invalid).length) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus());
      return;
    }
    if (firstStep) return changeStep(true);
    if (security && (hasLegacy === null || localRecords() !== hasLegacy)) {
      setAuthError('Browser storage changed or is unavailable. Check storage access and reload before setup.');
      return;
    }
    setSubmitting(true);
    try {
      const credentials = { email: email.trim(), password, remember };
      const session = security && setupToken
        ? await authService.setupOwner({ ...credentials, setupToken, name: name.trim(), pin, importLocal: importLocal === true })
        : await authService.signIn(credentials);
      onSuccess(session);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not open the register. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const fields = [
    { key: 'name', id: 'owner-name', label: 'Full name', icon: UserRound, type: 'text', placeholder: 'Your full name',
      value: name, update: setName, autocomplete: 'name' },
    { key: 'email', id: 'login-email', label: 'Email address', icon: Mail, type: 'email', placeholder: 'you@example.com',
      value: email, update: setEmail, autocomplete: 'username' },
    { key: 'password', id: 'login-password', label: 'Password', icon: LockKeyhole, type: showPassword ? 'text' : 'password',
      placeholder: setup ? 'At least 12 characters' : 'Enter your password', value: password, update: setPassword,
      autocomplete: setup ? 'new-password' : 'current-password' },
    { key: 'pin', id: 'owner-pin', label: 'Owner approval PIN', icon: KeyRound, type: 'password',
      placeholder: 'Six digits', value: pin, update: setPin, autocomplete: 'off' },
  ] as const;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#f2f6f3] px-4 py-6 text-[#162e28] sm:p-8 [-webkit-app-region:drag]">
      <div className="w-full max-w-[480px] lg:max-w-[1040px] [-webkit-app-region:no-drag]">
        {onBackToLanding && (
          <button type="button" onClick={onBackToLanding} disabled={submitting}
            className="mb-4 inline-flex min-h-9 items-center gap-2 rounded-md text-sm font-medium text-[#476359] hover:text-emerald-900 focus-visible:ring-2 focus-visible:ring-emerald-700">
            <ArrowLeft size={16} /> Back to overview
          </button>
        )}
        <div className="grid overflow-hidden rounded-[24px] border border-[#dce7e0] bg-white shadow-[0_18px_65px_-25px_rgba(13,59,42,0.22)] lg:min-h-[610px] lg:grid-cols-[44%_56%]">
          <aside className="relative isolate overflow-hidden bg-[#0b392f] px-6 py-5 sm:px-9 lg:p-11">
            <div className="absolute inset-0 -z-10 hidden lg:block"><HarvestLandscape /></div>
            <div className="flex items-center gap-3 text-white lg:flex-col lg:items-start lg:gap-5">
              <span className="grid size-11 place-items-center rounded-xl bg-white/10 ring-1 ring-white/25 lg:size-14 [&_svg]:size-7 [&_span]:bg-transparent [&_span]:shadow-none [&_span]:ring-0">
                <BrandLogo showText={false} tone="dark" />
              </span>
              <div>
                <p className="font-[var(--font-display)] text-lg font-bold tracking-tight lg:text-[34px] lg:leading-tight">Retail POS</p>
                <p className="mt-1 text-xs text-[#d1e9d9] lg:text-[15px]">{authService.isTestStore() ? 'Test store' : 'Retail & wholesale'}</p>
              </div>
            </div>
          </aside>

          <section className="flex items-center px-6 py-8 sm:px-10 sm:py-11 lg:px-14 xl:px-20">
            <form ref={form} onSubmit={handleSubmit} noValidate className="mx-auto w-full max-w-[410px]">
              {setup && (
                <div className="mb-6 flex items-center gap-3 text-xs font-semibold text-[#206948]">
                  <span>Step {secondStep ? 2 : 1} of 2</span>
                  <div className="flex gap-1.5" aria-hidden="true">
                    <span className="h-1.5 w-10 rounded-full bg-[#19724c]" />
                    <span className={secondStep ? 'h-1.5 w-10 rounded-full bg-[#19724c]' : 'h-1.5 w-10 rounded-full bg-[#dce8df]'} />
                  </div>
                </div>
              )}
              <h1 ref={heading} tabIndex={-1} className="font-[var(--font-display)] text-[27px] leading-tight font-bold tracking-[-0.035em] outline-none sm:text-[31px]">
                {security ? 'Protect your store' : setup ? 'Create your owner account' : 'Welcome back'}
              </h1>
              <p className="mt-2 text-sm leading-6 text-[#586c65]">
                {security ? 'Choose a private PIN to approve refunds, discounts and credit transactions.'
                  : setup ? 'Use this account to run the register, manage stock and add cashiers.'
                  : 'Use your store email and password.'}
              </p>

              <fieldset disabled={submitting} className="mt-7 min-w-0 space-y-5">
                {fields.map(({key, id, label, icon: Icon, type, placeholder, value, update, autocomplete}) => {
                  if ((key === 'pin') !== security || (key === 'name' && !setup)) return null;
                  return (
                    <div key={key}>
                      <label htmlFor={id} className="mb-2 block text-[13px] font-semibold">{label}</label>
                      <div className="relative">
                        <Icon size={17} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#70857c]" />
                        <input id={id} name={key} type={type} required value={value} autoComplete={autocomplete}
                          maxLength={key === 'pin' ? 6 : key === 'password' ? 256 : undefined}
                          inputMode={key === 'pin' ? 'numeric' : undefined}
                          placeholder={placeholder} aria-invalid={!!errors[key]}
                          aria-describedby={errors[key] ? id + '-error' : undefined}
                          onChange={e => {
                            update(key === 'pin' ? e.target.value.replace(/\D/g, '') : e.target.value);
                            clearError(key);
                          }}
                          className="h-12 w-full rounded-[10px] border border-[#ccd9d2] bg-white pr-11 pl-11 text-base text-[#172d25] shadow-xs transition-colors outline-none placeholder:text-[#788983] focus:border-emerald-700 focus:ring-3 focus:ring-emerald-700/10 aria-invalid:border-red-600 sm:text-sm" />
                        {key === 'password' && <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)}
                          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-[#5a7167] hover:text-emerald-900 focus-visible:ring-2 focus-visible:ring-emerald-700">
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>}
                      </div>
                      {errors[key] && <p id={id + '-error'} className="mt-1.5 text-xs text-red-700">{errors[key]}</p>}
                    </div>
                  );
                })}

                {security && (hasLegacy ? (
                  <fieldset className="space-y-2">
                    <legend className="mb-2 text-[13px] font-semibold">Existing records found in this browser</legend>
                    {recordOptions.map(({migrate, title, detail, icon: Icon}) => (
                      <label key={title} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#d7e1db] p-3.5 hover:bg-[#f8faf8] has-checked:border-emerald-700 has-checked:bg-emerald-50 has-focus-visible:ring-2 has-focus-visible:ring-emerald-700">
                        <Icon size={18} className="mt-0.5 shrink-0 text-emerald-800" aria-hidden="true" />
                        <span className="flex-1">
                          <strong className="block text-[13px] font-semibold">{title}</strong>
                          <span className="mt-1 block text-xs leading-[1.55] text-[#52685e]">{detail}</span>
                        </span>
                        <input type="radio" className="mt-0.5 size-4 accent-emerald-800" name="migration"
                          value={String(migrate)} checked={importLocal === migrate} aria-invalid={!!errors.records}
                          aria-describedby={errors.records ? 'migration-error' : undefined}
                          onChange={() => { setImportLocal(migrate); clearError('records'); }} />
                      </label>
                    ))}
                    {errors.records && <p id="migration-error" className="text-xs text-red-700">{errors.records}</p>}
                  </fieldset>
                ) : <p className="rounded-xl bg-[#f0f6f2] p-4 text-[13px] leading-5 text-[#476359]">
                  {hasLegacy === null ? 'Browser storage is unavailable. Check your browser settings before creating your store.'
                    : 'This store will start empty. To import previous records, complete setup in the original browser at the original address.'}
                </p>)}

                {!firstStep && <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#455d53]">
                  <input type="checkbox" id="login-remember" checked={remember} onChange={e => setRemember(e.target.checked)}
                    className="size-4 shrink-0 accent-emerald-800" />
                  Stay signed in for up to 12 hours on this computer
                </label>}

                {authError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{authError}</p>}
                <div className="flex gap-3 pt-1">
                  {security && <button type="button" onClick={() => changeStep(false)}
                    className="rounded-[10px] border border-[#cfdcd4] px-4 text-sm font-semibold hover:bg-slate-50">Back</button>}
                  <button type="submit" disabled={submitting || (security && hasLegacy === null)}
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#146b46] px-3 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#10583b] focus-visible:ring-3 focus-visible:ring-emerald-700/30 focus-visible:ring-offset-2 disabled:opacity-60">
                    {submitting && <Loader2 size={17} className="animate-spin motion-reduce:animate-none" />}
                    {firstStep ? 'Continue' : setup ? 'Create Owner account' : 'Sign In'}
                    {!submitting && (security ? <Check size={17} /> : <ArrowRight size={17} />)}
                  </button>
                </div>
              </fieldset>
              {!setup && <p className="mt-6 border-t border-[#e3ebe5] pt-5 text-center text-[13px] leading-5 text-[#586c65]">
                Need access? Ask the store owner to create your account.
              </p>}
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
