import { create } from 'zustand';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_BLIND_CLOSINGS,
  INITIAL_COURIERS,
  INITIAL_DEFEKTA_BATCHES,
  INITIAL_DEBTS,
  INITIAL_GRNS,
  INITIAL_MEDICINES,
  INITIAL_ORDERS,
  INITIAL_POS,
  INITIAL_SUPPLIERS,
  INITIAL_VOID_LOGS,
} from '../data/mock';
import type {
  AuditLog,
  BlindClosingEntry,
  Courier,
  DefektaBatch,
  DeliveryPaymentType,
  GRNItem,
  GRNRecord,
  Medicine,
  Order,
  OrderItem,
  PackagingStyle,
  PayableDebt,
  PaymentMethod,
  PurchaseOrder,
  RoleId,
  SaleUnit,
  Supplier,
  VoidLog,
} from '../types/pharmacy';
import { calculateOrderTotal, calculateSmallestUnitQty, sortItemsByRack } from '../utils/pharmacyLogic';

const STORAGE_KEY = 'apotek_digital_state_v1';
const CHANNEL_NAME = 'apotek_digital_sync_v1';

interface PersistedData {
  medicines: Medicine[];
  suppliers: Supplier[];
  couriers: Courier[];
  orders: Order[];
  nextOnsiteNum: number;
  nextDeliveryNum: number;
  defektaBatches: DefektaBatch[];
  purchaseOrders: PurchaseOrder[];
  grns: GRNRecord[];
  debts: PayableDebt[];
  blindClosings: BlindClosingEntry[];
  voidLogs: VoidLog[];
  auditLogs: AuditLog[];
  lastTvAnnouncement: {
    queueNumber: string;
    triggeredAt: number;
  } | null;
}

interface PharmacyState extends PersistedData {
  activeRole: RoleId | null;
  setActiveRole: (role: RoleId | null) => void;

  // 1) Pencatatan (Alur A)
  createOnsiteOrder: (cart: Array<{ medicineId: string; qty: number }>) => Order | null;

  // 2) Gudang
  togglePickItem: (orderId: string, medicineId: string) => void;
  adjustOrderItemShortage: (
    orderId: string,
    medicineId: string,
    newQty: number,
    reason: string
  ) => void;
  markOrderReady: (orderId: string) => Order | null;
  receivePOGoods: (payload: {
    poId: string;
    items: Array<{
      medicineId: string;
      receivedBoxes: number;
      unitsPerBoxUsed: number;
      saveAsNewStandard: boolean;
      shortageMemo?: string;
    }>;
  }) => { grn: GRNRecord; po2?: PurchaseOrder } | null;

  // 3) Kasir Onsite
  payOnsiteOrder: (orderId: string, method: PaymentMethod) => Order | null;
  cancelOrderAtCashier: (orderId: string, reason: string) => void;
  submitBlindClosing: (
    cashierRole: 'kasir-onsite' | 'kasir-delivery',
    physicalAmounts: Record<PaymentMethod, number>,
    pendingCodWarning?: boolean
  ) => BlindClosingEntry;

