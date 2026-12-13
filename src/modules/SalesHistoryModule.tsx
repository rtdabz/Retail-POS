import { remainingSale, planReturn } from '../services/returns';
import { allowsFractions } from '../data/units';
import { EmptyRecords } from '../components/ui/EmptyRecords';
import { quantitySummary } from '../utils/unitConversion';
import { useAuth } from '../hooks/useAuth';
import { CheckCircle2, Printer, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency } from '../components/analytics';
import { ReceiptDocumentModal } from '../components/receipts/ReceiptDocumentModal';
import { SalesHistorySkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { FormModal } from '../components/ui/modal';
import { Drawer } from '../components/ui/Drawer';
import { Select } from '../components/ui/FormField';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatTile } from '../components/ui/StatTile';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type { PaymentMethod, PosTransaction } from '../types/pos';
import { resolveTransactionDocumentMode } from '../utils/receiptDocument';

interface SalesHistoryModuleProps {
  onNotify?: (message: string) => void;
}

type StatusFilter = 'All' | PosTransaction['status'];
type PaymentFilter = 'All' | PaymentMethod;

export default function SalesHistoryModule({ onNotify }: SalesHistoryModuleProps) {
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-sales-history',
    fetcher: (signal) => fetchModuleBootstrap('sales-history', signal),
    keepPreviousData: true,
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('All');
  const [page, setPage] = useState(1);

  const [selectedTx, setSelectedTx] = useState<PosTransaction | null>(null);
  const role = useAuth()?.role;
  const approvalRequired = role !== 'Owner';
  const [returnQty, setReturnQty] = useState<string[]>([]);
  const [voiding, setVoiding] = useState(false);
  const [settling, setSettling] = useState(false);
  const [pin, setPin] = useState('');
  const [refundTarget, setRefundTarget] = useState<PosTransaction | null>(null);
  const [reprintTx, setReprintTx] = useState<PosTransaction | null>(null);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.transactions.filter((tx) => {
      if (statusFilter !== 'All' && tx.status !== statusFilter) return false;
      if (paymentFilter !== 'All' && tx.paymentMethod !== paymentFilter) return false;
      if (!q) return true;
      return (
        tx.receiptNo.toLowerCase().includes(q) ||
        (tx.officialInvoiceNo ?? '').toLowerCase().includes(q) ||
        tx.customer.toLowerCase().includes(q) ||
        tx.itemsSummary.toLowerCase().includes(q)
      );
    });
  }, [store.transactions, search, statusFilter, paymentFilter]);

  const pageSize = 7;
  const pagedTx = filteredTx.slice((page - 1) * pageSize, page * pageSize);

  const filteredRevenue = filteredTx
    .filter((t) => t.status !== 'Refunded')
    .reduce((s, t) => s + remainingSale(t).amount, 0);
  const completedCount = filteredTx.filter((t) => t.status === 'Completed').length;
  const pendingTotal = filteredTx
    .filter((t) => t.status === 'Pending')
    .reduce((s, t) => s + remainingSale(t).amount, 0);

  const remaining = refundTarget && remainingSale(refundTarget);
  const returning = refundTarget && !settling && !voiding;
  let refundAmount: number | undefined;
  if (returning) {
    try { refundAmount = planReturn(refundTarget,returnQty.map(Number)).amount; }
    catch { /* Invalid quantities disable submission. */ }
  }
  const liveSelectedTx = selectedTx
    ? store.transactions.find((t) => t.id === selectedTx.id) ?? null
    : null;
  const liveSelectedDocMode = liveSelectedTx
    ? resolveTransactionDocumentMode(liveSelectedTx)
    : 'TRANSACTION_SLIP';

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<SalesHistorySkeleton />}
      error={error}
      onRetry={refetch}
      isRefetching={isRefetching}
      inlineRefetchBanner
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search receipt #, customer, or items…"
            />
            <SegmentedControl
              options={[
                { id: 'All', label: 'All' },
                { id: 'Completed', label: 'Completed' },
                { id: 'Pending', label: 'Pending' },
                { id: 'Refunded', label: 'Refunded' },
              ]}
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              size="xs"
            />
          </div>

          <Select
            aria-label="Filter by payment method"
            className="w-40"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value as PaymentFilter);
              setPage(1);
            }}
          >
            <option value="All">All Payments</option>
            <option value="Cash">Cash</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Card">Card</option>
            <option value="Credit Terms">Credit Terms</option>
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Sales including unpaid credit" value={formatCurrency(filteredRevenue)} />
          <StatTile label="Paid sales" value={formatCurrency(filteredRevenue - pendingTotal)} />
          <StatTile label="Completed Receipts" value={completedCount} />
          <StatTile label="Pending Credit Balance" value={formatCurrency(pendingTotal)} />
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Sales Receipts &amp; Shift Ledger</CardTitle>
              <CardDescription>{role === 'Cashier' ? 'Your receipts only. Refunds and credit settlement require Owner approval.' : approvalRequired ? 'Branch receipts. Reversals and credit settlement require Owner approval.' : 'Inspect receipts, settle credit or refund a sale.'}</CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            {pagedTx.length === 0 ? (
              <EmptyRecords noun="receipts" filtered={store.transactions.length > 0} reset={() => { setSearch(''); setStatusFilter('All'); setPage(1); setPaymentFilter('All'); }} />
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                    <th className="py-2.5 pl-5 pr-3">Receipt</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Items &amp; Quantity</th>
                    <th className="px-3 py-2.5">Payment</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                  {pagedTx.map((tx) => (
                    <tr
                      key={tx.id}
                      onClick={() => setSelectedTx(tx)}
                      className="cursor-pointer transition-colors hover:bg-[#F0FDF4]"
                    >
                      <td className="whitespace-nowrap py-3 pl-5 pr-3 font-medium text-zinc-900 tabular-nums">
                        <div><button type="button" className="text-left font-semibold text-emerald-800 hover:underline" onClick={e => { e.stopPropagation(); setSelectedTx(tx); }}>#{tx.receiptNo}</button></div>
                        {tx.officialInvoiceNo && (
                          <div className="text-[11px] font-normal text-emerald-700">
                            BIR #{tx.officialInvoiceNo}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-zinc-900">{tx.customer}</div>
                        <div className="text-[11px] text-zinc-500">{tx.customerType}</div>
                      </td>
                      <td className="max-w-[260px] px-3 py-3">
                        <div className="truncate text-xs text-zinc-700">{tx.itemsSummary}</div>
                        <div className="text-[11px] text-zinc-400 tabular-nums">
                          {quantitySummary(tx.lines)} · {tx.pricingTier}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-zinc-600">
                        {tx.paymentMethod}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <Badge
                          variant={
                            tx.status === 'Completed'
                              ? 'success'
                              : tx.status === 'Pending'
                              ? 'warning'
                              : 'danger'
                          }
                          dot
                        >
                          {tx.voided ? 'Voided' : tx.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-zinc-900 tabular-nums">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right text-xs text-zinc-400 tabular-nums">
                        {tx.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            totalItems={filteredTx.length}
            onPageChange={setPage}
          />
        </Card>
      </div>

      {/* Transaction Record Inspection Drawer */}
      <Drawer
        open={liveSelectedTx !== null}
        onClose={() => setSelectedTx(null)}
        title={
          liveSelectedTx
            ? liveSelectedDocMode === 'TRANSACTION_SLIP'
              ? `Transaction Slip · #${liveSelectedTx.receiptNo}`
              : `Invoice #${liveSelectedTx.officialInvoiceNo} · #${liveSelectedTx.receiptNo}`
            : ''
        }
        description={`${liveSelectedTx?.customer ?? ''} · ${liveSelectedTx?.cashier ?? ''}`}
        footer={
          liveSelectedTx && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setReprintTx(liveSelectedTx)}
              >
                <Printer className="h-3.5 w-3.5 text-emerald-700" />
                {liveSelectedDocMode === 'TRANSACTION_SLIP' ? 'Print / Reprint Slip' : 'Reprint Invoice'}
              </Button>
              {liveSelectedTx.status === 'Pending' && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => { setSettling(true); setRefundTarget(liveSelectedTx); }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Credit Settled
                </Button>
              )}
              {liveSelectedTx.status !== 'Refunded' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setReturnQty(remainingSale(liveSelectedTx).lines.map(l=>String(l.quantity)));
                    setVoiding(false); setSettling(false); setRefundTarget(liveSelectedTx); }}
                >
                  <RotateCcw className="h-3.5 w-3.5 text-rose-600" />
                  Issue Refund
                </Button>
              )}
              {liveSelectedTx.status !== 'Refunded' && (
                <Button size="sm" variant="outline" onClick={() => {
                  setVoiding(true); setSettling(false); setRefundTarget(liveSelectedTx);
                }}>Void sale</Button>
              )}
            </>
          )
        }
      >
        {liveSelectedTx && (
          <div className="space-y-4">
            {!!liveSelectedTx.returns?.length && <p className="text-sm">Remaining after returns ? {formatCurrency(remainingSale(liveSelectedTx).amount)}</p>}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 text-xs">
              <div>
                <div className="text-[11px] text-zinc-400">Status</div>
                <div className="mt-0.5 font-semibold text-zinc-900">{liveSelectedTx.voided ? 'Voided' : liveSelectedTx.status}</div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Payment Method</div>
                <div className="mt-0.5 font-semibold text-zinc-900">
                  {liveSelectedTx.paymentMethod}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Register &amp; Tier</div>
                <div className="mt-0.5 font-medium text-zinc-800">
                  {liveSelectedTx.registerId} · {liveSelectedTx.pricingTier}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Total quantity</div>
                <div className="mt-0.5 font-medium text-zinc-800 tabular-nums">
                  {quantitySummary(liveSelectedTx.lines)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Document Mode</div>
                <div className="mt-0.5 font-medium text-zinc-800">
                  {liveSelectedDocMode === 'VAT_INVOICE'
                    ? 'BIR VAT Sales Invoice'
                    : liveSelectedDocMode === 'NON_VAT_INVOICE'
                    ? 'BIR Non-VAT Sales Invoice'
                    : 'Temporary Sales Slip'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">
                  {liveSelectedTx.officialInvoiceNo ? 'Official Invoice No.' : 'Date & Time'}
                </div>
                <div className="mt-0.5 font-medium text-zinc-800 tabular-nums">
                  {liveSelectedTx.officialInvoiceNo
                    ? `#${liveSelectedTx.officialInvoiceNo}`
                    : `${liveSelectedTx.transactionDate ?? 'Today'} · ${liveSelectedTx.timestamp}`}
                </div>
              </div>
            </div>

            <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200/80">
              {liveSelectedTx.lines.map((line, idx) => (
                <div
                  key={`${line.productId}-${line.sellingType}-${idx}`}
                  className="flex items-center justify-between px-3 py-2.5 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-medium text-zinc-900">
                      <span>{line.productName}</span>
                      <Badge variant={line.sellingType === 'Wholesale' ? 'brand' : 'neutral'}>
                        {line.sellingType}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-zinc-500 tabular-nums">
                      {line.sku} ·{' '}
                      {line.quantity.toLocaleString('en-US', { maximumFractionDigits: 2 })}{' '}
                      {line.sellingUnit} × {formatCurrency(line.unitPrice)}/{line.sellingUnit} ·{' '}
                      {line.weightKg.toLocaleString('en-US', { maximumFractionDigits: 2 })} {line.baseUnit ?? 'kg'}
                    </div>
                  </div>
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {formatCurrency(line.lineTotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 border-t border-zinc-100 pt-3 text-xs tabular-nums">
              <div className="flex justify-between text-zinc-500">
                <span>Subtotal</span>
                <span>{formatCurrency(liveSelectedTx.subtotal)}</span>
              </div>
              {(liveSelectedTx.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-zinc-500">
                  <span>Discount</span>
                  <span>-{formatCurrency(liveSelectedTx.discountAmount ?? 0)}</span>
                </div>
              )}
              {liveSelectedDocMode === 'VAT_INVOICE' && liveSelectedTx.taxAmount > 0 && (
                <div className="flex justify-between text-zinc-500">
                  <span>VAT</span>
                  <span>{formatCurrency(liveSelectedTx.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-semibold text-zinc-900">
                <span>Total</span>
                <span>{formatCurrency(liveSelectedTx.amount)}</span>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ReceiptDocumentModal
        transaction={reprintTx}
        settings={store.settings}
        onClose={() => setReprintTx(null)}
        primaryActionLabel="Done"
        isReprint
      />

      <FormModal open={Boolean(refundTarget)}
        title={(settling ? 'Settle credit' : voiding ? 'Void sale and restore stock' : 'Refund and restore stock') + ' · ' + refundTarget?.receiptNo}
        submitLabel={settling ? 'Mark settled' : voiding ? 'Confirm void' : 'Confirm refund'} submitVariant={settling ? 'primary' : 'danger'}
        onClose={() => { setPin(''); setRefundTarget(null); }}
        submitDisabled={(approvalRequired && pin.length !== 6) || (!!returning && refundAmount === undefined)}
        onSubmit={async () => {
          if (!refundTarget) return;
          setPin('');
          if (settling) await posStore.settleTransactionCredit(refundTarget.id, pin);
          else if (voiding) await posStore.voidTransaction(refundTarget.id, pin);
          else await posStore.returnSaleItems(refundTarget.id, returnQty.map(Number), refundTarget.returns?.length ?? 0, pin);
          setRefundTarget(null);
          onNotify?.(settling ? 'Credit marked settled.' : voiding ? 'Sale voided and stock restored.' : 'Return recorded and stock restored.');
        }}>
        <p>{refundTarget?.customer} · {formatCurrency(remaining?.amount ?? 0)}</p>
        {returning && remaining && <>
          <p className="text-sm">Enter quantities to return. Use zero to keep an item on the sale.</p>
          {remaining.lines.map((line,i)=>line.quantity>0 && <label className="block text-sm" key={i}>
            {line.productName} ? up to {line.quantity} {line.sellingUnit}
            <input className="mt-1 w-full rounded-lg border p-2" type="number" required min={0} max={line.quantity}
              step={line.sellingType==='Retail' && allowsFractions(line.sellingUnit) ? 0.01 : 1}
              value={returnQty[i] ?? ''} onChange={e=>setReturnQty(returnQty.map((q,j)=>i===j ? e.target.value : q))}/>
          </label>)}
          <p className="font-medium">{refundAmount === undefined ? 'Check return quantities.' :
            'Return amount ? ' + formatCurrency(refundAmount)}</p>
        </>}
        {approvalRequired && <label className="block text-sm">Owner approval PIN
          <input className="mt-2 w-full rounded-lg border p-2" autoComplete="off" inputMode="numeric"
            type="password" maxLength={6} value={pin} onChange={e => setPin(e.target.value)} />
        </label>}
      </FormModal>
    </AsyncStateBoundary>
  );
}
