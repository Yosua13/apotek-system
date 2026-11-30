import React, { useMemo, useState } from 'react';
import {
  MagnifyingGlass,
  Plus,
  Minus,
  Trash,
  Printer,
  ArrowRight,
  ArrowLeft,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { getAvailableStock, searchMedicines } from '../utils/pharmacyLogic';
import { formatDateTime, formatRupiah } from '../utils/format';
import type { Order } from '../types/pharmacy';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { MedicineCard } from '../components/MedicineCard';
import { MedicineVisual } from '../components/MedicineVisual';
import { BigButton } from '../components/BigButton';
import { ThermalReceipt } from '../components/ThermalReceipt';

const STEPS = [
  {
    title: 'Cari Obat',
    hint: 'Ketik nama obat atau singkatannya (parasetamol, pct, tolak angin), lalu tekan TAMBAH.',
  },
  {
    title: 'Atur Jumlah',
    hint: 'Periksa daftar belanja dan ubah jumlah dengan tombol + atau −.',
  },
  {
    title: 'Buat Antrean',
    hint: 'Tekan CETAK ANTREAN untuk mencetak nomor dan mengirim pesanan ke Gudang.',
  },
];

export const PencatatanPage: React.FC = () => {
  const medicines = usePharmacyStore((s) => s.medicines);
  const createOnsiteOrder = usePharmacyStore((s) => s.createOnsiteOrder);

  const [step, setStep] = useState(0);
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<Array<{ medicineId: string; qty: number }>>([]);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const filteredMeds = useMemo(() => searchMedicines(medicines, query), [medicines, query]);

  const cartDetails = useMemo(() => {
    return cart
      .map((entry) => {
        const med = medicines.find((m) => m.id === entry.medicineId);
        return med ? { med, qty: entry.qty } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, medicines]);

  const totalItems = cart.reduce((s, c) => s + c.qty, 0);
  const totalPrice = cartDetails.reduce((s, item) => s + item.med.pricePerUnit * item.qty, 0);

  const addToCart = (medicineId: string) => {
    const med = medicines.find((m) => m.id === medicineId);
    if (!med) return;
    const avail = getAvailableStock(med);
    if (avail <= 0) {
      toast.error(`Stok ${med.name} habis.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.medicineId === medicineId);
      if (existing) {
        if (existing.qty >= avail) {
          toast.warning(`Tersisa maksimal ${avail} ${med.saleUnit}.`);
          return prev;
        }
        return prev.map((c) => (c.medicineId === medicineId ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { medicineId, qty: 1 }];
    });
    toast.success(`${med.name} ditambah ke daftar.`);
  };

  const updateCartQty = (medicineId: string, delta: number) => {
    const med = medicines.find((m) => m.id === medicineId);
    if (!med) return;
    const avail = getAvailableStock(med);

    setCart((prev) =>
      prev
        .map((c) => {
          if (c.medicineId !== medicineId) return c;
          const nextQty = Math.min(avail, c.qty + delta);
          return { ...c, qty: nextQty };
        })
        .filter((c) => c.qty > 0)
    );
  };

  const removeFromCart = (medicineId: string) => {
    setCart((prev) => prev.filter((c) => c.medicineId !== medicineId));
  };

  const handlePrintQueue = () => {
    if (cart.length === 0) {
      toast.error('Belum ada obat yang dipilih.');
      return;
    }
    const order = createOnsiteOrder(cart);
    if (!order) {
      toast.error('Stok tidak cukup. Periksa kembali jumlah obat.');
      return;
    }
    setCreatedOrder(order);
    setCart([]);
    setQuery('');
    toast.success(`Antrean ${order.queueNumber} dikirim ke Gudang.`);
  };

  const handleStartNew = () => {
    setCreatedOrder(null);
    setCart([]);
    setQuery('');
    setStep(0);
  };

  return (
    <PageShell roleName="Pencatatan">
      <Stepper
        steps={STEPS}
        currentStep={step}
        onStepClick={(idx) => {
          if (!createdOrder) setStep(idx);
        }}
      />

      {/* STEP 1: ASYMMETRIC SEARCH LIST (LEFT) + LIVE ACTION PANEL (RIGHT) */}
      {step === 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          <div className="space-y-4">
            <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-4">
              <label
                htmlFor="search-medicine"
                className="block font-display text-[18px] font-black uppercase text-ink mb-2"
              >
                Cari Nama Obat atau Alias
              </label>
              <div className="relative">
                <MagnifyingGlass
                  size={28}
                  weight="bold"
                  className="text-ink absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="search-medicine"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="parasetamol, pct, tolak angin, obh..."
                  className="w-full min-h-[60px] pl-14 pr-4 py-3 text-[20px] font-bold text-ink bg-paper border-[3px] border-ink rounded-[6px]"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="space-y-4" aria-live="polite">
              {filteredMeds.length === 0 ? (
                <div className="bg-surface border-[3px] border-ink rounded-[6px] p-8">
                  <p className="font-display text-[20px] font-black text-ink">
                    Obat "{query}" tidak ditemukan.
                  </p>
                  <p className="text-[18px] font-semibold text-ink mt-1">
                    Coba ejaan lain atau hubungi Apoteker jika ini obat baru.
                  </p>
                </div>
              ) : (
                filteredMeds.slice(0, 20).map((med) => {
                  const inCart = cart.find((c) => c.medicineId === med.id);
                  const avail = getAvailableStock(med);
                  return (
                    <MedicineCard
                      key={med.id}
                      medicine={med}
                      highlighted={Boolean(inCart)}
                      action={
                        inCart ? (
                          <div className="flex items-center gap-2">
                            <BigButton
                              variant="outline"
                              size="icon"
                              aria-label={`Kurangi ${med.name}`}
                              onClick={() => updateCartQty(med.id, -1)}
                              icon={<Minus size={24} weight="bold" />}
                            />
                            <span
                              className="min-w-[52px] text-center font-mono text-[24px] font-bold text-ink tabular-nums"
                              aria-label={`Jumlah ${med.name}: ${inCart.qty}`}
                            >
                              {inCart.qty}
                            </span>
                            <BigButton
                              variant="green"
                              size="icon"
                              aria-label={`Tambah ${med.name}`}
                              disabled={inCart.qty >= avail}
                              onClick={() => updateCartQty(med.id, 1)}
                              icon={<Plus size={24} weight="bold" />}
                            />
                          </div>
                        ) : (
                          <BigButton
                            variant="green"
                            size="secondary"
                            disabled={avail <= 0}
                            onClick={() => addToCart(med.id)}
                            icon={<Plus size={22} weight="bold" />}
                          >
                            {avail <= 0 ? 'HABIS' : 'TAMBAH'}
                          </BigButton>
                        )
                      }
                    />
                  );
                })
              )}
            </div>
          </div>

          {/* Right Sticky Cart & Primary Action Panel */}
          <aside className="lg:sticky lg:top-[92px] bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 space-y-4">
            <div className="pb-3 border-b-[3px] border-ink">
              <h3 className="font-display text-[20px] font-black uppercase text-ink">
                DAFTAR PESANAN
              </h3>
              <p className="font-mono text-[17px] font-bold text-ink mt-1 tabular-nums">
                {cart.length} JENIS · {totalItems} BARANG
              </p>
            </div>

            {cartDetails.length === 0 ? (
              <p className="text-[18px] font-semibold text-ink py-4">
                Belum ada obat dipilih. Pilih obat dari daftar di sebelah kiri.
              </p>
            ) : (
              <ul className="divide-y-[2px] divide-dashed divide-ink max-h-[300px] overflow-y-auto">
                {cartDetails.map(({ med, qty }) => (
                  <li key={med.id} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[17px] font-bold text-ink truncate">{med.name}</span>
                    <span className="font-mono text-[18px] font-bold text-ink whitespace-nowrap tabular-nums">
                      ×{qty}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-3 border-t-[3px] border-ink">
              <p className="font-display text-[15px] font-black uppercase text-ink">
                PERKIRAAN TOTAL
              </p>
              <p className="font-mono text-[28px] font-bold text-ink tabular-nums">
                {formatRupiah(totalPrice)}
              </p>
            </div>

            <BigButton
              variant="green"
              size="primary"
              fullWidth
              disabled={cart.length === 0}
              onClick={() => setStep(1)}
              icon={<ArrowRight size={24} weight="bold" />}
            >
              ATUR JUMLAH
            </BigButton>
          </aside>
        </div>
      )}

      {/* STEP 2: ATUR JUMLAH */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          <div className="space-y-4">
            {cartDetails.length === 0 ? (
              <div className="bg-surface border-[3px] border-ink rounded-[6px] p-8 space-y-4">
                <p className="font-display text-[20px] font-black text-ink">
                  Daftar pesanan kosong.
                </p>
                <BigButton variant="outline" size="secondary" onClick={() => setStep(0)}>
                  KEMBALI CARI OBAT
                </BigButton>
              </div>
            ) : (
              cartDetails.map(({ med, qty }) => {
                const avail = getAvailableStock(med);
                const shortRack = med.rackCode.replace(/^RAK\s*/i, '');
                return (
                  <div
                    key={med.id}
                    className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <MedicineVisual medicine={med} size="sm" />
                      <div className="min-w-0">
                        <span className="inline-block font-mono text-[20px] font-bold bg-paper border-[3px] border-ink px-2.5 py-0.5 rounded-[6px]">
                          RAK {shortRack}
                        </span>
                        <h3 className="font-display text-[20px] font-black text-ink mt-1.5">
                          {med.name}
                        </h3>
                        <p className="text-[18px] text-ink font-mono font-bold tabular-nums">
                          {formatRupiah(med.pricePerUnit)} × {qty} {med.saleUnit} ={' '}
                          {formatRupiah(med.pricePerUnit * qty)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <BigButton
                        variant="outline"
                        size="icon"
                        aria-label={`Kurangi jumlah ${med.name}`}
                        onClick={() => updateCartQty(med.id, -1)}
                        icon={<Minus size={24} weight="bold" />}
                      />
                      <span className="min-w-[54px] text-center font-mono text-[26px] font-bold text-ink tabular-nums">
                        {qty}
                      </span>
                      <BigButton
                        variant="green"
                        size="icon"
                        aria-label={`Tambah jumlah ${med.name}`}
                        disabled={qty >= avail}
                        onClick={() => updateCartQty(med.id, 1)}
                        icon={<Plus size={24} weight="bold" />}
                      />
                      <BigButton
                        variant="red"
                        size="icon"
                        aria-label={`Hapus ${med.name}`}
                        onClick={() => removeFromCart(med.id)}
                        icon={<Trash size={24} weight="bold" />}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <aside className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 space-y-4">
            <p className="font-display text-[16px] font-black uppercase text-ink">
              TOTAL SEMENTARA
            </p>
            <p className="font-mono text-[32px] font-bold text-ink tabular-nums">
              {formatRupiah(totalPrice)}
            </p>
            <div className="space-y-3 pt-2">
              <BigButton
                variant="green"
                size="primary"
                fullWidth
                disabled={cartDetails.length === 0}
                icon={<ArrowRight size={24} weight="bold" />}
                onClick={() => setStep(2)}
              >
                BUAT ANTREAN
              </BigButton>
              <BigButton
                variant="outline"
                size="secondary"
                fullWidth
                icon={<ArrowLeft size={22} weight="bold" />}
                onClick={() => setStep(0)}
              >
                TAMBAH OBAT LAIN
              </BigButton>
            </div>
          </aside>
        </div>
      )}

      {/* STEP 3: BUAT ANTREAN & STRUK THERMAL */}
      {step === 2 &&
        (!createdOrder ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
            <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-6 space-y-4">
              <h3 className="font-display text-[24px] font-black uppercase text-ink pb-3 border-b-[3px] border-ink">
                RINGKASAN PESANAN
              </h3>
              <ul className="divide-y-[2px] divide-dashed divide-ink">
                {cartDetails.map(({ med, qty }) => (
                  <li key={med.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-display text-[20px] font-black text-ink">{med.name}</p>
                      <p className="font-mono text-[17px] font-bold text-ink">
                        {med.rackCode} · {qty} {med.saleUnit}
                      </p>
                    </div>
                    <p className="font-mono text-[20px] font-bold text-ink tabular-nums">
                      {formatRupiah(med.pricePerUnit * qty)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <aside className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 space-y-4">
              <p className="font-display text-[16px] font-black uppercase text-ink">
                PERKIRAAN TOTAL
              </p>
              <p className="font-mono text-[32px] font-bold text-ink tabular-nums">
                {formatRupiah(totalPrice)}
              </p>
              <div className="space-y-3 pt-2">
                <BigButton
                  variant="green"
                  size="primary"
                  fullWidth
                  icon={<Printer size={26} weight="bold" />}
                  onClick={handlePrintQueue}
                >
                  CETAK ANTREAN
                </BigButton>
                <BigButton
                  variant="outline"
                  size="secondary"
                  fullWidth
                  icon={<ArrowLeft size={22} weight="bold" />}
                  onClick={() => setStep(1)}
                >
                  UBAH JUMLAH
                </BigButton>
              </div>
            </aside>
          </div>
        ) : (
          <ThermalReceipt
            headerLabel="NOMOR ANTREAN APOTEK"
            bigCode={createdOrder.queueNumber}
            timestamp={formatDateTime(createdOrder.createdAt)}
            codeTestId="printed-queue-number"
            footer={
              <div className="space-y-4">
                <p className="text-[17px] font-bold text-ink text-center">
                  Stok otomatis dipesan. Nomor tampil di TV saat obat siap dibayar.
                </p>
                <BigButton
                  variant="green"
                  size="primary"
                  fullWidth
                  onClick={handleStartNew}
                  icon={<Plus size={26} weight="bold" />}
                >
                  CATAT PEMBELI BERIKUTNYA
                </BigButton>
              </div>
            }
          >
            <div className="space-y-2">
              <p className="font-display text-[16px] font-black uppercase text-ink">
                OBAT DIPESAN ({createdOrder.items.length} JENIS):
              </p>
              {createdOrder.items.map((item) => (
                <div
                  key={item.medicineId}
                  className="flex items-center justify-between gap-2 text-[17px] font-bold text-ink"
                >
                  <span className="truncate">{item.medicineName}</span>
                  <span className="font-mono whitespace-nowrap tabular-nums">
                    {item.requestedQty} {item.saleUnit}
                  </span>
                </div>
              ))}
            </div>
          </ThermalReceipt>
        ))}
    </PageShell>
  );
};
