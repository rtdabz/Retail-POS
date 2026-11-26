import { CheckCircle2, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PosTransaction, StoreSettings, ThermalPaperSize } from '../../types/pos';
import { resolveTransactionDocumentMode } from '../../utils/receiptDocument';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DetailsModal } from '../ui/modal';
import { SegmentedControl } from '../ui/SegmentedControl';
import { BirSalesInvoice } from './BirSalesInvoice';
import { SalesTransactionSlip } from './SalesTransactionSlip';

interface ReceiptDocumentModalProps {
  transaction: PosTransaction | null;
  settings: StoreSettings;
  onClose: () => void;
  primaryActionLabel?: string;
  isReprint?: boolean;
}

const PAPER_OPTIONS: { id: ThermalPaperSize; label: string }[] = [
  { id: '80mm', label: '80mm Thermal' },
  { id: '58mm', label: '58mm Narrow' },
];

/**
 * Print preview modal supporting 80mm (default) and 58mm thermal paper layouts,
 * cleanly separating Temporary Sales Transaction Slips from verified BIR Sales Invoices.
 */
export function ReceiptDocumentModal({
  transaction,
  settings,
  onClose,
  primaryActionLabel = 'Close',
  isReprint = false,
}: ReceiptDocumentModalProps) {
  const [paperSize, setPaperSize] = useState<ThermalPaperSize>(
    settings.defaultPaperSize ?? '80mm'
  );

  useEffect(() => {
    setPaperSize(settings.defaultPaperSize ?? '80mm');
  }, [transaction?.id, settings.defaultPaperSize]);

  const docMode = transaction ? resolveTransactionDocumentMode(transaction) : 'TRANSACTION_SLIP';
  const isBirInvoice = docMode === 'VAT_INVOICE' || docMode === 'NON_VAT_INVOICE';

  const renderedDocument = transaction ? (
    isBirInvoice ? (
      <BirSalesInvoice transaction={transaction} settings={settings} paperSize={paperSize} />
    ) : (
      <SalesTransactionSlip transaction={transaction} settings={settings} paperSize={paperSize} />
    )
  ) : null;

  const printLabel = isBirInvoice
    ? isReprint
      ? 'Reprint Invoice'
      : 'Print Invoice'
    : isReprint
    ? 'Reprint Slip'
    : 'Print Slip';

  const modalTitle = transaction
    ? isBirInvoice
      ? `Invoice #${transaction.officialInvoiceNo}`
      : `Transaction Slip · ${transaction.receiptNo}`
    : '';

  const modalDescription = transaction
    ? `${transaction.customer} · ${transaction.paymentMethod}`
    : '';

  return (
    <>
      <DetailsModal
        open={transaction !== null}
        onClose={onClose}
        title={modalTitle}
        description={modalDescription}
        badge={
          transaction && (
            <Badge variant={isBirInvoice ? 'success' : 'neutral'}>
              {docMode === 'VAT_INVOICE'
                ? 'BIR VAT Invoice'
                : docMode === 'NON_VAT_INVOICE'
                ? 'BIR Non-VAT Invoice'
                : 'Temporary Slip'}
            </Badge>
          )
        }
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              {printLabel} ({paperSize})
            </Button>
            <Button variant="primary" size="sm" onClick={onClose}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {primaryActionLabel}
            </Button>
          </>
        }
      >
        {transaction && (
          <div className="space-y-3">
            {/* Paper Width Toggle & Mode Caption */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F0FDF4]/60 px-3 py-2">
              <span className="text-[11px] font-medium text-[#64748B]">
                Print Preview ({paperSize})
              </span>
              <SegmentedControl
                options={PAPER_OPTIONS}
                value={paperSize}
                onChange={setPaperSize}
                size="xs"
                ariaLabel="Thermal paper width"
              />
            </div>

            {/* Paper Preview Canvas */}
            <div className="flex justify-center rounded-xl border border-[#E2E8F0] bg-[#F1F5F9]/75 p-4">
              <div className="border border-[#E2E8F0] bg-white shadow-sm">{renderedDocument}</div>
            </div>
          </div>
        )}
      </DetailsModal>

      {/* Dedicated Off-Screen Print Portal */}
      {transaction &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="rf-print-portal" data-paper={paperSize} className="hidden print:block">
            {renderedDocument}
          </div>,
          document.body
        )}
    </>
  );
}
