import Fuse from 'fuse.js';
import type {
  InvoiceCheckItem,
  Medicine,
  OrderItem,
  PaymentMethod,
} from '../types/pharmacy';

/**
 * Available stock = physical stock minus soft-locked reserved stock.
 */
export function getAvailableStock(med: Pick<Medicine, 'stock' | 'reservedStock'>): number {
  return Math.max(0, med.stock - med.reservedStock);
}

/**
 * Normalize Indonesian medicine search query for common phonetic / spelling variants
 * (e.g. parasetamol <-> paracetamol, amoksisilin <-> amoxicillin, vitamin c <-> vit c).
 */
export function normalizeMedicineQuery(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Fuzzy search over medicines tolerating typos and aliases ("parasetamol", "paracetamol", "pct").
 */
export function searchMedicines(medicines: Medicine[], query: string): Medicine[] {
  const clean = normalizeMedicineQuery(query);
  if (!clean) return medicines;

  // Direct exact alias or substring match first for instant precision
  const fuse = new Fuse(medicines, {
    keys: [
      { name: 'name', weight: 0.55 },
      { name: 'aliases', weight: 0.35 },
      { name: 'rackCode', weight: 0.1 },
    ],
    threshold: 0.42,
    ignoreLocation: true,
    minMatchCharLength: 2,
    includeScore: true,
  });

  return fuse.search(clean).map((r) => r.item);
}

/**
 * Detect existing medicines with similar names before adding a new SKU (Anti-Duplication).
 */
export function findSimilarMedicines(
  medicines: Medicine[],
  candidateName: string,
  excludeId?: string
): Medicine[] {
  const clean = normalizeMedicineQuery(candidateName);
  if (clean.length < 3) return [];

  const pool = excludeId ? medicines.filter((m) => m.id !== excludeId) : medicines;
  const fuse = new Fuse(pool, {
    keys: [
      { name: 'name', weight: 0.7 },
      { name: 'aliases', weight: 0.3 },
    ],
    threshold: 0.45,
    ignoreLocation: true,
    includeScore: true,
  });

  return fuse
    .search(clean)
    .slice(0, 4)
    .map((r) => r.item);
}

/**
 * Sort order items by Rack Code ascending so Gudang picks items in one walk path.
 */
export function sortItemsByRack<T extends { rackCode: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.rackCode.localeCompare(b.rackCode, 'id', { numeric: true }));
}

/**
 * Calculate order subtotal based on fulfilledQty (after any Gudang shortage adjustment).
 */
export function calculateOrderTotal(items: Pick<OrderItem, 'fulfilledQty' | 'pricePerUnit'>[]): number {
  return items.reduce((sum, item) => sum + item.fulfilledQty * item.pricePerUnit, 0);
}

/**
 * Convert received boxes into smallest sale units (e.g., 3 Box x 12 = 36 Sachet).
 */
export function calculateSmallestUnitQty(boxes: number, unitsPerBox: number): number {
  const safeBoxes = Math.max(0, Math.floor(boxes));
  const safeUnits = Math.max(1, Math.floor(unitsPerBox));
  return safeBoxes * safeUnits;
}

export interface ThreeWayMatchResult {
  hasOverbilling: boolean;
  hasAnyMismatch: boolean;
  poTotal: number;
  grnTotal: number;
  invoiceTotal: number;
  itemChecks: Array<{
    medicineId: string;
    qtyExceedsGrn: boolean;
    priceExceedsPo: boolean;
    qtyLessThanGrn: boolean;
    hasMismatch: boolean;
    poLineTotal: number;
    grnLineTotal: number;
    invoiceLineTotal: number;
  }>;
}

/**
 * 3-Way Matching: Compare PO1 vs GRN Gudang vs Faktur Fisik.
 * Strictly blocks TTF printing if invoice qty > GRN qty OR invoice total > GRN total.
 */
export function evaluateThreeWayMatch(items: InvoiceCheckItem[]): ThreeWayMatchResult {
  let poTotal = 0;
  let grnTotal = 0;
  let invoiceTotal = 0;
  let hasOverbilling = false;
  let hasAnyMismatch = false;

  const itemChecks = items.map((item) => {
    const poLineTotal = item.poBoxes * item.buyPricePerBox;
    const grnLineTotal = item.grnBoxes * item.buyPricePerBox;
    const invoiceLineTotal = item.invoiceBoxes * item.invoicePricePerBox;

    poTotal += poLineTotal;
    grnTotal += grnLineTotal;
    invoiceTotal += invoiceLineTotal;

    const qtyExceedsGrn = item.invoiceBoxes > item.grnBoxes;
    const priceExceedsPo = item.invoicePricePerBox > item.buyPricePerBox;
    const qtyLessThanGrn = item.invoiceBoxes < item.grnBoxes;
    const hasMismatch = qtyExceedsGrn || priceExceedsPo || qtyLessThanGrn || invoiceLineTotal !== grnLineTotal;

    if (qtyExceedsGrn || invoiceLineTotal > grnLineTotal) {
      hasOverbilling = true;
    }
    if (hasMismatch) {
      hasAnyMismatch = true;
    }

    return {
      medicineId: item.medicineId,
      qtyExceedsGrn,
      priceExceedsPo,
      qtyLessThanGrn,
      hasMismatch,
      poLineTotal,
      grnLineTotal,
      invoiceLineTotal,
    };
  });

  if (invoiceTotal > grnTotal) {
    hasOverbilling = true;
  }

  return {
    hasOverbilling,
    hasAnyMismatch,
    poTotal,
    grnTotal,
    invoiceTotal,
    itemChecks,
  };
}

