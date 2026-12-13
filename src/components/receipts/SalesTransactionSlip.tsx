import type { PosTransaction, StoreSettings, ThermalPaperSize } from '../../types/pos';
import { formatKg, formatSellingQty } from '../../utils/unitConversion';

interface SalesTransactionSlipProps {
  transaction: PosTransaction;
  settings: StoreSettings;
  paperSize?: ThermalPaperSize;
}

/**
 * Temporary thermal document printed when BIR registration status is Unverified
 * (or when reprinting historical pre-registration transactions).
 * Contains zero VAT calculations, zero tax classifications, and zero fabricated BIR identifiers.
 */
export function SalesTransactionSlip({
  transaction,
  settings,
  paperSize = '80mm',
}: SalesTransactionSlipProps) {
  const isNarrow = paperSize === '58mm';
  const discountAmount = transaction.discountAmount ?? 0;
  const dateDisplay = transaction.transactionDate ?? 'Today';
  const storeName = settings.storeName.trim();
  const storeAddress = settings.storeAddress?.trim();
  const storeContact = settings.storeContact?.trim();

  return (
    <article
      className={`mx-auto w-full bg-white font-mono text-zinc-900 ${
        isNarrow ? 'max-w-[219px] px-2.5 py-3 text-[10px]' : 'max-w-[302px] px-3.5 py-4 text-[11px]'
      }`}
    >
      {/* Store & Document Header */}
      <header className="space-y-0.5 text-center">
        {storeName && (
          <div className="text-[13px] font-bold uppercase tracking-tight text-zinc-950">
            {storeName}
          </div>
        )}
        {settings.branchName.trim() && (
          <div className="text-[10px] text-zinc-700">{settings.branchName}</div>
        )}
        {storeAddress && <div className="text-[10px] leading-snug text-zinc-600">{storeAddress}</div>}
        {storeContact && <div className="text-[10px] text-zinc-600">{storeContact}</div>}

        <div className="mt-2 border-y border-dashed border-zinc-400 py-1.5 text-[11.5px] font-bold tracking-wider uppercase text-zinc-950">
          SALES TRANSACTION SLIP
        </div>
      </header>

      {/* Transaction Metadata */}
      <section className="mt-2.5 space-y-0.5 border-b border-dashed border-zinc-300 pb-2 text-[10px] tabular-nums">
        <div className="flex justify-between gap-2">
          <span className="text-zinc-600">Internal Txn No.:</span>
          <span className="font-semibold text-zinc-950">{transaction.receiptNo}</span>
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
            <span className="text-zinc-600">Customer:</span>
            <span className="max-w-[62%] truncate text-right">{transaction.customer}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span className="text-zinc-600">Terminal:</span>
          <span>{transaction.registerId}</span>
        </div>
      </section>

      {/* Line Items */}
      <section className="mt-2.5 border-b border-dashed border-zinc-300 pb-2">
        <div className="mb-1 flex justify-between text-[9.5px] font-semibold uppercase text-zinc-600">
          <span>Item / Qty × Price</span>
          <span>Subtotal</span>
        </div>

        <div className="space-y-1.5">
          {transaction.lines.map((line, idx) => (
            <div key={`${line.productId}-${line.sellingType}-${idx}`} className="leading-tight">
              <div className="font-semibold text-zinc-950">
                {line.productName}{' '}
                <span className="font-normal text-[9.5px] text-zinc-600">
                  [{line.sellingType}]
                </span>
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

      {/* Subtotal, Discounts, Total & Payment */}
      <section className="mt-2.5 space-y-1 border-b border-dashed border-zinc-300 pb-2 text-[10.5px] tabular-nums">
        <div className="flex justify-between">
          <span className="text-zinc-700">Subtotal</span>
          <span>₱{transaction.subtotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-700">Discounts</span>
          <span>-₱{discountAmount.toFixed(2)}</span>
        </div>
        <div className="flex justify-between border-t border-zinc-300 pt-1 text-[12px] font-bold text-zinc-950">
          <span>TOTAL AMOUNT</span>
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

      {/* Thank-You & Mandatory Non-BIR Notice */}
      <footer className="mt-2.5 space-y-2 text-center">
        {settings.receiptFooter.trim() && (
          <p className="text-[10px] leading-snug text-zinc-700">{settings.receiptFooter}</p>
        )}

        <div className="border border-zinc-800 px-2 py-1.5 text-[9.5px] font-bold leading-snug tracking-wide text-zinc-950">
          INTERNAL SALES TRANSACTION RECORD – NOT A BIR-REGISTERED SALES INVOICE.
        </div>
      </footer>
    </article>
  );
}
