import type { Branch, BranchOption, StockTransfer } from './branches';
import type {
  InventoryWarningItem,
  StoreActivityItem,
  TransactionRecord,
} from './dashboard';

export type ProductCategory = string;
export type SellingType = 'Retail' | 'Wholesale';
export type TransactionSellingMode = SellingType | 'Mixed';
export type PricingTier = SellingType;
export type PaymentMethod = TransactionRecord['paymentMethod'];

export type ArchiveKind = 'products' | 'customers' | 'suppliers' | 'users';

interface Archivable {
  archivedAt?: string;
}

export interface Product extends Archivable {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  category: ProductCategory;
  subcategory?: string;
  // Legacy *Kg fields store quantities in the product's base retail unit.
  baseUnit: string;
  retailUnit: string;
  wholesaleUnit: string;
  packSize: string;
  // Linked rice SKUs count sealed packs or sacks, independent of loose kg.
  looseRiceId?: string;
  netWeightKg?: number;
  unitCost?: number;
  sackWeightKg: number;
  retailPrice: number;
  wholesalePrice: number;
  stockKg: number;
  reorderPointKg: number;
  supplierId: string;
  warehouseBin: string;
  active: boolean;
  soldKgToday: number;
  revenueToday: number;
}

export interface StockMovement {
  operation?: string;
  referenceId?: string;
  createdAt?: string;
  branchId?: string;
  id: string;
  productId: string;
  sku: string;
  productName: string;
  type: 'Sale' | 'Restock' | 'Adjustment' | 'Return';
  quantityDelta: number;
  unit: string;
  sourceQuantity?: number;
  sourceUnit?: string;
  previousStock: number;
  newStock: number;
  reason: string;
  actor: string;
  timestamp: string;
}

export interface PurchaseOrderLine {
  productId: string;
  sku: string;
  productName: string;
  wholesaleUnit?: string;
  capacity?: number;
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  branchId?: string;
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  status: 'Pending' | 'Partial' | 'Received';
  orderDate: string;
  expectedDate: string;
  lines: PurchaseOrderLine[];
  totalCost: number;
  notes?: string;
}

export interface Supplier extends Archivable {
  id: string;
  name: string;
  specialty: 'Rice Mills' | 'Food Manufacturers' | 'Agri Distributors';
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  leadTimeDays: number;
  status: 'Active' | 'Inactive';
}

export interface Customer extends Archivable {
  id: string;
  name: string;
  type: 'Walk-in' | 'Wholesale' | 'Farm Account';
  phone: string;
  email: string;
  address: string;
  creditLimit: number;
  creditBalance: number;
  totalSpent: number;
  ordersCount: number;
  lastOrderDate: string;
}

export interface PosTransactionLine {
  productId: string;
  sku: string;
  productName: string;
  packSize: string;
  sellingType: SellingType;
  sellingUnit: string;
  conversionFactorKg: number;
  baseUnit?: string;
  weightKg: number;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export type ReceiptDocumentMode = 'TRANSACTION_SLIP' | 'VAT_INVOICE' | 'NON_VAT_INVOICE';
export type ThermalPaperSize = '80mm' | '58mm';
export type BirRegistrationStatus = 'Unverified' | 'VAT Registered' | 'Non-VAT Registered';
export type TaxClassification = 'Unverified' | 'VAT' | 'Non-VAT';

export interface BirInvoiceSettings {
  status: BirRegistrationStatus;
  authorizationVerified: boolean;
  registeredBusinessName: string;
  tradeName: string;
  registeredAddress: string;
  tin: string;
  branchCode: string;
  taxClassification: TaxClassification;
  atpNumber: string;
  atpDateIssued: string;
  serialStart: string;
  serialEnd: string;
  nextSerialNumber: number;
}

export interface BirInvoiceSnapshot {
  status: Exclude<BirRegistrationStatus, 'Unverified'>;
  businessName: string;
  tradeName?: string;
  registeredAddress: string;
  tin: string;
  branchCode: string;
  taxClassification: Exclude<TaxClassification, 'Unverified'>;
  atpNumber: string;
  atpDateIssued?: string;
  serialRange: string;
}

export interface PosTransaction extends TransactionRecord {
  customerId: string;
  cashier: string;
  cashierId?: string;
  shiftId?: string;
  returns?: { quantities: number[]; amount: number; at: string; shiftId?: string }[];
  voided?: boolean;
  refundedAt?: string;
  refundShiftId?: string;
  registerId: string;
  pricingTier: TransactionSellingMode;
  transactionDate?: string;
  soldAt?: string;
  branchId?: string;
  branchName?: string;
  discountAmount?: number;
  subtotal: number;
  taxAmount: number;
  amountTendered: number;
  changeDue: number;
  documentMode?: ReceiptDocumentMode;
  officialInvoiceNo?: string;
  birSnapshot?: BirInvoiceSnapshot;
  lines: PosTransactionLine[];
}

export type StaffRole = 'Owner' | 'Branch Manager' | 'Cashier';

export interface StaffUser extends Archivable {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: StaffRole;
  pausedBranchIds?: string[];
  assignedRegister: string;
  status: 'Active' | 'Inactive';
  lastActive: string;
}

export interface StoreSettings {
  storeName: string;
  branchName: string;
  storeAddress: string;
  storeContact: string;
  registerId: string;
  taxRatePercent: number;
  dailySalesTarget: number;
  defaultReorderPoint: number;
  receiptFooter: string;
  defaultPaperSize: ThermalPaperSize;
  autoSyncOffline: boolean;
  lowStockAlertsEnabled: boolean;
  bir: BirInvoiceSettings;
}

export interface RegisterShift {
  branchId?: string;
  id: string;
  userId: string;
  name: string;
  register: string;
  opened: string;
  opening: number;
  cash: number;
  closed?: string;
  counted?: number;
  variance?: number;
}

export interface PosStoreState {
  receiptFloor?: number;
  orderFloor?: number;
  branchId?: string;
  branchOptions?: BranchOption[];
  branches?: Branch[];
  transfers?: StockTransfer[];
  shifts?: RegisterShift[];
  audit?: { at: string; actor: string; action: string; detail: string }[];
  products: Product[];
  stockMovements: StockMovement[];
  purchaseOrders: PurchaseOrder[];
  suppliers: Supplier[];
  customers: Customer[];
  transactions: PosTransaction[];
  users: StaffUser[];
  settings: StoreSettings;
  warnings: InventoryWarningItem[];
  activities: StoreActivityItem[];
  baselineRevenueOffset: number;
  baselineTransactionsOffset: number;
  baselineWeightOffsetKg: number;
}
