import React, { useMemo, useState } from 'react';
import {
  Basket,
  Package,
  CheckCircle,
  Warning,
  ArrowLeft,
  Truck,
  BellRinging,
  ClipboardText,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { calculateSmallestUnitQty, sortItemsByRack } from '../utils/pharmacyLogic';
import { formatTime } from '../utils/format';
import type { GRNRecord, Order, PurchaseOrder } from '../types/pharmacy';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { BigButton } from '../components/BigButton';
import { BigCheckbox } from '../components/BigCheckbox';
import { StatusBadge } from '../components/StatusBadge';
import { DialogModal } from '../components/DialogModal';
import { WarningPanel } from '../components/WarningPanel';

type GudangMode = 'menu' | 'pesanan' | 'terima_po';

interface ReceiveRowDraft {
  medicineId: string;
  medicineName: string;
  rackCode: string;
  saleUnit: string;
  orderedBoxes: number;
  receivedBoxes: number;
  defaultUnitsPerBox: number;
  unitsPerBoxUsed: number;
  saveAsNewStandard: boolean;
  shortageMemo: string;
}

export const GudangPage: React.FC = () => {
  const orders = usePharmacyStore((s) => s.orders);
  const purchaseOrders = usePharmacyStore((s) => s.purchaseOrders);
  const togglePickItem = usePharmacyStore((s) => s.togglePickItem);
  const adjustOrderItemShortage = usePharmacyStore((s) => s.adjustOrderItemShortage);
  const markOrderReady = usePharmacyStore((s) => s.markOrderReady);
  const receivePOGoods = usePharmacyStore((s) => s.receivePOGoods);

  const [mode, setMode] = useState<GudangMode>('menu');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const [shortageModal, setShortageModal] = useState<{
    orderId: string;
    medicineId: string;
    medicineName: string;
    requestedQty: number;
    saleUnit: string;
  } | null>(null);
  const [newShortQty, setNewShortQty] = useState(0);
  const [shortReason, setShortReason] = useState('Stok fisik di rak kurang');

  const [selectedPoId, setSelectedPoId] = useState<string | null>(null);
  const [receiveDrafts, setReceiveDrafts] = useState<ReceiveRowDraft[]>([]);
  const [receiveResult, setReceiveResult] = useState<{
    grn: GRNRecord;
    po2?: PurchaseOrder;
  } | null>(null);

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'menunggu_gudang'),
    [orders]
  );

  const openPOs = useMemo(
    () => purchaseOrders.filter((p) => p.status === 'diterbitkan'),
    [purchaseOrders]
  );

  const selectedOrder: Order | undefined = useMemo(
    () => pendingOrders.find((o) => o.id === selectedOrderId),
    [pendingOrders, selectedOrderId]
  );

  const openShortageModal = (
    orderId: string,
    medicineId: string,
    medicineName: string,
    requestedQty: number,
    currentQty: number,
    saleUnit: string
  ) => {
    setShortageModal({ orderId, medicineId, medicineName, requestedQty, saleUnit });
    setNewShortQty(Math.max(0, currentQty - 1));
    setShortReason('Stok fisik di rak kurang');
  };

  const confirmShortage = () => {
    if (!shortageModal) return;
    adjustOrderItemShortage(
      shortageModal.orderId,
      shortageModal.medicineId,
      newShortQty,
      shortReason.trim() || 'Stok fisik kurang'
    );
    toast.warning(
      `${shortageModal.medicineName} dikoreksi jadi ${newShortQty} ${shortageModal.saleUnit}.`
    );
    setShortageModal(null);
  };

  const handleMarkReady = (order: Order) => {
    markOrderReady(order.id);
    setSelectedOrderId(null);
    if (order.channel === 'onsite') {
      toast.success(`Antrean ${order.queueNumber} SIAP BAYAR dan dipanggil di TV.`);
    } else {
      toast.success(`Delivery ${order.queueNumber} SIAP ANTAR untuk Kurir.`);
    }
  };

  const startReceivingPO = (po: PurchaseOrder) => {
    setSelectedPoId(po.id);
    setReceiveResult(null);
    setReceiveDrafts(
      po.items.map((item) => ({
        medicineId: item.medicineId,
        medicineName: item.medicineName,
        rackCode: item.rackCode,
        saleUnit: item.saleUnit,
        orderedBoxes: item.orderedBoxes,
        receivedBoxes: item.orderedBoxes,
        defaultUnitsPerBox: item.unitsPerBox,
        unitsPerBoxUsed: item.unitsPerBox,
        saveAsNewStandard: false,
        shortageMemo: '',
      }))
    );
  };

  const hasShortageInReceive = receiveDrafts.some((d) => d.receivedBoxes < d.orderedBoxes);

  const handleSaveGRN = () => {
    if (!selectedPoId) return;
    const res = receivePOGoods({
      poId: selectedPoId,
      items: receiveDrafts.map((d) => ({
        medicineId: d.medicineId,
        receivedBoxes: d.receivedBoxes,
        unitsPerBoxUsed: d.unitsPerBoxUsed,
        saveAsNewStandard: d.saveAsNewStandard,
        shortageMemo: d.shortageMemo.trim() || undefined,
      })),
    });
    if (!res) {
      toast.error('Gagal menyimpan penerimaan barang.');
      return;
    }
    setReceiveResult(res);
    toast.success(
      res.po2
        ? `GRN ${res.grn.grnNumber} tersimpan & Draft ${res.po2.poNumber} dibuat otomatis.`
        : `GRN ${res.grn.grnNumber} tersimpan & stok bertambah.`
    );
  };

  return (
    <PageShell
      roleName="Gudang"
      onHomeClick={
        mode === 'menu'
          ? undefined
          : () => {
              setMode('menu');
              setSelectedOrderId(null);
              setSelectedPoId(null);
              setReceiveResult(null);
            }
      }
    >
      {/* BERANDA GUDANG: HANYA 2 TOMBOL BESAR */}
      {mode === 'menu' && (
        <div className="space-y-6">
          <Stepper
            steps={[
              {
                title: 'Pilih Tugas Gudang',
                hint: 'Pilih siapkan pesanan pembeli atau terima barang datang dari supplier.',
              },
            ]}
            currentStep={0}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              type="button"
              onClick={() => setMode('pesanan')}
              className="bg-sem-green text-white border-[3px] border-ink rounded-[6px] p-8 text-left min-h-[240px] flex flex-col justify-between gap-4 cursor-pointer tactile-press"
            >
              <div className="flex items-start justify-between gap-4">
                <Basket size={56} weight="bold" aria-hidden="true" />
                <span className="font-mono text-[42px] font-bold leading-none tabular-nums">
                  {pendingOrders.length}
                </span>
              </div>
              <div>
                <h2 className="font-display text-[30px] font-black uppercase text-white leading-tight">
                  PESANAN PEMBELI
                </h2>
                <p className="text-[19px] font-bold text-white mt-1">
                  Pesanan menunggu diambil di rak
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('terima_po')}
              className="bg-sem-yellow text-ink border-[3px] border-ink rounded-[6px] p-8 text-left min-h-[240px] flex flex-col justify-between gap-4 cursor-pointer tactile-press"
            >
              <div className="flex items-start justify-between gap-4">
                <Package size={56} weight="bold" aria-hidden="true" />
                <span className="font-mono text-[42px] font-bold leading-none tabular-nums">
                  {openPOs.length}
                </span>
              </div>
              <div>
                <h2 className="font-display text-[30px] font-black uppercase text-ink leading-tight">
                  TERIMA BARANG PO
                </h2>
                <p className="text-[19px] font-bold text-ink mt-1">
                  Surat pesanan siap diterima
                </p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* SUB-ALUR 1: PESANAN PEMBELI */}
      {mode === 'pesanan' && (
        <div className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Pilih Pesanan',
                hint: 'HIJAU untuk pembeli di tempat (Onsite). BIRU untuk Delivery.',
              },
              {
                title: 'Ambil Urut Kode Rak',
                hint: 'Centang obat yang sudah diambil. Jika fisik kurang, tekan JUMLAH KURANG.',
              },
            ]}
            currentStep={selectedOrder ? 1 : 0}
            onStepClick={(idx) => {
              if (idx === 0) setSelectedOrderId(null);
            }}
          />

          {!selectedOrder ? (
            pendingOrders.length === 0 ? (
              <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-8 space-y-4">
                <p className="font-display text-[24px] font-black text-ink">
                  Belum ada pesanan menunggu. Pesanan baru muncul di sini.
                </p>
                <BigButton variant="outline" size="secondary" onClick={() => setMode('menu')}>
                  KEMBALI KE MENU GUDANG
                </BigButton>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {pendingOrders.map((ord) => {
                  const isDelivery = ord.channel === 'delivery';
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setSelectedOrderId(ord.id)}
                      className="text-left bg-surface border-[3px] border-ink rounded-[6px] overflow-hidden cursor-pointer tactile-press flex flex-col"
                    >
                      <div
                        className={`px-5 py-3 border-b-[3px] border-ink flex items-center justify-between gap-3 ${
                          isDelivery ? 'bg-sem-blue text-white' : 'bg-sem-green text-white'
                        }`}
                      >
                        <span className="font-mono text-[32px] font-bold leading-none tabular-nums">
                          {ord.queueNumber}
                        </span>
                        <span className="font-display text-[16px] font-black uppercase border-[2px] border-white px-2.5 py-1 rounded-[4px]">
                          {isDelivery ? 'DELIVERY' : 'ONSITE'}
                        </span>
                      </div>

                      <div className="p-5 space-y-3 flex-1">
                        <p className="font-mono text-[16px] font-bold text-ink">
                          MASUK {formatTime(ord.createdAt)}
                          {ord.customerName ? ` · ${ord.customerName}` : ''}
                        </p>

                        <div className="space-y-2 border-t-[2px] border-dashed border-ink pt-3">
                          {sortItemsByRack(ord.items).map((it) => (
                            <div
                              key={it.medicineId}
                              className="flex items-center justify-between gap-2 text-[18px] font-bold text-ink"
                            >
                              <span className="truncate">
                                <span className="font-mono bg-paper border-[2px] border-ink px-1.5 py-0.5 rounded-[4px] mr-2">
                                  {it.rackCode.replace(/^RAK\s*/i, '')}
                                </span>
                                {it.medicineName}
                              </span>
                              <span className="font-mono whitespace-nowrap tabular-nums">
                                {it.fulfilledQty} {it.saleUnit}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
              {/* Left: Rack-sorted items with huge 40px+ rack stamp */}
              <div className="space-y-4">
                {sortItemsByRack(selectedOrder.items).map((item) => {
                  const shortRack = item.rackCode.replace(/^RAK\s*/i, '');
                  return (
                    <div
                      key={item.medicineId}
                      className={`border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        item.picked ? 'bg-paper' : 'bg-surface'
                      }`}
                    >
                      <div className="flex items-start gap-4 min-w-0 flex-1">
                        <BigCheckbox
                          checked={item.picked}
                          onCheckedChange={() => togglePickItem(selectedOrder.id, item.medicineId)}
                          ariaLabel={`Tandai ${item.medicineName} sudah diambil`}
                        />

                        <div className="shrink-0 bg-paper border-[3px] border-ink rounded-[6px] px-3 py-1 text-center min-w-[104px]">
                          <span className="block font-display text-[11px] font-black text-ink">
                            RAK
                          </span>
                          <span className="block font-mono text-[38px] font-bold text-ink leading-none tabular-nums">
                            {shortRack}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <h4 className="font-display text-[20px] font-black text-ink leading-snug">
                            {item.medicineName}
                          </h4>
                          <p className="font-mono text-[20px] font-bold text-ink mt-1 tabular-nums">
                            AMBIL: {item.fulfilledQty} {item.saleUnit.toUpperCase()}
                          </p>
                          {item.fulfilledQty < item.requestedQty && (
                            <p className="inline-block mt-1 px-2 py-0.5 rounded-[4px] border-[2px] border-ink bg-sem-red text-white font-mono text-[15px] font-bold">
                              DIKURANGI DARI {item.requestedQty}
                            </p>
                          )}
                          {item.shortageNote && (
                            <p className="text-[16px] font-bold text-ink mt-1">
                              Catatan: {item.shortageNote}
                            </p>
                          )}
                        </div>
                      </div>

                      <BigButton
                        variant="yellow"
                        size="secondary"
                        icon={<Warning size={22} weight="bold" />}
                        onClick={() =>
                          openShortageModal(
                            selectedOrder.id,
                            item.medicineId,
                            item.medicineName,
                            item.requestedQty,
                            item.fulfilledQty,
                            item.saleUnit
                          )
                        }
                      >
                        JUMLAH KURANG
                      </BigButton>
                    </div>
                  );
                })}
              </div>

              {/* Right: Order Action Panel */}
              <aside className="lg:sticky lg:top-[92px] bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] overflow-hidden">
                <div
                  className={`p-5 border-b-[3px] border-ink ${
                    selectedOrder.channel === 'delivery'
                      ? 'bg-sem-blue text-white'
                      : 'bg-sem-green text-white'
                  }`}
                >
                  <p className="font-display text-[15px] font-black uppercase">
                    {selectedOrder.channel === 'delivery' ? 'PESANAN DELIVERY' : 'PESANAN ONSITE'}
                  </p>
                  <p className="font-mono text-[44px] font-bold leading-none mt-1 tabular-nums">
                    {selectedOrder.queueNumber}
                  </p>
                </div>

                <div className="p-5 space-y-4">
                  {selectedOrder.customerName && (
                    <div className="text-[18px] font-bold text-ink border-b-[2px] border-dashed border-ink pb-3">
                      <p>{selectedOrder.customerName}</p>
                      <p className="font-normal mt-0.5">{selectedOrder.customerAddress}</p>
                    </div>
                  )}

                  {selectedOrder.channel === 'onsite' ? (
                    <BigButton
                      variant="green"
                      size="primary"
                      fullWidth
                      icon={<BellRinging size={28} weight="bold" />}
                      onClick={() => handleMarkReady(selectedOrder)}
                    >
                      SIAP BAYAR
                    </BigButton>
                  ) : (
                    <BigButton
                      variant="blue"
                      size="primary"
                      fullWidth
                      icon={<Truck size={28} weight="bold" />}
                      onClick={() => handleMarkReady(selectedOrder)}
                    >
                      SIAP ANTAR
                    </BigButton>
                  )}

                  <BigButton
                    variant="outline"
                    size="secondary"
                    fullWidth
                    icon={<ArrowLeft size={22} weight="bold" />}
                    onClick={() => setSelectedOrderId(null)}
                  >
                    PILIH PESANAN LAIN
                  </BigButton>
                </div>
              </aside>
            </div>
          )}
        </div>
      )}

      {/* SUB-ALUR 2: TERIMA BARANG PO */}
      {mode === 'terima_po' && (
        <div className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Pilih Surat PO',
                hint: 'Pilih nomor PO dari supplier yang barangnya datang hari ini.',
              },
              {
                title: 'Isi Jumlah Datang',
                hint: 'Masukkan jumlah box fisik datang. Konversi satuan terkecil dihitung otomatis.',
              },
              {
                title: 'Simpan ke Rak',
                hint: 'Susun obat ke kode rak yang tampil di ringkasan GRN.',
              },
            ]}
            currentStep={receiveResult ? 2 : selectedPoId ? 1 : 0}
            onStepClick={(idx) => {
              if (idx === 0) {
                setSelectedPoId(null);
                setReceiveResult(null);
              }
            }}
          />

          {!selectedPoId && !receiveResult && (
            <div className="space-y-4">
              {openPOs.length === 0 ? (
                <div className="bg-surface border-[3px] border-ink rounded-[6px] p-8 space-y-4">
                  <p className="font-display text-[20px] font-black text-ink">
                    Belum ada surat PO terbuka. PO baru dari Pembelian muncul di sini.
                  </p>
                  <BigButton variant="outline" size="secondary" onClick={() => setMode('menu')}>
                    KEMBALI KE MENU GUDANG
                  </BigButton>
                </div>
              ) : (
                openPOs.map((po) => (
                  <div
                    key={po.id}
                    className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-[24px] font-bold text-ink">
                          {po.poNumber}
                        </span>
                        <StatusBadge color="yellow" label="MENUNGGU BARANG" />
                      </div>
                      <p className="font-display text-[20px] font-black text-ink mt-1.5">
                        {po.supplierName}
                      </p>
                      <p className="text-[18px] font-semibold text-ink mt-1">
                        {po.items.map((i) => `${i.medicineName} (${i.orderedBoxes} Box)`).join(' · ')}
                      </p>
                    </div>
                    <BigButton
                      variant="green"
                      size="secondary"
                      icon={<ClipboardText size={24} weight="bold" />}
                      onClick={() => startReceivingPO(po)}
                    >
                      PERIKSA BARANG
                    </BigButton>
                  </div>
                ))
              )}
            </div>
          )}

          {selectedPoId && !receiveResult && (
            <div className="space-y-5">
              {receiveDrafts.map((row, idx) => {
                const totalUnits = calculateSmallestUnitQty(row.receivedBoxes, row.unitsPerBoxUsed);
                const isShort = row.receivedBoxes < row.orderedBoxes;
                const conversionChanged = row.unitsPerBoxUsed !== row.defaultUnitsPerBox;
                const shortRack = row.rackCode.replace(/^RAK\s*/i, '');

                return (
                  <div
                    key={row.medicineId}
                    className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b-[3px] border-ink">
                      <div>
                        <h3 className="font-display text-[22px] font-black text-ink">
                          {row.medicineName}
                        </h3>
                        <p className="font-mono text-[18px] font-bold text-ink mt-1">
                          PESANAN PO: {row.orderedBoxes} BOX
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {isShort && (
                          <StatusBadge
                            color="yellow"
                            label={`KURANG ${row.orderedBoxes - row.receivedBoxes} BOX`}
                          />
                        )}
                        <span className="font-mono text-[28px] font-bold bg-paper border-[3px] border-ink px-3 py-1 rounded-[6px]">
                          {shortRack}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor={`recv-box-${row.medicineId}`}
                          className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
                        >
                          Box Fisik Datang (Maks {row.orderedBoxes})
                        </label>
                        <input
                          id={`recv-box-${row.medicineId}`}
                          type="number"
                          min={0}
                          max={row.orderedBoxes}
                          value={row.receivedBoxes}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.min(row.orderedBoxes, parseInt(e.target.value || '0', 10))
                            );
                            setReceiveDrafts((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, receivedBoxes: val } : r))
                            );
                          }}
                          className="w-full min-h-[56px] px-4 text-[24px] font-mono font-bold text-ink bg-paper border-[3px] border-ink rounded-[6px] tabular-nums"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`conv-unit-${row.medicineId}`}
                          className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
                        >
                          Isi per Box ({row.saleUnit})
                        </label>
                        <input
                          id={`conv-unit-${row.medicineId}`}
                          type="number"
                          min={1}
                          value={row.unitsPerBoxUsed}
                          onChange={(e) => {
                            const val = Math.max(1, parseInt(e.target.value || '1', 10));
                            setReceiveDrafts((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, unitsPerBoxUsed: val } : r))
                            );
                          }}
                          className="w-full min-h-[56px] px-4 text-[24px] font-mono font-bold text-ink bg-paper border-[3px] border-ink rounded-[6px] tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="bg-sem-green text-white border-[3px] border-ink rounded-[6px] p-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="font-mono text-[20px] font-bold tabular-nums">
                        KONVERSI: {row.receivedBoxes} BOX × {row.unitsPerBoxUsed} = {totalUnits}{' '}
                        {row.saleUnit.toUpperCase()}
                      </p>

                      {conversionChanged && (
                        <label className="inline-flex items-center gap-3 bg-surface text-ink border-[3px] border-ink rounded-[6px] px-3 py-1.5 cursor-pointer">
                          <BigCheckbox
                            checked={row.saveAsNewStandard}
                            onCheckedChange={(checked) =>
                              setReceiveDrafts((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, saveAsNewStandard: checked } : r
                                )
                              )
                            }
                            ariaLabel={`Simpan isi ${row.unitsPerBoxUsed} sebagai standar baru`}
                          />
                          <span className="font-display text-[16px] font-black uppercase">
                            Simpan sebagai standar baru
                          </span>
                        </label>
                      )}
                    </div>

                    {isShort && (
                      <div className="space-y-2 pt-1">
                        <label
                          htmlFor={`memo-${row.medicineId}`}
                          className="block font-display text-[17px] font-black uppercase text-ink"
                        >
                          Catatan Memo Kekurangan (untuk Pembelian)
                        </label>
                        <input
                          id={`memo-${row.medicineId}`}
                          type="text"
                          value={row.shortageMemo}
                          onChange={(e) =>
                            setReceiveDrafts((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, shortageMemo: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Stok supplier kosong 2 box, pesan ke supplier lain"
                          className="w-full min-h-[54px] px-4 text-[18px] font-semibold text-ink bg-paper border-[3px] border-ink rounded-[6px]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}

              {hasShortageInReceive && (
                <WarningPanel
                  title="Draft PO2 akan dibuat otomatis"
                  message="Sisa barang yang kurang otomatis dikirim ke Pembelian bersama catatan memo Anda."
                />
              )}

              <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <BigButton
                  variant="outline"
                  size="secondary"
                  icon={<ArrowLeft size={22} weight="bold" />}
                  onClick={() => setSelectedPoId(null)}
                >
                  PILIH PO LAIN
                </BigButton>
                <BigButton
                  variant="green"
                  size="primary"
                  icon={<CheckCircle size={28} weight="bold" />}
                  onClick={handleSaveGRN}
                  className="w-full sm:w-auto"
                >
                  SIMPAN & BUAT GRN
                </BigButton>
              </div>
            </div>
          )}

          {receiveResult && (
            <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-[3px] border-ink">
                <div>
                  <StatusBadge color="green" label="GRN TERBIT" />
                  <h3 className="font-mono text-[32px] font-bold text-ink mt-2">
                    {receiveResult.grn.grnNumber}
                  </h3>
                  <p className="text-[18px] font-bold text-ink">
                    {receiveResult.grn.poNumber} · {receiveResult.grn.supplierName}
                  </p>
                </div>
                {receiveResult.po2 && (
                  <div className="bg-sem-yellow text-ink border-[3px] border-ink rounded-[6px] p-4">
                    <p className="font-display text-[15px] font-black uppercase">
                      Draft PO2 Otomatis Terbuat:
                    </p>
                    <p className="font-mono text-[24px] font-bold">{receiveResult.po2.poNumber}</p>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h4 className="font-display text-[20px] font-black uppercase text-ink">
                  TEMPATKAN OBAT KE RAK BERIKUT:
                </h4>
                {sortItemsByRack(receiveResult.grn.items).map((item) => (
                  <div
                    key={item.medicineId}
                    className="border-[3px] border-ink rounded-[6px] bg-paper p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-mono text-[40px] font-bold bg-sem-green text-white border-[3px] border-ink px-4 py-1 rounded-[6px] leading-none">
                        {item.rackCode.replace(/^RAK\s*/i, '')}
                      </span>
                      <div>
                        <p className="font-display text-[20px] font-black text-ink">
                          {item.medicineName}
                        </p>
                        <p className="font-mono text-[18px] font-bold text-ink tabular-nums">
                          {item.receivedBoxes} BOX → +{item.addedUnits} {item.saleUnit.toUpperCase()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <BigButton
                  variant="green"
                  size="primary"
                  onClick={() => {
                    setSelectedPoId(null);
                    setReceiveResult(null);
                    setMode('menu');
                  }}
                >
                  SELESAI
                </BigButton>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Koreksi Jumlah Kurang */}
      <DialogModal
        open={Boolean(shortageModal)}
        onOpenChange={(open) => !open && setShortageModal(null)}
        title="Koreksi Jumlah Kurang"
        description={
          shortageModal
            ? `Pesanan awal ${shortageModal.requestedQty} ${shortageModal.saleUnit} untuk ${shortageModal.medicineName}. Sisa otomatis dilepas.`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {shortageModal && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="short-qty"
                className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
              >
                Jumlah Fisik Ada ({shortageModal.saleUnit})
              </label>
              <input
                id="short-qty"
                type="number"
                min={0}
                max={shortageModal.requestedQty}
                value={newShortQty}
                onChange={(e) =>
                  setNewShortQty(
                    Math.max(
                      0,
                      Math.min(shortageModal.requestedQty, parseInt(e.target.value || '0', 10))
                    )
                  )
                }
                className="w-full min-h-[56px] px-4 text-[24px] font-mono font-bold text-ink bg-paper border-[3px] border-ink rounded-[6px] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="short-reason"
                className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
              >
                Alasan untuk Kasir
              </label>
              <input
                id="short-reason"
                type="text"
                value={shortReason}
                onChange={(e) => setShortReason(e.target.value)}
                className="w-full min-h-[54px] px-4 text-[18px] font-semibold text-ink bg-paper border-[3px] border-ink rounded-[6px]"
              />
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
              <BigButton variant="outline" size="secondary" onClick={() => setShortageModal(null)}>
                BATAL
              </BigButton>
              <BigButton variant="yellow" size="secondary" onClick={confirmShortage}>
                SIMPAN KOREKSI
              </BigButton>
            </div>
          </div>
        )}
      </DialogModal>
    </PageShell>
  );
};
