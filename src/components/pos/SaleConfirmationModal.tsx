import { useState } from 'react';
import { AlertCircle, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '../analytics';
import type { PaymentMethod, SellingType } from '../../types/pos';
import { formatKg, formatSellingQty } from '../../utils/unitConversion';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ModalHeader, ModalFooter, SaaSModal } from '../ui/modal';

export interface SaleConfirmationLine {
  key: string;
  productName: string;
  sku: string;
  sellingType: SellingType;
  sellingUnit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  weightKg: number;
  baseUnit: string;
}

export interface SaleConfirmationModalProps {
  open: boolean;
  onGoBack: () => void;
  onConfirm: (approval: string) => void;
  approvalRequired: boolean;
  isSubmitting: boolean;
  errorMessage?: string | null;
  customerName: string;
  cashierName: string;
  branchName: string;
  paymentMethod: PaymentMethod;
  lines: SaleConfirmationLine[];
  subtotal: number;
  discountAmount?: number;
  taxRatePercent?: number;
  taxAmount?: number;
  totalAmount: number;
  amountTendered: number;
  changeDue: number;
  cartSummary: string;
}

/**
 * Pre-finalization review dialog built on the shared SaaS modal foundation.
 * Prevents accidental duplicate submissions and keeps long product lists internally scrollable.
 */
export function SaleConfirmationModal({
  open,
  onGoBack,
  onConfirm,
  approvalRequired,
  isSubmitting,
  errorMessage,
  customerName,
  cashierName,
  branchName,
  paymentMethod,
  lines,
  subtotal,
  discountAmount = 0,
  taxRatePercent = 0,
  taxAmount = 0,
  totalAmount,
  amountTendered,
  changeDue,
  cartSummary,
}: SaleConfirmationModalProps) {
  const [pin, setPin] = useState('');
  const goBack = () => { setPin(''); onGoBack(); };
  return (
    <SaaSModal
      open={open}
      onClose={goBack}
      maxWidthClass="max-w-lg"
      preventClose={isSubmitting}
      closeOnBackdropClick={!isSubmitting}
      closeOnEscape={!isSubmitting}
      hasDescription
    >
      <ModalHeader
        title="Confirm Sale"
        description="Review transaction details, purchased items, and payment totals before finalizing."
        icon={<ClipboardCheck className="h-4 w-4" />}
        badge={
          <Badge variant="brand">
            {lines.length} {lines.length === 1 ? 'item' : 'items'}
          </Badge>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4 text-xs">
        {/* Transaction Details */}
        <section className="shrink-0 rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/55 p-3">
          <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#15803D]">
            Transaction Details
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            <div className="min-w-0">
              <div className="text-[11px] text-[#64748B]">Customer</div>
              <div className="truncate font-semibold text-[#1F2937]">{customerName}</div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[#64748B]">Cashier</div>
              <div className="truncate font-semibold text-[#1F2937]">{cashierName}</div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[#64748B]">Branch</div>
              <div className="truncate font-medium text-[#1F2937]">{branchName}</div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[#64748B]">Payment Method</div>
              <div className="truncate font-semibold text-[#14532D]">{paymentMethod}</div>
            </div>
          </div>
        </section>

        {/* Purchased Products (Internally Scrollable) */}
        <section className="flex min-h-28 flex-1 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 bg-zinc-50/80 px-3.5 py-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#64748B]">
              Purchased Products
            </span>
            <span className="text-[11px] font-medium text-zinc-600 tabular-nums">
              {cartSummary}
            </span>
          </div>

          <div className="min-h-0 max-h-[210px] flex-1 divide-y divide-zinc-100 overflow-y-auto px-3.5">
            {lines.map((line) => (
              <div key={line.key} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-medium text-[#1F2937]">
                      {line.productName}
                    </span>
                    <Badge variant={line.sellingType === 'Wholesale' ? 'brand' : 'neutral'}>
                      {line.sellingType}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                    {formatSellingQty(line.quantity, line.sellingUnit, line.sellingType)} ×{' '}
                    {formatCurrency(line.unitPrice)}/{line.sellingUnit} ·{' '}
                    {formatKg(line.weightKg, line.baseUnit)}
                  </div>
                </div>
                <span className="shrink-0 font-semibold text-[#1F2937] tabular-nums">
                  {formatCurrency(line.lineTotal)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Payment Summary */}
        <section className="shrink-0 space-y-1.5 rounded-xl border border-[#E2E8F0] bg-zinc-50/70 p-3 tabular-nums">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#64748B]">
            Payment Summary
          </div>
          <div className="flex justify-between text-[#64748B]">
            <span>Subtotal</span>
            <span className="font-medium text-[#1F2937]">{formatCurrency(subtotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-[#64748B]">
              <span>Discounts</span>
              <span className="font-medium text-emerald-700">
                -{formatCurrency(discountAmount)}
              </span>
            </div>
          )}
          {taxRatePercent > 0 && taxAmount > 0 && (
            <div className="flex justify-between text-[#64748B]">
              <span>VAT ({taxRatePercent}%)</span>
              <span className="font-medium text-[#1F2937]">{formatCurrency(taxAmount)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-zinc-200/80 pt-1.5 text-sm font-semibold text-[#1F2937]">
            <span>Total Amount Due</span>
            <span>{formatCurrency(totalAmount)}</span>
          </div>
          <div className="flex justify-between pt-0.5 text-[#64748B]">
            <span>{paymentMethod === 'Cash' ? 'Cash Tendered' : paymentMethod === 'Credit Terms' ? 'Paid now' : 'Payment amount'}</span>
            <span className="font-medium text-[#1F2937]">{formatCurrency(amountTendered)}</span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>Change</span>
            <span className="font-semibold">{formatCurrency(changeDue)}</span>
          </div>
        </section>

        {approvalRequired && <label className="block text-sm font-medium">
          Owner approval PIN
          <input type="password" autoComplete="off" maxLength={6} inputMode="numeric" value={pin}
            onChange={e => setPin(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 p-2" />
        </label>}
        {errorMessage && (
          <div
            role="alert"
            className="flex shrink-0 items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] font-medium text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      <ModalFooter
        leftContent={
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
            {isSubmitting ? (
              'Recording transaction & updating inventory…'
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                Inventory updates only after confirmation
              </>
            )}
          </span>
        }
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isSubmitting}
          onClick={goBack}
        >
          Go Back
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          isLoading={isSubmitting}
          disabled={isSubmitting || lines.length === 0 || (approvalRequired && pin.length !== 6)}
          onClick={() => { onConfirm(pin); setPin(''); }}
        >
          {isSubmitting ? 'Processing Sale…' : 'Complete sale'}
        </Button>
      </ModalFooter>
    </SaaSModal>
  );
}
