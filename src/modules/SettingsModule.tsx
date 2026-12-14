import { AlertCircle, Download, Save, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import { downloadInstaller } from '../services/desktopInstaller';
import { DeviceSettings } from './DeviceSettings';
import { useEffect, useState } from 'react';
import { SettingsSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { FormField, Input, Select, Textarea } from '../components/ui/FormField';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type {
  BirInvoiceSettings,
  BirRegistrationStatus,
  ThermalPaperSize,
} from '../types/pos';
import {
  DEFAULT_BIR_SETTINGS,
  getActiveDocumentMode,
  getTaxClassificationForStatus,
  birSettingsIssue,
} from '../utils/receiptDocument';

interface SettingsModuleProps {
  onDirtyChange: (dirty: boolean) => void;
  onNotify?: (message: string) => void;
}

type SettingsTab = 'store' | 'pos' | 'invoice' | 'alerts' | 'sync' | 'desktop' | 'devices';

const SETTINGS_NAV: { id: SettingsTab; label: string; description: string }[] = [
  { id: 'store', label: 'Store Profile', description: 'Branch identity, address, and contact' },
  { id: 'pos', label: 'POS & Receipt Rules', description: 'Paper size, VAT rule, and slip note' },
  { id: 'invoice', label: 'Invoice & BIR', description: 'BIR status, ATP, and serial range' },
  { id: 'alerts', label: 'Inventory Thresholds', description: 'Reorder defaults and stock alerts' },
  { id: 'sync', label: 'Data & backup', description: 'Local SQLite snapshots' },
  { id: 'desktop', label: 'Desktop installer', description: 'Retail POS for Windows' },
  { id: 'devices', label: 'Devices', description: 'Connect cashier computers' },
];

function DesktopInstaller() {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const desktop = 'retailPosDesktop' in window && window.retailPosDesktop === true;

  async function download() {
    setDownloading(true);
    setError('');
    try {
      await downloadInstaller();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed. Try again.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="lg:col-span-9">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Retail POS for Windows</CardTitle>
            <CardDescription>Desktop app · Windows x64</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-zinc-600">
          {desktop ? <p>You’re running the desktop app. To get the installer, open Owner Settings in the browser on the original register.</p> : (
            <>
              <p>Run the installer on the cashier computer. Select <strong>Connect to existing business</strong> and paste a code from Settings → Devices. Keep the host online while cashiers work.</p>
              <p>On the owner computer, the app opens the local live store for this Windows account. Choose a new business only if you want a separate store.</p>
              {authService.isTestStore() && <p className="text-amber-800">This is a test store. Codes issued here connect cashiers to test records. The installer does not copy those records into a live store.</p>}
              <Button variant="primary" isLoading={downloading} onClick={download}>
                {!downloading && <Download className="h-4 w-4" />}
                {downloading ? 'Preparing download…' : 'Download installer (.exe)'}
              </Button>
              {error && <p role="alert" className="text-rose-700">{error}</p>}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsModule({ onNotify, onDirtyChange }: SettingsModuleProps) {
  const owner = useAuth()?.role === 'Owner';
  const store = usePosStore();
  const initialBir = store.settings.bir ?? DEFAULT_BIR_SETTINGS;

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-settings',
    fetcher: (signal) => fetchModuleBootstrap('settings', signal),
    keepPreviousData: true,
  });

  const [activeTab, setActiveTab] = useState<SettingsTab>('store');
  const [storeName, setStoreName] = useState(store.settings.storeName);
  const [branchName, setBranchName] = useState(store.settings.branchName);
  const [storeAddress, setStoreAddress] = useState(store.settings.storeAddress ?? '');
  const [storeContact, setStoreContact] = useState(store.settings.storeContact ?? '');
  const [registerId, setRegisterId] = useState(store.settings.registerId);
  const [taxRate, setTaxRate] = useState(String(store.settings.taxRatePercent));
  const [dailyTarget, setDailyTarget] = useState(String(store.settings.dailySalesTarget));
  const [reorderDefault, setReorderDefault] = useState(
    String(store.settings.defaultReorderPoint)
  );
  const [receiptFooter, setReceiptFooter] = useState(store.settings.receiptFooter);
  const [defaultPaperSize, setDefaultPaperSize] = useState<ThermalPaperSize>(
    store.settings.defaultPaperSize ?? '80mm'
  );
  const [alertsEnabled, setAlertsEnabled] = useState(store.settings.lowStockAlertsEnabled);

  const [birStatus, setBirStatus] = useState<BirRegistrationStatus>(initialBir.status);
  const [authorizationVerified, setAuthorizationVerified] = useState(
    initialBir.authorizationVerified
  );
  const [registeredBusinessName, setRegisteredBusinessName] = useState(
    initialBir.registeredBusinessName
  );
  const [tradeName, setTradeName] = useState(initialBir.tradeName);
  const [registeredAddress, setRegisteredAddress] = useState(initialBir.registeredAddress);
  const [tin, setTin] = useState(initialBir.tin);
  const [branchCode, setBranchCode] = useState(initialBir.branchCode);
  const [atpNumber, setAtpNumber] = useState(initialBir.atpNumber);
  const [atpDateIssued, setAtpDateIssued] = useState(initialBir.atpDateIssued);
  const [serialStart, setSerialStart] = useState(initialBir.serialStart);
  const [serialEnd, setSerialEnd] = useState(initialBir.serialEnd);
  const [nextSerialNumber, setNextSerialNumber] = useState(
    String(initialBir.nextSerialNumber || 1)
  );

  const [formError, setFormError] = useState<string | null>(null);
  const previewBirDraft: BirInvoiceSettings = {
    status: birStatus,
    authorizationVerified: birStatus === 'Unverified' ? false : authorizationVerified,
    registeredBusinessName: registeredBusinessName.trim(),
    tradeName: tradeName.trim(),
    registeredAddress: registeredAddress.trim(),
    tin: tin.trim(),
    branchCode: branchCode.trim(),
    taxClassification: getTaxClassificationForStatus(birStatus),
    atpNumber: atpNumber.trim(),
    atpDateIssued: atpDateIssued.trim(),
    serialStart: serialStart.trim(),
    serialEnd: serialEnd.trim(),
    nextSerialNumber: Number(nextSerialNumber) || 1,
  };
  const previewDocMode = getActiveDocumentMode(previewBirDraft);
  const canEditVatRate = previewDocMode === 'VAT_INVOICE';

  const handleBirStatusChange = (nextStatus: BirRegistrationStatus) => {
    setBirStatus(nextStatus);
    if (nextStatus === 'Unverified') {
      setAuthorizationVerified(false);
    }
    if (nextStatus !== 'VAT Registered') {
      setTaxRate('0');
    }
    setFormError(null);
  };

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    onDirtyChange(true);
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      onDirtyChange(false);
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty, onDirtyChange]);

  function showError(tab: SettingsTab, field: string, message: string) {
    setActiveTab(tab);
    setFormError(message);
    requestAnimationFrame(() => document.getElementById('set-' + field)?.focus());
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTax = canEditVatRate ? Number(taxRate) : 0;
    const parsedTarget = Number(dailyTarget);
    const parsedReorder = Number(reorderDefault);
    const parsedNextSerial = Number(nextSerialNumber);

    if (!storeName.trim() || !branchName.trim() || !registerId.trim()) {
      showError('store', !storeName.trim() ? 'store-name' : !branchName.trim() ? 'branch' : 'reg', 'Store name, branch name, and register ID are required.');
      return;
    }
    if (!Number.isFinite(parsedTax) || parsedTax < 0 || parsedTax > 50) {
      showError('pos', 'tax', 'Tax rate must be between 0% and 50%.');
      return;
    }
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      showError('pos', 'target', 'Daily sales target must be greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedReorder) || parsedReorder < 0) {
      showError('alerts', 'reorder', 'Default reorder threshold cannot be negative.');
      return;
    }

    const birPayload: BirInvoiceSettings = {
      ...previewBirDraft,
      nextSerialNumber: Number.isFinite(parsedNextSerial) ? parsedNextSerial : NaN,
    };
    const birError = birSettingsIssue(birPayload);
    if (birError) {
      showError('invoice', 'bir-' + birError.field, birError.message);
      return;
    }

    if (saving) return;
    setSaving(true);
    try { await posStore.updateSettings({
      storeName: storeName.trim(),
      branchName: branchName.trim(),
      storeAddress: storeAddress.trim(),
      storeContact: storeContact.trim(),
      registerId: registerId.trim(),
      taxRatePercent: canEditVatRate ? parsedTax : 0,
      dailySalesTarget: parsedTarget,
      defaultReorderPoint: parsedReorder,
      receiptFooter: receiptFooter.trim(),
      defaultPaperSize,
      autoSyncOffline: false,
      lowStockAlertsEnabled: alertsEnabled,
      bir: birPayload,
    }); } catch { return; } finally { setSaving(false); }
    setDirty(false);

    if (!canEditVatRate) {
      setTaxRate('0');
    }
    setFormError(null);
    onNotify?.('Store settings and document configuration saved.');
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<SettingsSkeleton />}
      error={error}
      onRetry={refetch}
      isRefetching={isRefetching}
      inlineRefetchBanner
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Navigation */}
        <div className="lg:col-span-3">
          <div className="space-y-1 rounded-xl border border-zinc-200/85 bg-white p-2 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            {SETTINGS_NAV.map((item) => {
              if ((item.id === 'desktop' || item.id === 'devices') && !owner) return null;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900 ring-1 ring-inset ring-emerald-200/70'
                      : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                  }`}
                >
                  <span className="text-xs font-semibold">{item.label}</span>
                  <span className="mt-0.5 text-[11px] text-zinc-500">{item.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'desktop' && owner && <DesktopInstaller />}
        {activeTab === 'devices' && owner && <DeviceSettings />}
        {activeTab !== 'desktop' && activeTab !== 'devices' && (
        <form onChange={() => { setDirty(true); setFormError(null); }} onSubmit={handleSave} className="space-y-5 lg:col-span-9">
          <fieldset disabled={saving} className="min-w-0">
          {activeTab === 'store' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Store Profile &amp; Register</CardTitle>
                  <CardDescription>Displayed in the sidebar, header, and printed receipts</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Store Name" htmlFor="set-store-name" required>
                    <Input
                      id="set-store-name"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                    />
                  </FormField>
                  <FormField label="Branch Label" htmlFor="set-branch" required>
                    <Input
                      id="set-branch"
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                    />
                  </FormField>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Active Register ID" htmlFor="set-reg" required>
                    <Input
                      id="set-reg"
                      value={registerId}
                      onChange={(e) => setRegisterId(e.target.value)}
                    />
                  </FormField>
                  <FormField
                    label="Store Contact Details"
                    htmlFor="set-contact"
                    hint="Optional phone or email displayed on transaction slips."
                  >
                    <Input
                      id="set-contact"
                      placeholder="e.g. +63 917 555 0140"
                      value={storeContact}
                      onChange={(e) => setStoreContact(e.target.value)}
                    />
                  </FormField>
                </div>
                <FormField
                  label="Store Address"
                  htmlFor="set-address"
                  hint="Optional store location shown on printed slips when configured."
                >
                  <Input
                    id="set-address"
                    placeholder="Street, Barangay, City / Municipality"
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                  />
                </FormField>
              </CardContent>
            </Card>
          )}

          {activeTab === 'pos' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>POS Checkout &amp; Receipt Formatting</CardTitle>
                  <CardDescription>
                    Configure thermal paper width, daily revenue goals, and receipt messages
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {!canEditVatRate && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <span className="font-semibold">Tax calculation disabled:</span>{' '}
                      {birStatus === 'Non-VAT Registered'
                        ? 'Non-VAT Registered mode does not charge 12% VAT.'
                        : 'BIR registration status is currently Unverified, so POS will not assume or calculate VAT.'}{' '}
                      Configure BIR registration in the <span className="font-semibold">Invoice &amp; BIR</span> tab when verified.
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <FormField label="Default Thermal Paper" htmlFor="set-paper">
                    <Select
                      id="set-paper"
                      value={defaultPaperSize}
                      onChange={(e) =>
                        setDefaultPaperSize(e.target.value === '58mm' ? '58mm' : '80mm')
                      }
                    >
                      <option value="80mm">80mm Thermal (Default)</option>
                      <option value="58mm">58mm Narrow Thermal</option>
                    </Select>
                  </FormField>
                  <FormField
                    label="VAT Rate (%)"
                    htmlFor="set-tax"
                    hint={canEditVatRate ? 'Applied to VAT Registered invoices.' : 'Locked at 0% until verified VAT.'}
                  >
                    <Input
                      id="set-tax"
                      type="number"
                      step="0.1"
                      min="0"
                      disabled={!canEditVatRate}
                      value={canEditVatRate ? taxRate : '0'}
                      onChange={(e) => setTaxRate(e.target.value)}
                    />
                  </FormField>
                  <FormField label="Daily Revenue Target (₱)" htmlFor="set-target">
                    <Input
                      id="set-target"
                      type="number"
                      min="0.01" step="0.01"
                      value={dailyTarget}
                      onChange={(e) => setDailyTarget(e.target.value)}
                    />
                  </FormField>
                </div>
                <FormField label="Receipt Thank-You Note" htmlFor="set-footer">
                  <Textarea
                    id="set-footer"
                    rows={3}
                    value={receiptFooter}
                    onChange={(e) => setReceiptFooter(e.target.value)}
                  />
                </FormField>
              </CardContent>
            </Card>
          )}

          {activeTab === 'invoice' && (
            <Card>
              <CardHeader>
                <div className="flex w-full flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>Invoice &amp; BIR Registration</CardTitle>
                    <CardDescription>
                      Control whether POS issues temporary Sales Transaction Slips or verified BIR Sales Invoices
                    </CardDescription>
                  </div>
                  <Badge variant={previewDocMode === 'TRANSACTION_SLIP' ? 'warning' : 'success'}>
                    {previewDocMode === 'VAT_INVOICE'
                      ? 'BIR VAT Invoice Active'
                      : previewDocMode === 'NON_VAT_INVOICE'
                      ? 'BIR Non-VAT Invoice Active'
                      : 'Temporary Slip Mode'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-zinc-200/85 bg-zinc-50/70 px-3.5 py-3 text-xs text-zinc-700">
                  {previewDocMode === 'TRANSACTION_SLIP' ? (
                    <p>
                      <span className="font-semibold text-zinc-900">Temporary Printing Mode:</span>{' '}
                      New checkouts print <span className="font-semibold">SALES TRANSACTION SLIP</span>{' '}
                      carrying{' '}
                      <span className="italic">
                        &ldquo;INTERNAL SALES TRANSACTION RECORD – NOT A BIR-REGISTERED SALES INVOICE.&rdquo;
                      </span>{' '}
                      No VAT classification, Non-VAT disclaimer, TIN, or ATP fields are shown until BIR registration is configured and verified.
                    </p>
                  ) : (
                    <p className="text-emerald-900">
                      <span className="font-semibold">Verified BIR Official Mode:</span> New checkouts
                      will issue sequential <span className="font-semibold">{previewBirDraft.taxClassification}</span>{' '}
                      Sales Invoices using ATP <span className="font-mono">{previewBirDraft.atpNumber}</span>.
                      Existing historical temporary slips retain their original record format and numbers.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="BIR Registration Status" htmlFor="set-bir-status" required>
                    <Select
                      id="set-bir-status"
                      value={birStatus}
                      onChange={(e) =>
                        handleBirStatusChange(e.target.value as BirRegistrationStatus)
                      }
                    >
                      <option value="Unverified">Unverified / Pending BIR Registration</option>
                      <option value="VAT Registered">VAT Registered</option>
                      <option value="Non-VAT Registered">Non-VAT Registered</option>
                    </Select>
                  </FormField>
                  <FormField label="Tax Classification" htmlFor="set-tax-class">
                    <Input
                      id="set-tax-class"
                      disabled
                      value={getTaxClassificationForStatus(birStatus)}
                    />
                  </FormField>
                </div>

                {birStatus !== 'Unverified' && (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField
                        label="Registered Business Name"
                        htmlFor="set-bir-biz"
                        required
                      >
                        <Input
                          id="set-bir-biz"
                          placeholder="Exact name per BIR Certificate of Registration"
                          value={registeredBusinessName}
                          onChange={(e) => setRegisteredBusinessName(e.target.value)}
                        />
                      </FormField>
                      <FormField label="Trade Name (Optional)" htmlFor="set-bir-trade">
                        <Input
                          id="set-bir-trade"
                          placeholder="Doing business as..."
                          value={tradeName}
                          onChange={(e) => setTradeName(e.target.value)}
                        />
                      </FormField>
                    </div>

                    <FormField
                      label="Registered Business Address"
                      htmlFor="set-bir-addr"
                      required
                    >
                      <Input
                        id="set-bir-addr"
                        placeholder="Registered address on BIR Form 2303"
                        value={registeredAddress}
                        onChange={(e) => setRegisteredAddress(e.target.value)}
                      />
                    </FormField>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField label="TIN" htmlFor="set-bir-tin" required>
                        <Input
                          id="set-bir-tin"
                          placeholder="000-000-000-000"
                          value={tin}
                          onChange={(e) => setTin(e.target.value)}
                        />
                      </FormField>
                      <FormField label="Branch Code" htmlFor="set-bir-branch" required>
                        <Input
                          id="set-bir-branch"
                          placeholder="e.g. 0000"
                          value={branchCode}
                          onChange={(e) => setBranchCode(e.target.value)}
                        />
                      </FormField>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField
                        label="ATP / Permit Reference"
                        htmlFor="set-bir-atp"
                        required
                      >
                        <Input
                          id="set-bir-atp"
                          placeholder="Authority to Print No."
                          value={atpNumber}
                          onChange={(e) => setAtpNumber(e.target.value)}
                        />
                      </FormField>
                      <FormField
                        label="ATP Date Issued (Optional)"
                        htmlFor="set-bir-atp-date"
                      >
                        <Input
                          id="set-bir-atp-date"
                          placeholder="YYYY-MM-DD"
                          value={atpDateIssued}
                          onChange={(e) => setAtpDateIssued(e.target.value)}
                        />
                      </FormField>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <FormField label="Serial Range Start" htmlFor="set-bir-start" required>
                        <Input
                          id="set-bir-start"
                          placeholder="000001"
                          value={serialStart}
                          onChange={(e) => setSerialStart(e.target.value)}
                        />
                      </FormField>
                      <FormField label="Serial Range End" htmlFor="set-bir-end" required>
                        <Input
                          id="set-bir-end"
                          placeholder="005000"
                          value={serialEnd}
                          onChange={(e) => setSerialEnd(e.target.value)}
                        />
                      </FormField>
                      <FormField label="Next Serial Number" htmlFor="set-bir-next" required>
                        <Input
                          id="set-bir-next"
                          type="number"
                          min="1"
                          value={nextSerialNumber}
                          onChange={(e) => setNextSerialNumber(e.target.value)}
                        />
                      </FormField>
                    </div>

                    <div className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <div>
                          <div className="text-xs font-semibold text-zinc-900">
                            BIR Registration &amp; Authorization Verified
                          </div>
                          <div className="text-[11px] text-zinc-600">
                            Confirm that TIN, ATP/permit, and approved invoice serial numbers are verified. Only future transactions will print Official BIR Sales Invoices.
                          </div>
                        </div>
                      </div>
                      <input
                        id="set-bir-verified"
                        type="checkbox"
                        checked={authorizationVerified}
                        onChange={(e) => setAuthorizationVerified(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-emerald-600 cursor-pointer"
                      />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'alerts' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Inventory Thresholds &amp; Notifications</CardTitle>
                  <CardDescription>Configure reorder defaults and low-stock monitoring</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  label="Default Reorder Threshold (base units)"
                  htmlFor="set-reorder"
                  hint="Uses each new product’s base unit."
                >
                  <Input
                    id="set-reorder"
                    type="number"
                    min="0"
                    value={reorderDefault}
                    onChange={(e) => setReorderDefault(e.target.value)}
                  />
                </FormField>

                <div className="flex items-center justify-between rounded-lg border border-zinc-200/80 px-4 py-3">
                  <div>
                    <div className="text-xs font-medium text-zinc-900">
                      Enable Low-Stock Header Alerts
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Surface depleted and critical SKUs in the Dashboard Attentions queue.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={alertsEnabled}
                    onChange={(e) => setAlertsEnabled(e.target.checked)}
                    className="h-4 w-4 accent-emerald-600 cursor-pointer"
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'sync' && (
            <Card><CardContent className="space-y-3">
              <CardTitle>SQLite backups</CardTitle>
              <p className="text-sm">The first saved change each day creates a local snapshot in your Windows user folder under .retail-pos. Keep a protected copy on another drive.</p>
              <Button onClick={async () => {
                try { await posStore.backup(); onNotify?.('Backup created.'); } catch { /* Workspace reports errors. */ }
              }}>Create backup now</Button>
            </CardContent></Card>
          )}

          </fieldset>
          {formError && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
            {dirty && <span role="status" className="text-sm text-amber-800">Unsaved changes</span>}
            <Button disabled={saving} variant="primary" size="md" type="submit">
              <Save className="h-3.5 w-3.5" />
              Save Settings
            </Button>
          </div>
        </form>
        )}
      </div>

    </AsyncStateBoundary>
  );
}
