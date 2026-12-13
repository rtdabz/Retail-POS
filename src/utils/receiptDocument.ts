import type {
  BirInvoiceSettings,
  PosTransaction,
  ReceiptDocumentMode,
  TaxClassification,
} from '../types/pos';
import { roundCurrency } from './unitConversion.ts';

export const DEFAULT_BIR_SETTINGS: BirInvoiceSettings = {
  status: 'Unverified',
  authorizationVerified: false,
  registeredBusinessName: '',
  tradeName: '',
  registeredAddress: '',
  tin: '',
  branchCode: '',
  taxClassification: 'Unverified',
  atpNumber: '',
  atpDateIssued: '',
  serialStart: '',
  serialEnd: '',
  nextSerialNumber: 1,
};

/**
 * Temporary mode until BIR registration and authorization are explicitly verified.
 */
export function getActiveDocumentMode(bir?: Partial<BirInvoiceSettings>): ReceiptDocumentMode {
  if (!bir || bir.status === 'Unverified' || !bir.authorizationVerified) {
    return 'TRANSACTION_SLIP';
  }
  return bir.status === 'VAT Registered' ? 'VAT_INVOICE' : 'NON_VAT_INVOICE';
}

/**
 * Never promotes an existing/unverified transaction into a BIR official invoice unless it
 * explicitly holds a verified BIR invoice snapshot and serial number generated at sale time.
 */
export function resolveTransactionDocumentMode(tx: PosTransaction): ReceiptDocumentMode {
  if (
    (tx.documentMode === 'VAT_INVOICE' || tx.documentMode === 'NON_VAT_INVOICE') &&
    Boolean(tx.officialInvoiceNo) &&
    Boolean(tx.birSnapshot)
  ) {
    return tx.documentMode;
  }
  return 'TRANSACTION_SLIP';
}

export function getTaxClassificationForStatus(
  status: BirInvoiceSettings['status']
): TaxClassification {
  if (status === 'VAT Registered') return 'VAT';
  if (status === 'Non-VAT Registered') return 'Non-VAT';
  return 'Unverified';
}

export function formatOfficialSerial(
  serialNumber: number,
  serialStart: string
): string {
  const padWidth = Math.max(6, serialStart.trim().length);
  return String(Math.max(1, serialNumber)).padStart(padWidth, '0');
}

export function validateBirSettings(bir: BirInvoiceSettings): string | null {
  return birSettingsIssue(bir)?.message ?? null;
}

export function birSettingsIssue(bir: BirInvoiceSettings) {
  if (bir.status === 'Unverified') {
    return null;
  }

  if (!bir.authorizationVerified) {
    return { field: 'verified', message: 'Official BIR invoice mode requires confirming that registration details and BIR authorization (ATP) are verified.' };
  }

  if (!bir.registeredBusinessName.trim()) {
    return { field: 'biz', message: 'Registered business name is required before enabling BIR invoice mode.' };
  }
  if (!bir.registeredAddress.trim()) {
    return { field: 'addr', message: 'Registered business address is required before enabling BIR invoice mode.' };
  }
  if (!bir.tin.trim()) {
    return { field: 'tin', message: 'TIN is required before enabling BIR invoice mode.' };
  }
  if (!bir.branchCode.trim()) {
    return { field: 'branch', message: 'Branch code is required before enabling BIR invoice mode.' };
  }
  if (!bir.atpNumber.trim()) {
    return { field: 'atp', message: 'ATP or BIR invoice authorization reference is required.' };
  }
  if (!bir.serialStart.trim() || !bir.serialEnd.trim()) {
    return { field: !bir.serialStart.trim() ? 'start' : 'end', message: 'Approved invoice serial number range (start and end) is required.' };
  }

  const startNum = Number(bir.serialStart.trim());
  const endNum = Number(bir.serialEnd.trim());
  if (!Number.isFinite(startNum) || !Number.isFinite(endNum) || startNum <= 0 || endNum < startNum) {
    return { field: !Number.isFinite(startNum) || startNum <= 0 ? 'start' : 'end', message: 'Invoice serial range must contain valid ascending positive numbers.' };
  }

  if (!Number.isFinite(bir.nextSerialNumber) || bir.nextSerialNumber < startNum || bir.nextSerialNumber > endNum) {
    return { field: 'next', message: `Next invoice serial number must be between ${bir.serialStart} and ${bir.serialEnd}.` };
  }

  return null;
}

export interface VatBreakdown {
  vatableSales: number;
  vatAmount: number;
  vatExemptSales: number;
  zeroRatedSales: number;
}

/**
 * Only invoked for transactions issued under a verified VAT Registered configuration.
 */
export function computeVatBreakdown(tx: PosTransaction, vatRatePercent = 12): VatBreakdown {
  if (tx.taxAmount <= 0 || vatRatePercent <= 0) {
    // Inclusive fallback only when taxRatePercent > 0, else 0 tax
    const vatable = roundCurrency(tx.subtotal);
    const vat = roundCurrency(tx.taxAmount);
    return {
      vatableSales: vatable,
      vatAmount: vat,
      vatExemptSales: 0,
      zeroRatedSales: 0,
    };
  }
  return {
    vatableSales: roundCurrency(tx.subtotal),
    vatAmount: roundCurrency(tx.taxAmount),
    vatExemptSales: 0,
    zeroRatedSales: 0,
  };
}