  // 4) Kasir Delivery
  createDeliveryOrder: (payload: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    deliveryPaymentType: DeliveryPaymentType;
    cart: Array<{ medicineId: string; qty: number }>;
  }) => Order | null;
  settleCourierCodOrders: (courierId: string, orderIds: string[]) => number;

  // 5) Kurir
  claimDeliveryOrder: (orderId: string, courierId: string) => Order | null;
  completeDeliveryOrder: (orderId: string, proofPhotoUrl: string) => Order | null;

  // 6) Apoteker / Admin Master
  addMedicine: (med: {
    name: string;
    aliases: string[];
    rackCode: string;
    saleUnit: SaleUnit;
    stock: number;
    minStock: number;
    unitsPerBox: number;
    pricePerUnit: number;
    buyPricePerBox: number;
    defaultSupplierId: string;
    packagingStyle: PackagingStyle;
    accentHex: string;
    customPhotoUrl?: string;
  }) => Medicine;
  updateMedicine: (
    id: string,
    patch: Partial<
      Pick<
        Medicine,
        | 'name'
        | 'aliases'
        | 'rackCode'
        | 'saleUnit'
        | 'minStock'
        | 'unitsPerBox'
        | 'pricePerUnit'
        | 'customPhotoUrl'
      >
    >
  ) => void;
  mergeMedicineAlias: (targetMedicineId: string, newAliasName: string, extraStock?: number) => void;
  approveDefektaBatch: (batchId: string) => void;
  reviseDefektaBatch: (batchId: string, note: string) => void;
  refreshAutoDefekta: () => DefektaBatch | null;

  // 7) Pembelian
  issuePOFromApprovedDefekta: (batchId: string, supplierOverrides?: Record<string, string>) => PurchaseOrder[];
  issueDraftPO2: (poId: string, newSupplierId: string) => PurchaseOrder | null;

  // 8) Hutang
  updateDebtInvoiceChecks: (
    debtId: string,
    updates: Array<{ medicineId: string; invoiceBoxes: number; invoicePricePerBox: number }>
  ) => void;
  issueTTF: (debtId: string, invoiceNumber: string) => PayableDebt | null;
  markDebtPaid: (debtId: string) => void;

  // 9) Admin Uang
  approveDailyReport: (closingIds: string[]) => void;

  // Reset demo data
  resetDemoData: () => void;
}

function getInitialData(): PersistedData {
  return {
    medicines: INITIAL_MEDICINES,
    suppliers: INITIAL_SUPPLIERS,
    couriers: INITIAL_COURIERS,
    orders: INITIAL_ORDERS,
    nextOnsiteNum: 16,
    nextDeliveryNum: 4,
    defektaBatches: INITIAL_DEFEKTA_BATCHES,
    purchaseOrders: INITIAL_POS,
    grns: INITIAL_GRNS,
    debts: INITIAL_DEBTS,
    blindClosings: INITIAL_BLIND_CLOSINGS,
    voidLogs: INITIAL_VOID_LOGS,
    auditLogs: INITIAL_AUDIT_LOGS,
    lastTvAnnouncement: null,
  };
}

function loadPersistedData(): PersistedData {
  if (typeof window === 'undefined') return getInitialData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialData();
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    return {
      ...getInitialData(),
      ...parsed,
    };
  } catch {
    return getInitialData();
  }
}

function extractPersisted(state: PharmacyState): PersistedData {
  return {
    medicines: state.medicines,
    suppliers: state.suppliers,
    couriers: state.couriers,
    orders: state.orders,
    nextOnsiteNum: state.nextOnsiteNum,
    nextDeliveryNum: state.nextDeliveryNum,
    defektaBatches: state.defektaBatches,
    purchaseOrders: state.purchaseOrders,
    grns: state.grns,
    debts: state.debts,
    blindClosings: state.blindClosings,
    voidLogs: state.voidLogs,
    auditLogs: state.auditLogs,
    lastTvAnnouncement: state.lastTvAnnouncement,
  };
}

let syncChannel: BroadcastChannel | null = null;
let isApplyingRemote = false;

