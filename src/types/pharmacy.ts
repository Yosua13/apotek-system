export type RoleId =
  | 'apoteker'
  | 'pencatatan'
  | 'gudang'
  | 'kasir-onsite'
  | 'kasir-delivery'
  | 'kurir'
  | 'pembelian'
  | 'hutang'
  | 'admin-uang';

export type SaleUnit = 'Strip' | 'Sachet' | 'Botol' | 'Tube';

export type PackagingStyle = 'box-strip' | 'sachet' | 'botol' | 'tube' | 'box-tablet';

export interface Medicine {
  id: string;
  /** Standardized format: "[Nama] [Dosis] - [Pabrik]" */
  name: string;
  aliases: string[];
  rackCode: string; // e.g., "RAK B-04"
  saleUnit: SaleUnit;
  stock: number; // Total physical stock in smallest sale unit
  reservedStock: number; // Soft-locked stock currently in pending orders
  minStock: number;
  unitsPerBox: number; // Conversion factor: 1 Box = N saleUnits
  pricePerUnit: number; // Retail price per saleUnit (IDR)
  buyPricePerBox: number; // Supplier purchase price per Box (IDR)
  defaultSupplierId: string;
  packagingStyle: PackagingStyle;
  accentHex: string; // Visual color of medicine box/bottle packaging
  customPhotoUrl?: string; // Optional user-uploaded photo data URL
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  termDays: 30 | 45;
}

export interface Courier {
  id: string;
  name: string;
  phone: string;
}

export type OrderChannel = 'onsite' | 'delivery';

export type OrderStatus =
  | 'menunggu_gudang'
  | 'siap_bayar'
  | 'siap_antar'
  | 'sedang_diantar'
  | 'terkirim'
  | 'selesai'
  | 'dibatalkan';

export type PaymentMethod = 'Cash' | 'QRIS' | 'Transfer' | 'Kredit';
export type DeliveryPaymentType = 'COD' | 'Transfer';

export interface OrderItem {
  medicineId: string;
  medicineName: string;
  rackCode: string;
  saleUnit: SaleUnit;
  requestedQty: number;
  fulfilledQty: number; // Updated by Gudang if short/damaged
  pricePerUnit: number;
  picked: boolean;
  shortageNote?: string;
}

export interface Order {
  id: string;
  queueNumber: string; // Onsite: "A-015", Delivery: "D-004"
  channel: OrderChannel;
  status: OrderStatus;
  createdAt: string;
  readyAt?: string;
  paidAt?: string;
  items: OrderItem[];
  warehouseNote?: string;
  // Payment info
  paymentMethod?: PaymentMethod;
  // Delivery fields
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  deliveryPaymentType?: DeliveryPaymentType;
  courierId?: string;
  courierName?: string;
  claimedAt?: string;
  deliveredAt?: string;
  proofPhotoUrl?: string;
  codSettled?: boolean;
  codSettledAt?: string;
}

export interface DefektaItem {
  medicineId: string;
  medicineName: string;
  currentStock: number;
  minStock: number;
  suggestedBoxes: number;
  supplierId: string;
}

export type DefektaStatus = 'menunggu_persetujuan' | 'disetujui' | 'revisi';

export interface DefektaBatch {
  id: string;
  createdAt: string;
  status: DefektaStatus;
  note?: string;
  items: DefektaItem[];
}

export interface POItem {
  medicineId: string;
  medicineName: string;
  rackCode: string;
  saleUnit: SaleUnit;
  orderedBoxes: number;
  unitsPerBox: number;
  buyPricePerBox: number;
  memo?: string;
}

export type POStatus = 'draft_po2' | 'diterbitkan' | 'diterima_parsial' | 'diterima_penuh';

export interface PurchaseOrder {
  id: string;
  poNumber: string; // e.g., "PO1-2026-001" or "PO2-2026-001"
  type: 'PO1' | 'PO2';
  parentPoNumber?: string;
  supplierId: string;
  supplierName: string;
  createdAt: string;
  status: POStatus;
  warehouseMemo?: string;
  items: POItem[];
}

export interface GRNItem {
  medicineId: string;
  medicineName: string;
  rackCode: string;
  saleUnit: SaleUnit;
  orderedBoxes: number;
  receivedBoxes: number;
  unitsPerBoxUsed: number;
  addedUnits: number; // receivedBoxes * unitsPerBoxUsed
  buyPricePerBox: number;
  shortageMemo?: string;
}

export interface GRNRecord {
  id: string;
  grnNumber: string; // e.g., "GRN-2026-001"
  poId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  receivedAt: string;
  items: GRNItem[];
  generatedPo2Number?: string;
}

export interface InvoiceCheckItem {
  medicineId: string;
  medicineName: string;
  poBoxes: number;
  grnBoxes: number;
  invoiceBoxes: number;
  buyPricePerBox: number;
  invoicePricePerBox: number;
}

export type DebtStatus = 'draft_hutang' | 'ttf_terbit' | 'lunas';

export interface PayableDebt {
  id: string;
  grnId: string;
  grnNumber: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  termDays: 30 | 45;
  grnDate: string; // ISO string
  dueDate: string; // ISO string
  grnTotalAmount: number;
  status: DebtStatus;
  invoiceNumber?: string;
  ttfNumber?: string;
  ttfPrintedAt?: string;
  items: InvoiceCheckItem[];
}

export interface BlindClosingEntry {
  id: string;
  cashierRole: 'kasir-onsite' | 'kasir-delivery';
  cashierLabel: string;
  submittedAt: string;
  physicalAmounts: Record<PaymentMethod, number>;
  systemAmounts: Record<PaymentMethod, number>;
  pendingCodWarning?: boolean;
  approved: boolean;
  approvedAt?: string;
}

export interface VoidLog {
  id: string;
  timestamp: string;
  queueNumber: string;
  actor: string;
  reason: string;
  amount: number;
  paymentMethod: PaymentMethod;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
}
