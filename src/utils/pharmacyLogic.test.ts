import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotal,
  calculateReconciliation,
  calculateSmallestUnitQty,
  evaluateThreeWayMatch,
  findSimilarMedicines,
  formatQueueSpeechText,
  getAvailableStock,
  getDueDateStatus,
  searchMedicines,
  sortItemsByRack,
} from './pharmacyLogic';
import type { Medicine } from '../types/pharmacy';

const sampleMeds: Medicine[] = [
  {
    id: 'med-1',
    name: 'Paracetamol 500mg - Kimia Farma',
    aliases: ['parasetamol', 'pct', 'panadol generik'],
    rackCode: 'RAK B-04',
    saleUnit: 'Strip',
    stock: 48,
    reservedStock: 6,
    minStock: 15,
    unitsPerBox: 10,
    pricePerUnit: 5500,
    buyPricePerBox: 42000,
    defaultSupplierId: 'sup-1',
    packagingStyle: 'box-strip',
    accentHex: '#1D4ED8',
  },
  {
    id: 'med-2',
    name: 'Tolak Angin Cair 15ml - Sido Muncul',
    aliases: ['tolak angin', 'masuk angin', 'jamu kuning'],
    rackCode: 'RAK A-02',
    saleUnit: 'Sachet',
    stock: 10,
    reservedStock: 2,
    minStock: 24,
    unitsPerBox: 12,
    pricePerUnit: 4500,
    buyPricePerBox: 44000,
    defaultSupplierId: 'sup-2',
    packagingStyle: 'sachet',
    accentHex: '#B45309',
  },
  {
    id: 'med-3',
    name: 'Amoxicillin 500mg - Hexpharm',
    aliases: ['amox', 'amoksisilin', 'antibiotik'],
    rackCode: 'RAK C-01',
    saleUnit: 'Strip',
    stock: 30,
    reservedStock: 0,
    minStock: 10,
    unitsPerBox: 10,
    pricePerUnit: 9000,
    buyPricePerBox: 68000,
    defaultSupplierId: 'sup-1',
    packagingStyle: 'box-strip',
    accentHex: '#15803D',
  },
];

test('fuzzy search finds the same medicine via typo, spelling variant, and alias', () => {
  const r1 = searchMedicines(sampleMeds, 'parasetamol');
  const r2 = searchMedicines(sampleMeds, 'paracetamol');
  const r3 = searchMedicines(sampleMeds, 'pct');
  assert.equal(r1[0]?.id, 'med-1');
  assert.equal(r2[0]?.id, 'med-1');
  assert.equal(r3[0]?.id, 'med-1');
});

test('similarity detection warns when adding near-duplicate medicine name', () => {
  const similar = findSimilarMedicines(sampleMeds, 'Parasetamol 500mg Kimia Farma');
  assert.ok(similar.length >= 1);
  assert.equal(similar[0].id, 'med-1');
});

test('available stock subtracts soft-locked reserved stock and never drops below zero', () => {
  assert.equal(getAvailableStock({ stock: 48, reservedStock: 6 }), 42);
  assert.equal(getAvailableStock({ stock: 2, reservedStock: 5 }), 0);
});

test('sortItemsByRack orders picking items cleanly by rack code', () => {
  const sorted = sortItemsByRack([
    { rackCode: 'RAK C-01', id: '3' },
    { rackCode: 'RAK A-02', id: '2' },
    { rackCode: 'RAK B-04', id: '1' },
  ]);
  assert.deepEqual(
    sorted.map((x) => x.rackCode),
    ['RAK A-02', 'RAK B-04', 'RAK C-01']
  );
});

test('box to smallest sale unit conversion calculates accurately', () => {
  assert.equal(calculateSmallestUnitQty(3, 12), 36);
  assert.equal(calculateSmallestUnitQty(3, 10), 30);
  assert.equal(calculateSmallestUnitQty(0, 12), 0);
});

test('calculateOrderTotal uses fulfilledQty after warehouse shortage adjustment', () => {
  const total = calculateOrderTotal([
    { fulfilledQty: 2, pricePerUnit: 5500 },
    { fulfilledQty: 0, pricePerUnit: 4500 },
  ]);
  assert.equal(total, 11000);
});

test('3-Way Matching blocks TTF when invoice quantity exceeds GRN physical receipt', () => {
  const mismatch = evaluateThreeWayMatch([
    {
      medicineId: 'med-2',
      medicineName: 'Tolak Angin Cair 15ml - Sido Muncul',
      poBoxes: 5,
      grnBoxes: 3,
      invoiceBoxes: 5, // Collector billing PO qty instead of GRN qty!
      buyPricePerBox: 44000,
      invoicePricePerBox: 44000,
    },
  ]);
  assert.equal(mismatch.hasOverbilling, true);
  assert.equal(mismatch.hasAnyMismatch, true);
  assert.equal(mismatch.grnTotal, 132000);
  assert.equal(mismatch.invoiceTotal, 220000);

  const matched = evaluateThreeWayMatch([
    {
      medicineId: 'med-2',
      medicineName: 'Tolak Angin Cair 15ml - Sido Muncul',
      poBoxes: 5,
      grnBoxes: 3,
      invoiceBoxes: 3,
      buyPricePerBox: 44000,
      invoicePricePerBox: 44000,
    },
  ]);
  assert.equal(matched.hasOverbilling, false);
  assert.equal(matched.hasAnyMismatch, false);
  assert.equal(matched.invoiceTotal, 132000);
});

test('due date status classifies Hari-H (red), H-7 (yellow), and Aman (green)', () => {
  const ref = new Date('2026-11-30T10:00:00Z');
  assert.equal(getDueDateStatus('2026-11-30T10:00:00Z', ref).urgency, 'hari_h');
  assert.equal(getDueDateStatus('2026-11-28T10:00:00Z', ref).urgency, 'hari_h');
  assert.equal(getDueDateStatus('2026-12-05T10:00:00Z', ref).urgency, 'h_minus_7');
  assert.equal(getDueDateStatus('2026-12-20T10:00:00Z', ref).urgency, 'aman');
});

test('formatQueueSpeechText generates natural Indonesian speech phrase', () => {
  assert.equal(
    formatQueueSpeechText('A-015'),
    'Nomor antrean A lima belas, silakan menuju kasir.'
  );
  assert.equal(
    formatQueueSpeechText('A-004'),
    'Nomor antrean A empat, silakan menuju kasir.'
  );
  assert.equal(
    formatQueueSpeechText('A-023'),
    'Nomor antrean A dua puluh tiga, silakan menuju kasir.'
  );
});

test('calculateReconciliation computes physical vs system differences per payment channel', () => {
  const res = calculateReconciliation(
    { Cash: 445000, QRIS: 150000, Transfer: 200000, Kredit: 50000 },
    { Cash: 450000, QRIS: 150000, Transfer: 200000, Kredit: 50000 }
  );
  assert.equal(res.hasDiscrepancy, true);
  assert.equal(res.totalDiff, -5000);
  const cashRow = res.rows.find((r) => r.method === 'Cash');
  assert.equal(cashRow?.diff, -5000);
});