function broadcastState(data: PersistedData) {
  if (typeof window === 'undefined' || isApplyingRemote) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors in private mode
  }
  try {
    if (!syncChannel && 'BroadcastChannel' in window) {
      syncChannel = new BroadcastChannel(CHANNEL_NAME);
    }
    syncChannel?.postMessage({ type: 'SYNC_STATE', payload: data });
  } catch {
    // Ignore BroadcastChannel issues
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export const usePharmacyStore = create<PharmacyState>((set, get) => {
  const initial = loadPersistedData();

  const commit = (updater: (state: PharmacyState) => Partial<PharmacyState>) => {
    set((state) => {
      const patch = updater(state);
      const next = { ...state, ...patch };
      broadcastState(extractPersisted(next));
      return patch;
    });
  };

  return {
    ...initial,
    activeRole: null,

    setActiveRole: (role) => set({ activeRole: role }),

    // 1) PENCATATAN
    createOnsiteOrder: (cart) => {
      if (cart.length === 0) return null;
      const state = get();
      const queueNumber = `A-${String(state.nextOnsiteNum).padStart(3, '0')}`;
      const orderItems: OrderItem[] = [];

      const updatedMeds = state.medicines.map((med) => {
        const entry = cart.find((c) => c.medicineId === med.id);
        if (!entry || entry.qty <= 0) return med;
        const available = Math.max(0, med.stock - med.reservedStock);
        const qty = Math.min(entry.qty, available);
        if (qty <= 0) return med;
        orderItems.push({
          medicineId: med.id,
          medicineName: med.name,
          rackCode: med.rackCode,
          saleUnit: med.saleUnit,
          requestedQty: qty,
          fulfilledQty: qty,
          pricePerUnit: med.pricePerUnit,
          picked: false,
        });
        return {
          ...med,
          reservedStock: med.reservedStock + qty,
        };
      });

      if (orderItems.length === 0) return null;

      const newOrder: Order = {
        id: makeId('ord'),
        queueNumber,
        channel: 'onsite',
        status: 'menunggu_gudang',
        createdAt: new Date().toISOString(),
        items: sortItemsByRack(orderItems),
      };

      commit((s) => ({
        medicines: updatedMeds,
        orders: [newOrder, ...s.orders],
        nextOnsiteNum: s.nextOnsiteNum + 1,
      }));

      return newOrder;
    },

    // 2) GUDANG
    togglePickItem: (orderId, medicineId) => {
      commit((s) => ({
        orders: s.orders.map((ord) =>
          ord.id !== orderId
            ? ord
            : {
                ...ord,
                items: ord.items.map((item) =>
                  item.medicineId === medicineId ? { ...item, picked: !item.picked } : item
                ),
              }
        ),
      }));
    },

    adjustOrderItemShortage: (orderId, medicineId, newQty, reason) => {
      const state = get();
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return;
      const item = order.items.find((i) => i.medicineId === medicineId);
      if (!item) return;

      const safeNewQty = Math.max(0, Math.min(newQty, item.requestedQty));
      const releasedQty = item.fulfilledQty - safeNewQty;

      const updatedMeds = state.medicines.map((med) => {
        if (med.id !== medicineId) return med;
        return {
          ...med,
          reservedStock: Math.max(0, med.reservedStock - releasedQty),
        };
      });

      const noteLine = `${item.medicineName}: dari ${item.requestedQty} menjadi ${safeNewQty} ${item.saleUnit} (${reason})`;

      const updatedOrders = state.orders.map((ord) => {
        if (ord.id !== orderId) return ord;
        const nextItems = ord.items.map((it) =>
          it.medicineId === medicineId
            ? {
                ...it,
                fulfilledQty: safeNewQty,
                shortageNote: reason,
                picked: true,
              }
            : it
        );
        const existingNotes = ord.warehouseNote ? `${ord.warehouseNote}; ` : '';
        return {
          ...ord,
          items: nextItems,
          warehouseNote: `${existingNotes}${noteLine}`,
        };
      });

      const voidEntry: VoidLog | null =
        releasedQty > 0
          ? {
              id: makeId('void'),
              timestamp: new Date().toISOString(),
              queueNumber: order.queueNumber,
              actor: 'Gudang (Koreksi Jumlah)',
              reason: noteLine,
              amount: releasedQty * item.pricePerUnit,
              paymentMethod: 'Cash',
            }
          : null;

      commit((s) => ({
        medicines: updatedMeds,
        orders: updatedOrders,
        voidLogs: voidEntry ? [voidEntry, ...s.voidLogs] : s.voidLogs,
      }));
    },

    markOrderReady: (orderId) => {
      const state = get();
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return null;

      const nextStatus = order.channel === 'onsite' ? 'siap_bayar' : 'siap_antar';
      const nowIso = new Date().toISOString();

      const updatedOrder: Order = {
        ...order,
        status: nextStatus,
        readyAt: nowIso,
        items: order.items.map((it) => ({ ...it, picked: true })),
      };

      commit((s) => ({
        orders: s.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
        lastTvAnnouncement:
          order.channel === 'onsite'
            ? { queueNumber: order.queueNumber, triggeredAt: Date.now() }
            : s.lastTvAnnouncement,
      }));

      return updatedOrder;
    },

    receivePOGoods: ({ poId, items }) => {
      const state = get();
      const po = state.purchaseOrders.find((p) => p.id === poId);
      if (!po) return null;

      const supplier = state.suppliers.find((s) => s.id === po.supplierId);
      const termDays: 30 | 45 = supplier?.termDays ?? 30;

      const grnItems: GRNItem[] = [];
      const shortagePO2Items: PurchaseOrder['items'] = [];
      const newAudits: AuditLog[] = [];

      const updatedMeds = state.medicines.map((med) => {
        const poItem = po.items.find((pi) => pi.medicineId === med.id);
        const input = items.find((i) => i.medicineId === med.id);
        if (!poItem || !input) return med;

        const receivedBoxes = Math.max(0, Math.min(input.receivedBoxes, poItem.orderedBoxes));
        const unitsPerBoxUsed = Math.max(1, Math.floor(input.unitsPerBoxUsed));
        const addedUnits = calculateSmallestUnitQty(receivedBoxes, unitsPerBoxUsed);

        grnItems.push({
          medicineId: med.id,
          medicineName: med.name,
          rackCode: med.rackCode,
          saleUnit: med.saleUnit,
          orderedBoxes: poItem.orderedBoxes,
          receivedBoxes,
          unitsPerBoxUsed,
          addedUnits,
          buyPricePerBox: poItem.buyPricePerBox,
          shortageMemo: input.shortageMemo,
        });

        const shortageBoxes = poItem.orderedBoxes - receivedBoxes;
        if (shortageBoxes > 0) {
          shortagePO2Items.push({
            medicineId: med.id,
            medicineName: med.name,
            rackCode: med.rackCode,
            saleUnit: med.saleUnit,
            orderedBoxes: shortageBoxes,
            unitsPerBox: unitsPerBoxUsed,
            buyPricePerBox: poItem.buyPricePerBox,
            memo: input.shortageMemo || `Kekurangan ${shortageBoxes} box dari ${po.poNumber}`,
          });
        }

        if (unitsPerBoxUsed !== med.unitsPerBox) {
          newAudits.push({
            id: makeId('aud'),
            timestamp: new Date().toISOString(),
            actor: 'Staf Gudang',
            action: input.saveAsNewStandard
              ? 'Ubah Standar Konversi Box'
              : 'Koreksi Konversi Sekali Pakai',
            detail: `${med.name}: 1 Box diubah dari ${med.unitsPerBox} menjadi ${unitsPerBoxUsed} ${med.saleUnit}.`,
          });
        }

        return {
          ...med,
          stock: med.stock + addedUnits,
          unitsPerBox: input.saveAsNewStandard ? unitsPerBoxUsed : med.unitsPerBox,
        };
      });

      const grnNumber = `GRN-2026-${String(state.grns.length + 1).padStart(3, '0')}`;
      let generatedPo2: PurchaseOrder | undefined;

      if (shortagePO2Items.length > 0) {
        const alternateSupplier =
          state.suppliers.find((s) => s.id !== po.supplierId) ?? state.suppliers[0];
        const po2Count = state.purchaseOrders.filter((p) => p.type === 'PO2').length + 1;
        const po2Number = `PO2-2026-${String(po2Count).padStart(3, '0')}`;

        const combinedMemo = shortagePO2Items
          .map((it) => `${it.medicineName} kurang ${it.orderedBoxes} Box${it.memo ? ` (${it.memo})` : ''}`)
          .join('; ');

        generatedPo2 = {
          id: makeId('po2'),
          poNumber: po2Number,
          type: 'PO2',
          parentPoNumber: po.poNumber,
          supplierId: alternateSupplier.id,
          supplierName: alternateSupplier.name,
          createdAt: new Date().toISOString(),
          status: 'draft_po2',
          warehouseMemo: combinedMemo,
          items: shortagePO2Items,
        };
      }

      const nowIso = new Date().toISOString();
      const newGrn: GRNRecord = {
        id: makeId('grn'),
        grnNumber,
        poId: po.id,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        receivedAt: nowIso,
        items: grnItems,
        generatedPo2Number: generatedPo2?.poNumber,
      };

      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + termDays);

      const grnTotalAmount = grnItems.reduce(
        (sum, it) => sum + it.receivedBoxes * it.buyPricePerBox,
        0
      );

      // Create automatic Draft Debt strictly based on GRN physical receipt
      const newDebt: PayableDebt = {
        id: makeId('debt'),
        grnId: newGrn.id,
        grnNumber,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        termDays,
        grnDate: nowIso,
        dueDate: dueDate.toISOString(),
        grnTotalAmount,
        status: 'draft_hutang',
        items: grnItems.map((gi) => ({
          medicineId: gi.medicineId,
          medicineName: gi.medicineName,
          poBoxes: gi.orderedBoxes,
          grnBoxes: gi.receivedBoxes,
          // Pre-fill invoice with GRN qty so user can adjust to test matching or overbilling
          invoiceBoxes: gi.receivedBoxes,
          buyPricePerBox: gi.buyPricePerBox,
          invoicePricePerBox: gi.buyPricePerBox,
        })),
      };

      const nextPoStatus: PurchaseOrder['status'] =
        shortagePO2Items.length > 0 ? 'diterima_parsial' : 'diterima_penuh';

      commit((s) => ({
        medicines: updatedMeds,
        purchaseOrders: [
          ...(generatedPo2 ? [generatedPo2] : []),
          ...s.purchaseOrders.map((p) => (p.id === po.id ? { ...p, status: nextPoStatus } : p)),
        ],
        grns: [newGrn, ...s.grns],
        debts: [newDebt, ...s.debts],
        auditLogs: [...newAudits, ...s.auditLogs],
      }));

      return { grn: newGrn, po2: generatedPo2 };
    },

    // 3) KASIR ONSITE
    payOnsiteOrder: (orderId, method) => {
      const state = get();
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return null;

      // Hard deduct physical stock AND release soft lock
      const updatedMeds = state.medicines.map((med) => {
        const item = order.items.find((i) => i.medicineId === med.id);
        if (!item || item.fulfilledQty <= 0) return med;
        return {
          ...med,
          stock: Math.max(0, med.stock - item.fulfilledQty),
          reservedStock: Math.max(0, med.reservedStock - item.fulfilledQty),
        };
      });

      const paidOrder: Order = {
        ...order,
        status: 'selesai',
        paymentMethod: method,
        paidAt: new Date().toISOString(),
      };

      commit((s) => ({
        medicines: updatedMeds,
        orders: s.orders.map((o) => (o.id === orderId ? paidOrder : o)),
      }));

      return paidOrder;
    },

    cancelOrderAtCashier: (orderId, reason) => {
      const state = get();
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return;

      // Release soft-locked stock
      const updatedMeds = state.medicines.map((med) => {
        const item = order.items.find((i) => i.medicineId === med.id);
        if (!item || item.fulfilledQty <= 0) return med;
        return {
          ...med,
          reservedStock: Math.max(0, med.reservedStock - item.fulfilledQty),
        };
      });

      const total = calculateOrderTotal(order.items);
      const voidEntry: VoidLog = {
        id: makeId('void'),
        timestamp: new Date().toISOString(),
        queueNumber: order.queueNumber,
        actor: order.channel === 'onsite' ? 'Kasir Onsite' : 'Kasir Delivery',
        reason,
        amount: total,
        paymentMethod: 'Cash',
      };

      commit((s) => ({
        medicines: updatedMeds,
        orders: s.orders.map((o) =>
          o.id === orderId ? { ...o, status: 'dibatalkan' } : o
        ),
        voidLogs: [voidEntry, ...s.voidLogs],
      }));
    },

    submitBlindClosing: (cashierRole, physicalAmounts, pendingCodWarning) => {
      const state = get();
      const systemAmounts: Record<PaymentMethod, number> = {
        Cash: 0,
        QRIS: 0,
        Transfer: 0,
        Kredit: 0,
      };

      for (const ord of state.orders) {
        if (cashierRole === 'kasir-onsite') {
          if (ord.channel === 'onsite' && ord.status === 'selesai' && ord.paymentMethod) {
            systemAmounts[ord.paymentMethod] += calculateOrderTotal(ord.items);
          }
        } else {
          if (ord.channel === 'delivery' && ord.status === 'selesai') {
            const total = calculateOrderTotal(ord.items);
            if (ord.deliveryPaymentType === 'Transfer') {
              systemAmounts.Transfer += total;
            } else {
              systemAmounts.Cash += total;
            }
          }
        }
      }

      const entry: BlindClosingEntry = {
        id: makeId('close'),
        cashierRole,
        cashierLabel:
          cashierRole === 'kasir-onsite'
            ? 'Kasir Onsite (Tutup Shift)'
            : 'Kasir Delivery (Tutup Shift)',
        submittedAt: new Date().toISOString(),
        physicalAmounts,
        systemAmounts,
        pendingCodWarning,
        approved: false,
      };

      commit((s) => ({
        blindClosings: [entry, ...s.blindClosings],
      }));

      return entry;
    },

    // 4) KASIR DELIVERY
    createDeliveryOrder: ({
      customerName,
      customerPhone,
      customerAddress,
      deliveryPaymentType,
      cart,
    }) => {
      if (cart.length === 0) return null;
      const state = get();
      const queueNumber = `D-${String(state.nextDeliveryNum).padStart(3, '0')}`;
      const orderItems: OrderItem[] = [];

      const updatedMeds = state.medicines.map((med) => {
        const entry = cart.find((c) => c.medicineId === med.id);
        if (!entry || entry.qty <= 0) return med;
        const available = Math.max(0, med.stock - med.reservedStock);
        const qty = Math.min(entry.qty, available);
        if (qty <= 0) return med;
        orderItems.push({
          medicineId: med.id,
          medicineName: med.name,
          rackCode: med.rackCode,
          saleUnit: med.saleUnit,
          requestedQty: qty,
          fulfilledQty: qty,
          pricePerUnit: med.pricePerUnit,
          picked: false,
        });
        return {
          ...med,
          reservedStock: med.reservedStock + qty,
        };
      });

      if (orderItems.length === 0) return null;

      const newOrder: Order = {
        id: makeId('ord'),
        queueNumber,
        channel: 'delivery',
        status: 'menunggu_gudang',
        createdAt: new Date().toISOString(),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        deliveryPaymentType,
        codSettled: deliveryPaymentType === 'Transfer',
        items: sortItemsByRack(orderItems),
      };

      commit((s) => ({
        medicines: updatedMeds,
        orders: [newOrder, ...s.orders],
        nextDeliveryNum: s.nextDeliveryNum + 1,
      }));

      return newOrder;
    },

    settleCourierCodOrders: (courierId, orderIds) => {
      const state = get();
      let settledTotal = 0;
      const nowIso = new Date().toISOString();

      const updatedOrders = state.orders.map((ord) => {
        if (
          ord.channel === 'delivery' &&
          ord.courierId === courierId &&
          orderIds.includes(ord.id) &&
          !ord.codSettled
        ) {
          settledTotal += calculateOrderTotal(ord.items);
          return {
            ...ord,
            codSettled: true,
            codSettledAt: nowIso,
            status: 'selesai' as const,
            paymentMethod: 'Cash' as const,
            paidAt: nowIso,
          };
        }
        return ord;
      });

      commit(() => ({ orders: updatedOrders }));
      return settledTotal;
    },

    // 5) KURIR
    claimDeliveryOrder: (orderId, courierId) => {
      const state = get();
      const courier = state.couriers.find((c) => c.id === courierId);
      const order = state.orders.find((o) => o.id === orderId);
      if (!courier || !order) return null;

      const updated: Order = {
        ...order,
        status: 'sedang_diantar',
        courierId: courier.id,
        courierName: courier.name,
        claimedAt: new Date().toISOString(),
      };

      commit((s) => ({
        orders: s.orders.map((o) => (o.id === orderId ? updated : o)),
      }));

      return updated;
    },

    completeDeliveryOrder: (orderId, proofPhotoUrl) => {
      const state = get();
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return null;

      // Hard deduct stock upon confirmed delivery
      const updatedMeds = state.medicines.map((med) => {
        const item = order.items.find((i) => i.medicineId === med.id);
        if (!item || item.fulfilledQty <= 0) return med;
        return {
          ...med,
          stock: Math.max(0, med.stock - item.fulfilledQty),
          reservedStock: Math.max(0, med.reservedStock - item.fulfilledQty),
        };
      });

      const isTransfer = order.deliveryPaymentType === 'Transfer';
      const nowIso = new Date().toISOString();

      const updated: Order = {
        ...order,
        status: isTransfer ? 'selesai' : 'terkirim',
        deliveredAt: nowIso,
        proofPhotoUrl,
        codSettled: isTransfer,
        paymentMethod: isTransfer ? 'Transfer' : undefined,
        paidAt: isTransfer ? nowIso : undefined,
      };

      commit((s) => ({
        medicines: updatedMeds,
        orders: s.orders.map((o) => (o.id === orderId ? updated : o)),
      }));

      return updated;
    },

    // 6) APOTEKER / ADMIN MASTER
    addMedicine: (med) => {
      const newMed: Medicine = {
        ...med,
        id: makeId('med'),
        reservedStock: 0,
      };
      commit((s) => ({
        medicines: [newMed, ...s.medicines],
        auditLogs: [
          {
            id: makeId('aud'),
            timestamp: new Date().toISOString(),
            actor: 'Apoteker / Admin Master',
            action: 'Tambah Master Obat',
            detail: `Menambahkan ${newMed.name} di ${newMed.rackCode}.`,
          },
          ...s.auditLogs,
        ],
      }));
      return newMed;
    },

    updateMedicine: (id, patch) => {
      commit((s) => ({
        medicines: s.medicines.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
    },

    mergeMedicineAlias: (targetMedicineId, newAliasName, extraStock = 0) => {
      const cleanAlias = newAliasName.trim().toLowerCase();
      commit((s) => ({
        medicines: s.medicines.map((m) => {
          if (m.id !== targetMedicineId) return m;
          const exists = m.aliases.some((a) => a.toLowerCase() === cleanAlias);
          return {
            ...m,
            aliases: exists || !cleanAlias ? m.aliases : [...m.aliases, newAliasName.trim()],
            stock: m.stock + Math.max(0, extraStock),
          };
        }),
        auditLogs: [
          {
            id: makeId('aud'),
            timestamp: new Date().toISOString(),
            actor: 'Apoteker / Admin Master',
            action: 'Gabungkan Duplikat Obat',
            detail: `Menyimpan "${newAliasName}" sebagai alias resmi${extraStock > 0 ? ` (+${extraStock} stok)` : ''}.`,
          },
          ...s.auditLogs,
        ],
      }));
    },

    approveDefektaBatch: (batchId) => {
      commit((s) => ({
        defektaBatches: s.defektaBatches.map((b) =>
          b.id === batchId ? { ...b, status: 'disetujui' } : b
        ),
      }));
    },

    reviseDefektaBatch: (batchId, note) => {
      commit((s) => ({
        defektaBatches: s.defektaBatches.map((b) =>
          b.id === batchId ? { ...b, status: 'revisi', note } : b
        ),
      }));
    },

    refreshAutoDefekta: () => {
      const state = get();
      const lowMeds = state.medicines.filter((m) => m.stock <= m.minStock);
      if (lowMeds.length === 0) return null;

      const batch: DefektaBatch = {
        id: makeId('def'),
        createdAt: new Date().toISOString(),
        status: 'menunggu_persetujuan',
        note: 'Daftar otomatis obat dengan stok mencapai batas minimum.',
        items: lowMeds.map((m) => ({
          medicineId: m.id,
          medicineName: m.name,
          currentStock: m.stock,
          minStock: m.minStock,
          suggestedBoxes: Math.max(2, Math.ceil((m.minStock * 2 - m.stock) / m.unitsPerBox)),
          supplierId: m.defaultSupplierId,
        })),
      };

      commit((s) => ({
        defektaBatches: [batch, ...s.defektaBatches],
      }));

      return batch;
    },

    // 7) PEMBELIAN
    issuePOFromApprovedDefekta: (batchId, supplierOverrides = {}) => {
      const state = get();
      const batch = state.defektaBatches.find((b) => b.id === batchId);
      if (!batch || batch.status !== 'disetujui') return [];

      // Group items by supplier
      const grouped = new Map<string, PurchaseOrder['items']>();
      for (const item of batch.items) {
        const med = state.medicines.find((m) => m.id === item.medicineId);
        if (!med) continue;
        const supId = supplierOverrides[item.medicineId] || item.supplierId || med.defaultSupplierId;
        const arr = grouped.get(supId) ?? [];
        arr.push({
          medicineId: med.id,
          medicineName: med.name,
          rackCode: med.rackCode,
          saleUnit: med.saleUnit,
          orderedBoxes: item.suggestedBoxes,
          unitsPerBox: med.unitsPerBox,
          buyPricePerBox: med.buyPricePerBox,
        });
        grouped.set(supId, arr);
      }

      let po1Counter = state.purchaseOrders.filter((p) => p.type === 'PO1').length;
      const newPOs: PurchaseOrder[] = [];

      grouped.forEach((poItems, supplierId) => {
        po1Counter += 1;
        const sup = state.suppliers.find((s) => s.id === supplierId) ?? state.suppliers[0];
        newPOs.push({
          id: makeId('po1'),
          poNumber: `PO1-2026-${String(po1Counter).padStart(3, '0')}`,
          type: 'PO1',
          supplierId: sup.id,
          supplierName: sup.name,
          createdAt: new Date().toISOString(),
          status: 'diterbitkan',
          items: poItems,
        });
      });

      commit((s) => ({
        purchaseOrders: [...newPOs, ...s.purchaseOrders],
        defektaBatches: s.defektaBatches.filter((b) => b.id !== batchId),
      }));

      return newPOs;
    },

    issueDraftPO2: (poId, newSupplierId) => {
      const state = get();
      const po = state.purchaseOrders.find((p) => p.id === poId);
      const sup = state.suppliers.find((s) => s.id === newSupplierId);
      if (!po || !sup) return null;

      const updated: PurchaseOrder = {
        ...po,
        supplierId: sup.id,
        supplierName: sup.name,
        status: 'diterbitkan',
      };

      commit((s) => ({
        purchaseOrders: s.purchaseOrders.map((p) => (p.id === poId ? updated : p)),
      }));

      return updated;
    },

    // 8) HUTANG
    updateDebtInvoiceChecks: (debtId, updates) => {
      commit((s) => ({
        debts: s.debts.map((debt) => {
          if (debt.id !== debtId) return debt;
          return {
            ...debt,
            items: debt.items.map((item) => {
              const upd = updates.find((u) => u.medicineId === item.medicineId);
              return upd
                ? {
                    ...item,
                    invoiceBoxes: Math.max(0, upd.invoiceBoxes),
                    invoicePricePerBox: Math.max(0, upd.invoicePricePerBox),
                  }
                : item;
            }),
          };
        }),
      }));
    },

    issueTTF: (debtId, invoiceNumber) => {
      const state = get();
      const debt = state.debts.find((d) => d.id === debtId);
      if (!debt || !invoiceNumber.trim()) return null;

      const ttfCount = state.debts.filter((d) => d.ttfNumber).length + 90;
      const updated: PayableDebt = {
        ...debt,
        status: 'ttf_terbit',
        invoiceNumber: invoiceNumber.trim(),
        ttfNumber: `TTF-2026-${String(ttfCount).padStart(3, '0')}`,
        ttfPrintedAt: new Date().toISOString(),
      };

      commit((s) => ({
        debts: s.debts.map((d) => (d.id === debtId ? updated : d)),
      }));

      return updated;
    },

    markDebtPaid: (debtId) => {
      commit((s) => ({
        debts: s.debts.map((d) => (d.id === debtId ? { ...d, status: 'lunas' } : d)),
      }));
    },

    // 9) ADMIN UANG
    approveDailyReport: (closingIds) => {
      const nowIso = new Date().toISOString();
      commit((s) => ({
        blindClosings: s.blindClosings.map((c) =>
          closingIds.includes(c.id) ? { ...c, approved: true, approvedAt: nowIso } : c
        ),
      }));
    },

    resetDemoData: () => {
      const fresh = getInitialData();
      commit(() => fresh);
    },
  };
});

// Listen for real-time cross-tab BroadcastChannel updates (so /display updates without refresh!)
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  const listener = new BroadcastChannel(CHANNEL_NAME);
  listener.onmessage = (event) => {
    if (event.data?.type === 'SYNC_STATE' && event.data?.payload) {
      isApplyingRemote = true;
      usePharmacyStore.setState(event.data.payload);
      isApplyingRemote = false;
    }
  };

  // Fallback cross-tab storage event listener
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue) as PersistedData;
        isApplyingRemote = true;
        usePharmacyStore.setState(parsed);
        isApplyingRemote = false;
      } catch {
        // Ignore parse error
      }
    }
  });
}