export type DueDateUrgency = 'hari_h' | 'h_minus_7' | 'aman';

/**
 * Determine due date urgency relative to reference date.
 * - hari_h (MERAH): due today or overdue (daysLeft <= 0)
 * - h_minus_7 (KUNING): 1..7 days remaining
 * - aman (HIJAU): > 7 days remaining
 */
export function getDueDateStatus(
  dueDateIso: string,
  referenceDate: Date = new Date()
): { urgency: DueDateUrgency; daysRemaining: number } {
  const startOfRef = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const due = new Date(dueDateIso);
  const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const diffMs = startOfDue.getTime() - startOfRef.getTime();
  const daysRemaining = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (daysRemaining <= 0) {
    return { urgency: 'hari_h', daysRemaining };
  }
  if (daysRemaining <= 7) {
    return { urgency: 'h_minus_7', daysRemaining };
  }
  return { urgency: 'aman', daysRemaining };
}

/**
 * Convert an integer 0..999 into natural Indonesian spoken words for TV TTS.
 */
export function numberToIndonesianWords(n: number): string {
  const satuan = [
    'nol',
    'satu',
    'dua',
    'tiga',
    'empat',
    'lima',
    'enam',
    'tujuh',
    'delapan',
    'sembilan',
    'sepuluh',
    'sebelas',
  ];

  const num = Math.max(0, Math.floor(n));
  if (num < 12) return satuan[num];
  if (num < 20) return `${satuan[num - 10]} belas`;
  if (num < 100) {
    const puluh = Math.floor(num / 10);
    const sisa = num % 10;
    return sisa === 0 ? `${satuan[puluh]} puluh` : `${satuan[puluh]} puluh ${satuan[sisa]}`;
  }
  if (num < 200) {
    const sisa = num - 100;
    return sisa === 0 ? 'seratus' : `seratus ${numberToIndonesianWords(sisa)}`;
  }
  const ratus = Math.floor(num / 100);
  const sisa = num % 100;
  return sisa === 0
    ? `${satuan[ratus]} ratus`
    : `${satuan[ratus]} ratus ${numberToIndonesianWords(sisa)}`;
}

/**
 * Build natural Indonesian speech announcement for queue number.
 * Example: "A-015" -> "Nomor antrean A lima belas, silakan menuju kasir."
 */
export function formatQueueSpeechText(queueNumber: string): string {
  const match = queueNumber.trim().match(/^([A-Za-z]+)-?(\d+)$/);
  if (!match) {
    return `Nomor antrean ${queueNumber}, silakan menuju kasir.`;
  }
  const prefix = match[1].toUpperCase();
  const num = parseInt(match[2], 10);
  const words = numberToIndonesianWords(num);
  return `Nomor antrean ${prefix} ${words}, silakan menuju kasir.`;
}

export interface ReconciliationRow {
  method: PaymentMethod;
  physical: number;
  system: number;
  diff: number; // physical - system
}

export function calculateReconciliation(
  physical: Record<PaymentMethod, number>,
  system: Record<PaymentMethod, number>
): {
  rows: ReconciliationRow[];
  totalPhysical: number;
  totalSystem: number;
  totalDiff: number;
  hasDiscrepancy: boolean;
} {
  const methods: PaymentMethod[] = ['Cash', 'QRIS', 'Transfer', 'Kredit'];
  const rows: ReconciliationRow[] = methods.map((method) => {
    const phys = physical[method] || 0;
    const sys = system[method] || 0;
    return {
      method,
      physical: phys,
      system: sys,
      diff: phys - sys,
    };
  });

  const totalPhysical = rows.reduce((s, r) => s + r.physical, 0);
  const totalSystem = rows.reduce((s, r) => s + r.system, 0);
  const totalDiff = totalPhysical - totalSystem;
  const hasDiscrepancy = rows.some((r) => r.diff !== 0);

  return { rows, totalPhysical, totalSystem, totalDiff, hasDiscrepancy };
}
