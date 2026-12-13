import type { PosTransaction, StoreSettings, ThermalPaperSize } from '../../types/pos';
import { computeVatBreakdown } from '../../utils/receiptDocument';
import { formatKg, formatSellingQty } from '../../utils/unitConversion';

interface BirSalesInvoiceProps {
  transaction: PosTransaction;
  settings: StoreSettings;
  paperSize?: ThermalPaperSize;
}

/**
 * Official BIR Sales Invoice document rendered ONLY for transactions created under a
 * verified VAT Registered or Non-VAT Registered configuration.
 */
export function BirSalesInvoice({
  transaction,
  settings,
  paperSize = '80mm',
}: BirSalesInvoiceProps) {
  const snapshot = transaction.birSnapshot;
  if (!snapshot || !transaction.officialInvoiceNo) {
    return null;
  }

  const isNarrow = paperSize === '58mm';
  const isVat = snapshot.status === 'VAT Registered';
  const discountAmount = transaction.discountAmount ?? 0;
  const dateDisplay = transaction.transactionDate ?? 'Today';
  const vatBreakdown = isVat
    ? computeVatBreakdown(transaction, settings.taxRatePercent || 12)
    : null;

  return (
    <article
      className={`mx-auto w-full bg-white font-mono text-zinc-900 ${
        isNarrow ? 'max-w-[219px] px-2.5 py-3 text-[10px]' : 'max-w-[302px] px-3.5 py-4 text-[11px]'
      }`}
    >
      {/* Verified Taxpayer Header */}
      <header className="space-y-0.5 text-center">
        <div className="text-[12.5px] font-bold uppercase text-zinc-950">
          {snapshot.businessName}
        </div>
        {snapshot.tradeName && (
          <div className="text-[10px] font-medium text-zinc-800">
            Operated as: {snapshot.tradeName}
          </div>
        )}
        <div className="text-[10px] leading-snug text-zinc-700">
          {snapshot.registeredAddress}
        </div>
        <div className="text-[10px] font-semibold text-zinc-900">
          {snapshot.taxClassification === 'VAT' ? 'VAT Reg. TIN:' : 'Non-VAT Reg. TIN:'}{' '}
          {snapshot.tin} · Branch {snapshot.branchCode}
        </div>

        <div className="mt-2 border-y border-dashed border-zinc-500 py-1.5 text-[11.5px] font-bold tracking-wider uppercase text-zinc-950">
          {isVat ? 'VAT SALES INVOICE' : 'NON-VAT SALES INVOICE'}
        </div>
      </header>

      {/* Invoice Identifiers */}
      <section className="mt-2.5 space-y-0.5 border-b border-dashed border-zinc-300 pb-2 text-[10px] tabular-nums">
        <div className="flex justify-between gap-2">
          <span className="text-zinc-600">Invoice No.:</span>
          <span className="font-bold text-zinc-950">{transaction.officialInvoiceNo}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-zinc-600">Internal Ref.:</span>
          <span>{transaction.receiptNo}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-zinc-600">Date &amp; Time:</span>
          <span>
            {dateDisplay}, {transaction.timestamp}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-zinc-600">Cashier:</span>
          <span>{transaction.cashier}</span>
        </div>
        {transaction.customer && (
          <div className="flex justify-between gap-2">
            <span className="text-zinc-600">Sold To:</span>
            <span className="max-w-[62%] truncate text-right">{transaction.customer}</span>
          </div>
        )}
      </section>

      {/* Purchased Items */}
      <section className="mt-2.5 border-b border-dashed border-zinc-300 pb-2">
        <div className="mb-1 flex justify-between text-[9.5px] font-semibold uppercase text-zinc-600">
          <span>Description / Qty × Price</span>
          <span>Amount</span>
        </div>

        <div className="space-y-1.5">
          {transaction.lines.map((line, idx) => (
            <div key={`${line.productId}-${line.sellingType}-${idx}`} className="leading-tight">
              <div className="font-semibold text-zinc-950">
                {line.productName} ({line.sellingType})
              </div>
              <div className="flex justify-between gap-2 text-[10px] tabular-nums">
                <span className="text-zinc-700">
                  {formatSellingQty(line.quantity, line.sellingUnit, line.sellingType)} × ₱
                  {line.unitPrice.toFixed(2)}/{line.sellingUnit} ({formatKg(line.weightKg, line.baseUnit)})
                </span>
                <span className="shrink-0 font-semibold text-zinc-950">
                  ₱{line.lineTotal.toFixed(2)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Totals & Tax Classification Section */}
      <section className="mt-2.5 space-y-1 border-b border-dashed border-zinc-300 pb-2 text-[10.5px] tabular-nums">
        <div className="flex justify-between">
          <span className="text-zinc-700">Subtotal</span>
          <span>₱{transaction.subtotal.toFixed(2)}</span>
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between">
            <span className="text-zinc-700">Discounts</span>
            <span>-₱{discountAmount.toFixed(2)}</span>
          </div>
        )}

        {isVat && vatBreakdown && (
          <div className="space-y-0.5 border-t border-zinc-200 pt-1 text-[10px]">
            <div className="flex justify-between">
              <span className="text-zinc-600">VATable Sales</span>
              <span>₱{vatBreakdown.vatableSales.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">
                VAT Amount ({settings.taxRatePercent || 12}%)
              </span>
              <span>₱{vatBreakdown.vatAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">VAT-Exempt Sales</span>
              <span>₱{vatBreakdown.vatExemptSales.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Zero-Rated Sales</span>
              <span>₱{vatBreakdown.zeroRatedSales.toFixed(2)}</span>
            </div>
          </div>
        )}

        <div className="flex justify-between border-t border-zinc-300 pt-1 text-[12px] font-bold text-zinc-950">
          <span>TOTAL AMOUNT DUE</span>
          <span>₱{transaction.amount.toFixed(2)}</span>
        </div>

        <div className="pt-1.5 text-[10px]">
          <div className="flex justify-between">
            <span className="text-zinc-600">Payment Method</span>
            <span className="font-medium">{transaction.paymentMethod}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-600">Amount Tendered</span>
            <span>₱{transaction.amountTendered.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-600">Change</span>
            <span>₱{transaction.changeDue.toFixed(2)}</span>
          </div>
        </div>
      </section>

      {/* ATP & Mandatory Non-VAT Notice (only when Non-VAT) */}
      <footer className="mt-2.5 space-y-1.5 text-center text-[9.5px] text-zinc-700">
        {!isVat && (
          <div className="border border-zinc-800 px-2 py-1 font-bold text-zinc-950">
            THIS DOCUMENT IS NOT VALID FOR CLAIM OF INPUT TAX.
          </div>
        )}
        <div>
          BIR Auth / ATP No.: {snapshot.atpNumber}
          {snapshot.atpDateIssued ? ` · Date Issued: ${snapshot.atpDateIssued}` : ''}
        </div>
        <div>Approved Serial Range: {snapshot.serialRange}</div>
        {settings.receiptFooter.trim() && <p className="pt-1">{settings.receiptFooter}</p>}
      </footer>
    </article>
  );
}
