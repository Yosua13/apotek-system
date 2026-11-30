import React, { useMemo, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import {
  MagnifyingGlass,
  Plus,
  Minus,
  Truck,
  CheckCircle,
  Money,
  Lock,
  ArrowRight,
  ArrowLeft,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { calculateOrderTotal, getAvailableStock, searchMedicines } from '../utils/pharmacyLogic';
import { formatRupiah, formatTime } from '../utils/format';
import type { DeliveryPaymentType, PaymentMethod } from '../types/pharmacy';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { MedicineCard } from '../components/MedicineCard';
import { BigButton } from '../components/BigButton';
import { BigCheckbox } from '../components/BigCheckbox';
import { StatusBadge } from '../components/StatusBadge';
import { WarningPanel } from '../components/WarningPanel';

export const KasirDeliveryPage: React.FC = () => {
  const medicines = usePharmacyStore((s) => s.medicines);
  const couriers = usePharmacyStore((s) => s.couriers);
  const orders = usePharmacyStore((s) => s.orders);
  const createDeliveryOrder = usePharmacyStore((s) => s.createDeliveryOrder);
  const settleCourierCodOrders = usePharmacyStore((s) => s.settleCourierCodOrders);
  const submitBlindClosing = usePharmacyStore((s) => s.submitBlindClosing);

  const [activeTab, setActiveTab] = useState<'order' | 'setoran' | 'tutup'>('order');

  const [orderStep, setOrderStep] = useState(0);
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<Array<{ medicineId: string; qty: number }>>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [deliveryPayType, setDeliveryPayType] = useState<DeliveryPaymentType>('COD');

  const [selectedCourierId, setSelectedCourierId] = useState<string | null>(null);
  const [checkedOrderIds, setCheckedOrderIds] = useState<string[]>([]);

  const [closingAmounts, setClosingAmounts] = useState<Record<PaymentMethod, string>>({
    Cash: '',
    QRIS: '',
    Transfer: '',
    Kredit: '',
  });
  const [closingDone, setClosingDone] = useState(false);

  const filteredMeds = useMemo(() => searchMedicines(medicines, query), [medicines, query]);

  const courierBalances = useMemo(() => {
    return couriers.map((courier) => {
      const unsettled = orders.filter(
        (o) =>
          o.channel === 'delivery' &&
          o.status === 'terkirim' &&
          o.deliveryPaymentType === 'COD' &&
          o.courierId === courier.id &&
          !o.codSettled
      );
      const balance = unsettled.reduce((s, o) => s + calculateOrderTotal(o.items), 0);
      return { courier, unsettled, balance };
    });
  }, [couriers, orders]);

  const totalPendingCodCouriers = courierBalances.filter((c) => c.balance > 0);
  const activeCourierEntry = courierBalances.find((c) => c.courier.id === selectedCourierId) ?? null;

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const med = medicines.find((m) => m.id === item.medicineId);
      return sum + (med ? med.pricePerUnit * item.qty : 0);
    }, 0);
  }, [cart, medicines]);

  const addToCart = (medicineId: string) => {
    const med = medicines.find((m) => m.id === medicineId);
    if (!med) return;
    const avail = getAvailableStock(med);
    if (avail <= 0) return;
    setCart((prev) => {
      const exists = prev.find((c) => c.medicineId === medicineId);
      if (exists) {
        return prev.map((c) =>
          c.medicineId === medicineId ? { ...c, qty: Math.min(avail, c.qty + 1) } : c
        );
      }
      return [...prev, { medicineId, qty: 1 }];
    });
  };

  const updateCartQty = (medicineId: string, delta: number) => {
    const med = medicines.find((m) => m.id === medicineId);
    if (!med) return;
    const avail = getAvailableStock(med);
    setCart((prev) =>
      prev
        .map((c) =>
          c.medicineId === medicineId ? { ...c, qty: Math.min(avail, c.qty + delta) } : c
        )
        .filter((c) => c.qty > 0)
    );
  };

  const handleSubmitDeliveryOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerAddress.trim()) {
      toast.error('Isi nama pembeli dan alamat pengantaran.');
      return;
    }
    const created = createDeliveryOrder({
      customerName,
      customerPhone,
      customerAddress,
      deliveryPaymentType: deliveryPayType,
      cart,
    });
    if (!created) {
      toast.error('Stok tidak mencukupi. Periksa daftar obat.');
      return;
    }
    toast.success(`Pesanan Delivery ${created.queueNumber} dikirim ke Gudang.`);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setDeliveryPayType('COD');
    setQuery('');
    setOrderStep(0);
  };

  const handleSelectCourier = (courierId: string) => {
    setSelectedCourierId(courierId);
    const entry = courierBalances.find((c) => c.courier.id === courierId);
    setCheckedOrderIds(entry ? entry.unsettled.map((o) => o.id) : []);
  };

  const handleAcceptSetoran = () => {
    if (!selectedCourierId || checkedOrderIds.length === 0) {
      toast.error('Centang minimal 1 pesanan yang uangnya diterima.');
      return;
    }
    const amount = settleCourierCodOrders(selectedCourierId, checkedOrderIds);
    toast.success(`Setoran ${formatRupiah(amount)} diterima. Saldo kurir sekarang Rp 0.`);
    setSelectedCourierId(null);
    setCheckedOrderIds([]);
  };

  const handleBlindClosing = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric: Record<PaymentMethod, number> = {
      Cash: parseInt(closingAmounts.Cash.replace(/\D/g, '') || '0', 10),
      QRIS: parseInt(closingAmounts.QRIS.replace(/\D/g, '') || '0', 10),
      Transfer: parseInt(closingAmounts.Transfer.replace(/\D/g, '') || '0', 10),
      Kredit: parseInt(closingAmounts.Kredit.replace(/\D/g, '') || '0', 10),
    };
    submitBlindClosing('kasir-delivery', numeric, totalPendingCodCouriers.length > 0);
    setClosingDone(true);
    toast.success('Hasil tutup shift Delivery dikirim ke Admin Uang.');
  };

  return (
    <PageShell roleName="Kasir Delivery">
      <Tabs.Root
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'order' | 'setoran' | 'tutup')}
      >
        <Tabs.List
          aria-label="Menu Kasir Delivery"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6"
        >
          <Tabs.Trigger
            value="order"
            className="min-h-[56px] rounded-[6px] border-[3px] border-ink font-display text-[18px] font-black uppercase cursor-pointer tactile-press data-[state=active]:bg-sem-blue data-[state=active]:text-white bg-surface text-ink"
          >
            ORDER TELEPON BARU
          </Tabs.Trigger>
          <Tabs.Trigger
            value="setoran"
            className="min-h-[56px] rounded-[6px] border-[3px] border-ink font-display text-[18px] font-black uppercase cursor-pointer tactile-press data-[state=active]:bg-sem-green data-[state=active]:text-white bg-surface text-ink"
          >
            TERIMA SETORAN ({totalPendingCodCouriers.length})
          </Tabs.Trigger>
          <Tabs.Trigger
            value="tutup"
            className="min-h-[56px] rounded-[6px] border-[3px] border-ink font-display text-[18px] font-black uppercase cursor-pointer tactile-press data-[state=active]:bg-ink data-[state=active]:text-white bg-surface text-ink"
          >
            TUTUP KASIR
          </Tabs.Trigger>
        </Tabs.List>

        {/* TAB 1: ORDER TELEPON */}
        <Tabs.Content value="order" className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Pilih Obat Delivery',
                hint: 'Cari obat pesanan telepon, lalu tekan TAMBAH.',
              },
              {
                title: 'Alamat & Cara Bayar',
                hint: 'Isi nama pembeli, alamat lengkap, lalu pilih COD atau Transfer.',
              },
            ]}
            currentStep={orderStep}
            onStepClick={(idx) => setOrderStep(idx)}
          />

          {orderStep === 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
              <div className="space-y-4">
                <div className="bg-sem-blue text-white border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-4">
                  <label
                    htmlFor="deliv-search"
                    className="block font-display text-[18px] font-black uppercase mb-2"
                  >
                    Cari Obat Pesanan Delivery
                  </label>
                  <div className="relative">
                    <MagnifyingGlass
                      size={26}
                      weight="bold"
                      className="text-ink absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="deliv-search"
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Ketik nama obat atau alias..."
                      className="w-full min-h-[56px] pl-13 pr-4 text-[19px] font-bold bg-surface text-ink border-[3px] border-ink rounded-[6px]"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  {filteredMeds.slice(0, 15).map((med) => {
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
                                icon={<Minus size={22} weight="bold" />}
                              />
                              <span className="min-w-[48px] text-center font-mono text-[24px] font-bold tabular-nums">
                                {inCart.qty}
                              </span>
                              <BigButton
                                variant="blue"
                                size="icon"
                                aria-label={`Tambah ${med.name}`}
                                disabled={inCart.qty >= avail}
                                onClick={() => updateCartQty(med.id, 1)}
                                icon={<Plus size={22} weight="bold" />}
                              />
                            </div>
                          ) : (
                            <BigButton
                              variant="blue"
                              size="secondary"
                              disabled={avail <= 0}
                              onClick={() => addToCart(med.id)}
                              icon={<Plus size={22} weight="bold" />}
                            >
                              TAMBAH
                            </BigButton>
                          )
                        }
                      />
                    );
                  })}
                </div>
              </div>

              <aside className="lg:sticky lg:top-[92px] bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 space-y-4">
                <StatusBadge color="blue" label="DELIVERY" />
                <div className="border-y-[3px] border-ink py-3">
                  <p className="font-mono text-[17px] font-bold text-ink">
                    {cart.length} JENIS OBAT
                  </p>
                  <p className="font-mono text-[30px] font-bold text-ink tabular-nums">
                    {formatRupiah(cartTotal)}
                  </p>
                </div>
                <BigButton
                  variant="blue"
                  size="primary"
                  fullWidth
                  disabled={cart.length === 0}
                  icon={<ArrowRight size={24} weight="bold" />}
                  onClick={() => setOrderStep(1)}
                >
                  ISI ALAMAT
                </BigButton>
              </aside>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitDeliveryOrder}
              className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] overflow-hidden"
            >
              <div className="bg-sem-blue text-white px-6 py-4 border-b-[3px] border-ink flex flex-wrap items-center justify-between gap-3">
                <span className="font-display text-[20px] font-black uppercase">
                  DATA PENGANTARAN DELIVERY
                </span>
                <span className="font-mono text-[24px] font-bold tabular-nums">
                  TOTAL: {formatRupiah(cartTotal)}
                </span>
              </div>

              <div className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="cust-name"
                      className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
                    >
                      Nama Pembeli
                    </label>
                    <input
                      id="cust-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ibu Siti Aminah"
                      className="w-full min-h-[54px] px-4 text-[19px] font-semibold text-ink bg-paper border-[3px] border-ink rounded-[6px]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cust-phone"
                      className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
                    >
                      Nomor Telepon / WhatsApp
                    </label>
                    <input
                      id="cust-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0812-3456-7890"
                      className="w-full min-h-[54px] px-4 text-[19px] font-mono font-bold text-ink bg-paper border-[3px] border-ink rounded-[6px]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cust-addr"
                    className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
                  >
                    Alamat Lengkap Pengantaran
                  </label>
                  <textarea
                    id="cust-addr"
                    required
                    rows={3}
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Jl. Mawar No. 21, dekat SDN 02 Sukamaju"
                    className="w-full p-4 text-[19px] font-semibold text-ink bg-paper border-[3px] border-ink rounded-[6px]"
                  />
                </div>

                <div>
                  <p className="font-display text-[17px] font-black uppercase text-ink mb-2">
                    Cara Bayar Pembeli
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {(['COD', 'Transfer'] as DeliveryPaymentType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDeliveryPayType(t)}
                        aria-pressed={deliveryPayType === t}
                        className={`min-h-[64px] rounded-[6px] border-[3px] border-ink font-display text-[19px] font-black uppercase cursor-pointer tactile-press ${
                          deliveryPayType === t
                            ? 'bg-sem-blue text-white'
                            : 'bg-paper text-ink'
                        }`}
                      >
                        {t === 'COD' ? 'COD (TUNAI KE KURIR)' : 'TRANSFER BANK'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t-[3px] border-ink">
                  <BigButton
                    variant="outline"
                    size="secondary"
                    icon={<ArrowLeft size={22} weight="bold" />}
                    onClick={() => setOrderStep(0)}
                  >
                    UBAH OBAT
                  </BigButton>
                  <BigButton
                    type="submit"
                    variant="blue"
                    size="primary"
                    icon={<Truck size={26} weight="bold" />}
                    className="w-full sm:w-auto"
                  >
                    KIRIM KE GUDANG
                  </BigButton>
                </div>
              </div>
            </form>
          )}
        </Tabs.Content>

        {/* TAB 2: TERIMA SETORAN KURIR */}
        <Tabs.Content value="setoran" className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Pilih Kurir',
                hint: 'Kartu MERAH artinya kurir masih memegang uang COD yang belum disetor.',
              },
              {
                title: 'Terima Uang Tunai',
                hint: 'Centang pesanan yang disetorkan kurir, lalu tekan TERIMA SETORAN.',
              },
            ]}
            currentStep={activeCourierEntry ? 1 : 0}
            onStepClick={(idx) => {
              if (idx === 0) setSelectedCourierId(null);
            }}
          />

          {!activeCourierEntry ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {courierBalances.map(({ courier, unsettled, balance }) => {
                const hasDebt = balance > 0;
                return (
                  <button
                    key={courier.id}
                    type="button"
                    onClick={() => handleSelectCourier(courier.id)}
                    className={`text-left border-[3px] border-ink rounded-[6px] p-5 cursor-pointer tactile-press space-y-4 ${
                      hasDebt ? 'bg-sem-red text-white' : 'bg-surface text-ink'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`font-display text-[22px] font-black uppercase ${
                          hasDebt ? 'text-white' : 'text-ink'
                        }`}
                      >
                        {courier.name}
                      </h3>
                      <span
                        className={`font-display text-[14px] font-black uppercase px-2 py-0.5 border-[2px] rounded-[4px] ${
                          hasDebt
                            ? 'border-white text-white'
                            : 'border-ink bg-sem-green text-white'
                        }`}
                      >
                        {hasDebt ? 'BELUM SETOR' : 'LUNAS'}
                      </span>
                    </div>
                    <div>
                      <p className="font-display text-[14px] font-black uppercase">
                        SALDO MENGGANTUNG
                      </p>
                      <p className="font-mono text-[32px] font-bold leading-tight tabular-nums whitespace-nowrap">
                        {formatRupiah(balance)}
                      </p>
                      <p className="font-mono text-[16px] font-bold mt-1">
                        {unsettled.length} PESANAN COD
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-[3px] border-ink">
                <div>
                  <h3 className="font-display text-[24px] font-black uppercase text-ink">
                    SETORAN: {activeCourierEntry.courier.name}
                  </h3>
                  <p className="font-mono text-[24px] font-bold text-ink tabular-nums">
                    SALDO: {formatRupiah(activeCourierEntry.balance)}
                  </p>
                </div>
                <BigButton
                  variant="outline"
                  size="secondary"
                  icon={<ArrowLeft size={22} weight="bold" />}
                  onClick={() => setSelectedCourierId(null)}
                >
                  PILIH KURIR LAIN
                </BigButton>
              </div>

              {activeCourierEntry.unsettled.length === 0 ? (
                <p className="font-display text-[20px] font-black text-ink py-4">
                  Tidak ada uang COD menggantung pada kurir ini (Rp 0).
                </p>
              ) : (
                <>
                  <div className="space-y-3">
                    {activeCourierEntry.unsettled.map((ord) => {
                      const amt = calculateOrderTotal(ord.items);
                      const checked = checkedOrderIds.includes(ord.id);
                      return (
                        <div
                          key={ord.id}
                          className="border-[3px] border-ink rounded-[6px] bg-paper p-4 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-4">
                            <BigCheckbox
                              checked={checked}
                              onCheckedChange={(val) =>
                                setCheckedOrderIds((prev) =>
                                  val ? [...prev, ord.id] : prev.filter((id) => id !== ord.id)
                                )
                              }
                              ariaLabel={`Pilih setoran pesanan ${ord.queueNumber}`}
                            />
                            <div>
                              <p className="font-mono text-[20px] font-bold text-ink">
                                {ord.queueNumber} · {ord.customerName}
                              </p>
                              <p className="font-mono text-[16px] font-bold text-ink">
                                TERKIRIM {ord.deliveredAt ? formatTime(ord.deliveredAt) : '-'}
                              </p>
                            </div>
                          </div>
                          <p className="font-mono text-[24px] font-bold text-ink tabular-nums whitespace-nowrap">
                            {formatRupiah(amt)}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end pt-2">
                    <BigButton
                      variant="green"
                      size="primary"
                      disabled={checkedOrderIds.length === 0}
                      icon={<Money size={28} weight="bold" />}
                      onClick={handleAcceptSetoran}
                      className="w-full sm:w-auto"
                    >
                      TERIMA SETORAN
                    </BigButton>
                  </div>
                </>
              )}
            </div>
          )}
        </Tabs.Content>

        {/* TAB 3: TUTUP SHIFT */}
        <Tabs.Content value="tutup" className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Cek Setoran & Hitung Uang',
                hint: 'Pastikan semua kurir sudah setor, lalu masukkan angka fisik tanpa melihat angka sistem.',
              },
              {
                title: 'Tutup Shift Selesai',
                hint: 'Rekap setoran Delivery dikirim ke Admin Uang.',
              },
            ]}
            currentStep={closingDone ? 1 : 0}
          />

          {totalPendingCodCouriers.length > 0 && !closingDone && (
            <WarningPanel
              title={`Masih ada ${totalPendingCodCouriers.length} kurir belum setor uang COD!`}
              message={totalPendingCodCouriers
                .map((c) => `${c.courier.name} (${formatRupiah(c.balance)})`)
                .join(', ')}
            />
          )}

          {!closingDone ? (
            <form
              onSubmit={handleBlindClosing}
              className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-6 space-y-5"
            >
              <div className="bg-paper border-[3px] border-ink rounded-[6px] p-4 flex items-center gap-3">
                <Lock size={26} weight="bold" className="shrink-0" aria-hidden="true" />
                <p className="text-[19px] font-bold text-ink">
                  Tutup Kasir Buta: isi angka fisik & mutasi Delivery hari ini.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {(['Cash', 'QRIS', 'Transfer', 'Kredit'] as PaymentMethod[]).map((method) => (
                  <div key={method}>
                    <label
                      htmlFor={`deliv-close-${method}`}
                      className="block font-display text-[19px] font-black uppercase text-ink mb-2"
                    >
                      TOTAL {method} DELIVERY (RP)
                    </label>
                    <input
                      id={`deliv-close-${method}`}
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

              <div className="flex justify-end">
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
                <span>TUTUP KASIR DELIVERY TERKIRIM</span>
              </div>
              <div>
                <BigButton
                  variant="outline"
                  size="secondary"
                  onClick={() => {
                    setClosingDone(false);
                    setClosingAmounts({ Cash: '', QRIS: '', Transfer: '', Kredit: '' });
                  }}
                >
                  KEMBALI
                </BigButton>
              </div>
            </div>
          )}
        </Tabs.Content>
      </Tabs.Root>
    </PageShell>
  );
};
