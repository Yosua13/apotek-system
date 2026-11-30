import React, { useMemo, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import {
  Money,
  QrCode,
  Bank,
  CreditCard,
  Printer,
  CheckCircle,
  Lock,
  XCircle,
  ArrowLeft,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { calculateOrderTotal } from '../utils/pharmacyLogic';
import { formatDateTime, formatRupiah } from '../utils/format';
import type { Order, PaymentMethod } from '../types/pharmacy';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { BigButton } from '../components/BigButton';
import { DialogModal } from '../components/DialogModal';
import { WarningPanel } from '../components/WarningPanel';
import { ThermalReceipt } from '../components/ThermalReceipt';

const PAYMENT_OPTIONS: Array<{ method: PaymentMethod; label: string; icon: React.ReactNode }> = [
  { method: 'Cash', label: 'CASH', icon: <Money size={34} weight="bold" /> },
  { method: 'QRIS', label: 'QRIS', icon: <QrCode size={34} weight="bold" /> },
  { method: 'Transfer', label: 'TRANSFER', icon: <Bank size={34} weight="bold" /> },
  { method: 'Kredit', label: 'KREDIT', icon: <CreditCard size={34} weight="bold" /> },
];

export const KasirOnsitePage: React.FC = () => {
  const orders = usePharmacyStore((s) => s.orders);
  const payOnsiteOrder = usePharmacyStore((s) => s.payOnsiteOrder);
  const cancelOrderAtCashier = usePharmacyStore((s) => s.cancelOrderAtCashier);
  const submitBlindClosing = usePharmacyStore((s) => s.submitBlindClosing);

  const [activeTab, setActiveTab] = useState<'bayar' | 'tutup'>('bayar');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [paidReceipt, setPaidReceipt] = useState<Order | null>(null);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Pembeli membatalkan pesanan');

  const [closingAmounts, setClosingAmounts] = useState<Record<PaymentMethod, string>>({
    Cash: '',
    QRIS: '',
    Transfer: '',
    Kredit: '',
  });
  const [closingSubmitted, setClosingSubmitted] = useState(false);

  const readyOrders = useMemo(
    () => orders.filter((o) => o.channel === 'onsite' && o.status === 'siap_bayar'),
    [orders]
  );

  const selectedOrder = useMemo(
    () => readyOrders.find((o) => o.id === selectedOrderId) ?? null,
    [readyOrders, selectedOrderId]
  );

  const orderTotal = selectedOrder ? calculateOrderTotal(selectedOrder.items) : 0;

  const handlePay = () => {
    if (!selectedOrder) return;
    const paid = payOnsiteOrder(selectedOrder.id, paymentMethod);
    if (!paid) return;
    setPaidReceipt(paid);
    setSelectedOrderId(null);
    toast.success(`Antrean ${paid.queueNumber} lunas (${paymentMethod}). Stok terpotong.`);
  };

  const handleCancelOrder = () => {
    if (!selectedOrder) return;
    cancelOrderAtCashier(selectedOrder.id, cancelReason.trim() || 'Dibatalkan di kasir');
    setCancelModalOpen(false);
    setSelectedOrderId(null);
    toast.warning(`Pesanan ${selectedOrder.queueNumber} dibatalkan.`);
  };

  const handleBlindClosingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric: Record<PaymentMethod, number> = {
      Cash: parseInt(closingAmounts.Cash.replace(/\D/g, '') || '0', 10),
      QRIS: parseInt(closingAmounts.QRIS.replace(/\D/g, '') || '0', 10),
      Transfer: parseInt(closingAmounts.Transfer.replace(/\D/g, '') || '0', 10),
      Kredit: parseInt(closingAmounts.Kredit.replace(/\D/g, '') || '0', 10),
    };
    submitBlindClosing('kasir-onsite', numeric);
    setClosingSubmitted(true);
    toast.success('Hasil hitung kasir dikirim ke Admin Uang.');
  };

  return (
    <PageShell roleName="Kasir Onsite">
      <Tabs.Root
        value={activeTab}
        onValueChange={(val) => {
          setActiveTab(val as 'bayar' | 'tutup');
          setPaidReceipt(null);
        }}
      >
        <Tabs.List
          aria-label="Menu Kasir Onsite"
          className="grid grid-cols-2 gap-3 mb-6"
        >
          <Tabs.Trigger
            value="bayar"
            className="min-h-[56px] rounded-[6px] border-[3px] border-ink font-display text-[19px] font-black uppercase cursor-pointer tactile-press data-[state=active]:bg-sem-green data-[state=active]:text-white bg-surface text-ink"
          >
            TERIMA PEMBAYARAN ({readyOrders.length})
          </Tabs.Trigger>
          <Tabs.Trigger
            value="tutup"
            className="min-h-[56px] rounded-[6px] border-[3px] border-ink font-display text-[19px] font-black uppercase cursor-pointer tactile-press data-[state=active]:bg-ink data-[state=active]:text-white bg-surface text-ink"
          >
            TUTUP KASIR (BLIND CLOSING)
          </Tabs.Trigger>
        </Tabs.List>

        {/* TAB 1: TERIMA PEMBAYARAN */}
        <Tabs.Content value="bayar" className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Pilih Nomor Antrean',
                hint: 'Tekan tombol nomor antrean pembeli yang berdiri di depan kasir.',
              },
              {
                title: 'Cek Barang & Bayar',
                hint: 'Cocokkan fisik obat di keranjang, pilih metode bayar, lalu cetak struk.',
              },
              {
                title: 'Struk Lunas',
                hint: 'Serahkan struk dan obat kepada pembeli.',
              },
            ]}
            currentStep={paidReceipt ? 2 : selectedOrder ? 1 : 0}
            onStepClick={(idx) => {
              if (idx === 0) {
                setSelectedOrderId(null);
                setPaidReceipt(null);
              }
            }}
          />

          {!selectedOrder && !paidReceipt && (
            readyOrders.length === 0 ? (
              <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-8">
                <p className="font-display text-[22px] font-black text-ink">
                  Belum ada antrean siap bayar. Nomor baru muncul setelah Gudang menekan SIAP BAYAR.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {readyOrders.map((ord) => {
                  const total = calculateOrderTotal(ord.items);
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(ord.id);
                        setPaymentMethod('Cash');
                      }}
                      className="bg-sem-green text-white border-[3px] border-ink rounded-[6px] p-6 text-left cursor-pointer tactile-press space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-[15px] font-black uppercase border-[2px] border-white px-2 py-0.5 rounded-[4px]">
                          SIAP BAYAR
                        </span>
                        <span className="font-mono text-[16px] font-bold">
                          {ord.items.length} OBAT
                        </span>
                      </div>
                      <p className="font-mono text-[54px] font-bold leading-none tabular-nums">
                        {ord.queueNumber}
                      </p>
                      <p className="font-mono text-[22px] font-bold tabular-nums">
                        {formatRupiah(total)}
                      </p>
                      {ord.warehouseNote && (
                        <p className="font-display text-[15px] font-black uppercase bg-sem-yellow text-ink border-[2px] border-ink rounded-[4px] px-2.5 py-1">
                          ADA CATATAN KOREKSI GUDANG
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )
          )}

          {selectedOrder && !paidReceipt && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6 items-start">
              {/* Left: Order items & Warehouse correction note */}
              <div className="space-y-4">
                {selectedOrder.warehouseNote && (
                  <WarningPanel
                    title="Catatan Koreksi dari Gudang"
                    message={selectedOrder.warehouseNote}
                  />
                )}

                <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] overflow-hidden">
                  <div className="bg-ink text-white px-5 py-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-[14px] font-black uppercase">
                        NOMOR ANTREAN
                      </p>
                      <p className="font-mono text-[40px] font-bold leading-none tabular-nums">
                        {selectedOrder.queueNumber}
                      </p>
                    </div>
                    <BigButton
                      variant="outline"
                      size="secondary"
                      icon={<ArrowLeft size={20} weight="bold" />}
                      onClick={() => setSelectedOrderId(null)}
                    >
                      GANTI NOMOR
                    </BigButton>
                  </div>

                  <ul className="divide-y-[2px] divide-dashed divide-ink p-5">
                    {selectedOrder.items.map((item) => (
                      <li
                        key={item.medicineId}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-display text-[20px] font-black text-ink">
                            {item.medicineName}
                          </p>
                          <p className="font-mono text-[18px] font-bold text-ink tabular-nums">
                            {item.fulfilledQty} {item.saleUnit} × {formatRupiah(item.pricePerUnit)}
                            {item.fulfilledQty < item.requestedQty && (
                              <span className="ml-2 px-2 py-0.5 bg-sem-red text-white rounded-[4px]">
                                AWAL {item.requestedQty}
                              </span>
                            )}
                          </p>
                        </div>
                        <p className="font-mono text-[22px] font-bold text-ink tabular-nums">
                          {formatRupiah(item.fulfilledQty * item.pricePerUnit)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right: Payment Selection & Primary Action */}
              <aside className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 space-y-5">
                <div className="pb-4 border-b-[3px] border-ink">
                  <p className="font-display text-[16px] font-black uppercase text-ink">
                    TOTAL TAGIHAN
                  </p>
                  <p className="font-mono text-[38px] font-bold text-ink leading-tight tabular-nums">
                    {formatRupiah(orderTotal)}
                  </p>
                </div>

                <div>
                  <p className="font-display text-[17px] font-black uppercase text-ink mb-3">
                    PILIH METODE BAYAR
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {PAYMENT_OPTIONS.map((opt) => {
                      const active = paymentMethod === opt.method;
                      return (
                        <button
                          key={opt.method}
                          type="button"
                          onClick={() => setPaymentMethod(opt.method)}
                          aria-pressed={active}
                          className={`min-h-[84px] p-3 rounded-[6px] border-[3px] border-ink flex flex-col items-center justify-center gap-1.5 cursor-pointer tactile-press ${
                            active ? 'bg-sem-green text-white' : 'bg-paper text-ink'
                          }`}
                        >
                          {opt.icon}
                          <span className="font-display text-[17px] font-black uppercase">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <BigButton
                    variant="green"
                    size="primary"
                    fullWidth
                    icon={<Printer size={26} weight="bold" />}
                    onClick={handlePay}
                  >
                    BAYAR & CETAK STRUK
                  </BigButton>

                  <BigButton
                    variant="outline"
                    size="secondary"
                    fullWidth
                    icon={<XCircle size={22} weight="bold" />}
                    onClick={() => setCancelModalOpen(true)}
                  >
                    BATALKAN PESANAN
                  </BigButton>
                </div>
              </aside>
            </div>
          )}

          {paidReceipt && (
            <ThermalReceipt
              headerLabel={`STRUK LUNAS · ${paidReceipt.paymentMethod}`}
              bigCode={paidReceipt.queueNumber}
              timestamp={paidReceipt.paidAt ? formatDateTime(paidReceipt.paidAt) : ''}
              footer={
                <div className="space-y-4">
                  <p className="font-display text-[22px] font-black text-center text-ink">
                    Pembayaran Lunas!
                  </p>
                  <BigButton
                    variant="green"
                    size="primary"
                    fullWidth
                    onClick={() => setPaidReceipt(null)}
                  >
                    LAYANI PEMBELI BERIKUTNYA
                  </BigButton>
                </div>
              }
            >
              <div className="space-y-2">
                {paidReceipt.items.map((it) => (
                  <div key={it.medicineId} className="flex justify-between gap-2 text-[17px] font-bold">
                    <span className="truncate">
                      {it.medicineName} ({it.fulfilledQty} {it.saleUnit})
                    </span>
                    <span className="font-mono whitespace-nowrap tabular-nums">
                      {formatRupiah(it.fulfilledQty * it.pricePerUnit)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-3 mt-2 border-t-[3px] border-ink font-mono text-[22px] font-bold tabular-nums">
                  <span className="font-display uppercase">TOTAL</span>
                  <span>{formatRupiah(calculateOrderTotal(paidReceipt.items))}</span>
                </div>
              </div>
            </ThermalReceipt>
          )}
        </Tabs.Content>

        {/* TAB 2: BLIND CLOSING */}
        <Tabs.Content value="tutup" className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Hitung Uang Fisik',
                hint: 'Isi jumlah uang di laci dan bukti mutasi sesuai hitungan Anda. Total sistem disembunyikan.',
              },
              {
                title: 'Tutup Shift Selesai',
                hint: 'Hasil hitung dikirim ke Admin Uang untuk dicocokkan.',
              },
            ]}
            currentStep={closingSubmitted ? 1 : 0}
          />

          {!closingSubmitted ? (
            <form
              onSubmit={handleBlindClosingSubmit}
              className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-6 space-y-5"
            >
              <div className="bg-sem-yellow text-ink border-[3px] border-ink rounded-[6px] p-4 flex items-center gap-3">
                <Lock size={28} weight="bold" className="shrink-0" aria-hidden="true" />
                <p className="text-[19px] font-bold">
                  Tutup Kasir Buta: isi angka fisik laci & EDC/QRIS tanpa melihat angka sistem.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {(['Cash', 'QRIS', 'Transfer', 'Kredit'] as PaymentMethod[]).map((method) => (
                  <div key={method}>
                    <label
                      htmlFor={`onsite-close-${method}`}
                      className="block font-display text-[19px] font-black uppercase text-ink mb-2"
                    >
                      TOTAL {method} (RP)
                    </label>
                    <input
                      id={`onsite-close-${method}`}
                      type="number"
                      min={0}
                      placeholder="0"
                      value={closingAmounts[method]}
                      onChange={(e) =>
                        setClosingAmounts((prev) => ({ ...prev, [method]: e.target.value }))
                      }
                      className="w-full min-h-[60px] px-4 text-[26px] font-mono font-bold text-ink bg-paper border-[3px] border-ink rounded-[6px] tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <BigButton
                  type="submit"
                  variant="green"
                  size="primary"
                  icon={<CheckCircle size={28} weight="bold" />}
                  className="w-full sm:w-auto"
                >
                  KIRIM HASIL HITUNG
                </BigButton>
              </div>
            </form>
          ) : (
            <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-8 space-y-4">
              <div className="inline-flex items-center gap-3 bg-sem-green text-white border-[3px] border-ink rounded-[6px] px-4 py-2 font-display text-[20px] font-black uppercase">
                <CheckCircle size={28} weight="bold" aria-hidden="true" />
                <span>HASIL HITUNG TERKIRIM</span>
              </div>
              <p className="text-[20px] font-bold text-ink">
                Admin Uang sekarang dapat memeriksa setoran shift Anda di layar Rekonsiliasi.
              </p>
              <BigButton
                variant="outline"
                size="secondary"
                onClick={() => {
                  setClosingSubmitted(false);
                  setClosingAmounts({ Cash: '', QRIS: '', Transfer: '', Kredit: '' });
                }}
              >
                INPUT TUTUP KASIR LAGI
              </BigButton>
            </div>
          )}
        </Tabs.Content>
      </Tabs.Root>

      <DialogModal
        open={cancelModalOpen}
        onOpenChange={setCancelModalOpen}
        title="Batalkan Pesanan?"
        description="Stok yang dipesan dikembalikan dan dicatat di log pembatalan Admin Uang."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="cancel-reason"
              className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
            >
              Alasan Pembatalan
            </label>
            <input
              id="cancel-reason"
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full min-h-[54px] px-4 text-[18px] font-semibold text-ink bg-paper border-[3px] border-ink rounded-[6px]"
            />
          </div>
          <div className="flex justify-end gap-3">
            <BigButton variant="outline" size="secondary" onClick={() => setCancelModalOpen(false)}>
              TIDAK JADI
            </BigButton>
            <BigButton variant="red" size="secondary" onClick={handleCancelOrder}>
              YA, BATALKAN
            </BigButton>
          </div>
        </div>
      </DialogModal>
    </PageShell>
  );
};
