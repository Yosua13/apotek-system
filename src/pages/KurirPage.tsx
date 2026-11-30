import React, { useMemo, useState } from 'react';
import {
  Moped,
  MapPin,
  Phone,
  Camera,
  CheckCircle,
  Clock,
  UploadSimple,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { calculateOrderTotal } from '../utils/pharmacyLogic';
import { formatRupiah, formatTime } from '../utils/format';
import type { Order } from '../types/pharmacy';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { BigButton } from '../components/BigButton';
import { StatusBadge } from '../components/StatusBadge';
import { DialogModal } from '../components/DialogModal';
import { WarningPanel } from '../components/WarningPanel';

export const KurirPage: React.FC = () => {
  const couriers = usePharmacyStore((s) => s.couriers);
  const orders = usePharmacyStore((s) => s.orders);
  const claimDeliveryOrder = usePharmacyStore((s) => s.claimDeliveryOrder);
  const completeDeliveryOrder = usePharmacyStore((s) => s.completeDeliveryOrder);

  const [courierId, setCourierId] = useState<string>(couriers[0]?.id ?? 'kur-1');
  const [deliveringOrder, setDeliveringOrder] = useState<Order | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [recentCodNotice, setRecentCodNotice] = useState<{
    queueNumber: string;
    amount: number;
  } | null>(null);

  const activeCourier = couriers.find((c) => c.id === courierId) ?? couriers[0];

  const readyToPick = useMemo(
    () => orders.filter((o) => o.channel === 'delivery' && o.status === 'siap_antar'),
    [orders]
  );

  const myActiveDeliveries = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.channel === 'delivery' &&
          o.status === 'sedang_diantar' &&
          o.courierId === courierId
      ),
    [orders, courierId]
  );

  const myUnsettledCodBalance = useMemo(() => {
    return orders
      .filter(
        (o) =>
          o.channel === 'delivery' &&
          o.status === 'terkirim' &&
          o.deliveryPaymentType === 'COD' &&
          o.courierId === courierId &&
          !o.codSettled
      )
      .reduce((sum, o) => sum + calculateOrderTotal(o.items), 0);
  }, [orders, courierId]);

  const handleClaim = (order: Order) => {
    claimDeliveryOrder(order.id, courierId);
    toast.success(`Pesanan ${order.queueNumber} dikunci atas nama ${activeCourier.name}.`);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmDelivered = () => {
    if (!deliveringOrder) return;
    if (!proofPreview) {
      toast.error('Unggah 1 foto bukti serah terima terlebih dahulu.');
      return;
    }

    const total = calculateOrderTotal(deliveringOrder.items);
    const isCod = deliveringOrder.deliveryPaymentType === 'COD';
    completeDeliveryOrder(deliveringOrder.id, proofPreview);

    if (isCod) {
      setRecentCodNotice({ queueNumber: deliveringOrder.queueNumber, amount: total });
      toast.warning(`Terkirim. Setor uang COD ${formatRupiah(total)} ke Kasir Delivery.`);
    } else {
      setRecentCodNotice(null);
      toast.success(`Pesanan ${deliveringOrder.queueNumber} (Transfer) selesai diantar.`);
    }

    setDeliveringOrder(null);
    setProofPreview(null);
  };

  const currentStep = myActiveDeliveries.length > 0 ? 1 : 0;

  return (
    <PageShell roleName="Kurir" narrowMobile>
      <Stepper
        steps={[
          {
            title: 'Ambil Paket',
            hint: 'Pilih nama Anda, lalu tekan AMBIL ANTAR pada paket yang akan dibawa.',
          },
          {
            title: 'Antar & Foto Bukti',
            hint: 'Setibanya di alamat pembeli, tekan TERKIRIM lalu unggah 1 foto bukti.',
          },
        ]}
        currentStep={currentStep}
      />

      {/* Courier Identity Selector + Pending COD Balance */}
      <section className="label-card p-4 mb-5 space-y-3">
        <div>
          <label
            htmlFor="select-courier"
            className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
          >
            Nama Kurir Bertugas
          </label>
          <select
            id="select-courier"
            value={courierId}
            onChange={(e) => {
              setCourierId(e.target.value);
              setRecentCodNotice(null);
            }}
            className="w-full min-h-[54px] px-4 text-[19px] font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
          >
            {couriers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div
          className={`rounded-[6px] border-[3px] border-ink p-3.5 flex flex-wrap items-center justify-between gap-2 ${
            myUnsettledCodBalance > 0
              ? 'bg-sem-red text-white'
              : 'bg-sem-green text-white'
          }`}
        >
          <span className="font-display text-[17px] font-black uppercase">
            Uang COD Harus Disetor:
          </span>
          <span
            data-testid="courier-cod-balance"
            className="font-mono text-[22px] sm:text-[24px] font-bold tabular-nums whitespace-nowrap shrink-0"
          >
            {formatRupiah(myUnsettledCodBalance)}
          </span>
        </div>
      </section>

      {recentCodNotice && (
        <WarningPanel
          tone="yellow"
          title={`Pesanan ${recentCodNotice.queueNumber} Terkirim`}
          message={`Uang yang harus disetor: ${formatRupiah(recentCodNotice.amount)}`}
          className="mb-5"
        />
      )}

      {/* Active Deliveries Claimed by This Courier */}
      {myActiveDeliveries.length > 0 && (
        <section className="space-y-4 mb-6" aria-label="Pesanan sedang diantar">
          <h2 className="font-display text-[24px] font-black uppercase text-ink">
            Sedang Anda Antar
          </h2>
          {myActiveDeliveries.map((ord) => {
            const total = calculateOrderTotal(ord.items);
            return (
              <article key={ord.id} className="label-card overflow-hidden">
                <div className="bg-sem-blue text-white px-4 py-3 border-b-[3px] border-ink flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[28px] font-bold leading-none tabular-nums">
                      {ord.queueNumber}
                    </p>
                    <p className="text-[15px] font-bold mt-1 inline-flex items-center gap-1.5">
                      <Clock size={16} weight="bold" aria-hidden="true" />
                      <span>
                        {ord.courierName} · {ord.claimedAt ? formatTime(ord.claimedAt) : '-'}
                      </span>
                    </p>
                  </div>
                  <StatusBadge
                    color={ord.deliveryPaymentType === 'COD' ? 'yellow' : 'green'}
                    label={ord.deliveryPaymentType === 'COD' ? 'COD Tunai' : 'Transfer'}
                  />
                </div>

                <div className="p-4 space-y-4">
                  <div className="space-y-1.5 text-[18px] text-ink">
                    <p className="font-display text-[20px] font-black">{ord.customerName}</p>
                    <p className="flex items-start gap-2 font-semibold">
                      <MapPin size={22} weight="bold" className="shrink-0 mt-0.5 text-ink" aria-hidden="true" />
                      <span>{ord.customerAddress}</span>
                    </p>
                    {ord.customerPhone && (
                      <p className="flex items-center gap-2 font-mono font-bold">
                        <Phone size={20} weight="bold" className="shrink-0 text-ink" aria-hidden="true" />
                        <span>{ord.customerPhone}</span>
                      </p>
                    )}
                  </div>

                  <div className="bg-paper border-[3px] border-ink rounded-[6px] p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-[16px] font-black uppercase text-ink">
                      {ord.deliveryPaymentType === 'COD' ? 'Tagih Tunai COD:' : 'Sudah Transfer:'}
                    </span>
                    <span className="font-mono text-[22px] font-bold text-ink tabular-nums whitespace-nowrap shrink-0">
                      {formatRupiah(total)}
                    </span>
                  </div>

                  <BigButton
                    variant="green"
                    size="primary"
                    fullWidth
                    icon={<Camera size={24} weight="bold" />}
                    onClick={() => {
                      setDeliveringOrder(ord);
                      setProofPreview(null);
                    }}
                  >
                    TERKIRIM
                  </BigButton>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Ready to Pick (Blue Delivery Header Band Cards) */}
      <section className="space-y-4" aria-label="Pesanan siap antar">
        <h2 className="font-display text-[24px] font-black uppercase text-ink">
          Paket Siap Antar ({readyToPick.length})
        </h2>

        {readyToPick.length === 0 ? (
          <div className="label-flat p-6 text-center">
            <p className="text-[19px] font-bold text-ink">
              Belum ada paket baru dari Gudang.
            </p>
          </div>
        ) : (
          readyToPick.map((ord) => {
            const total = calculateOrderTotal(ord.items);
            return (
              <article key={ord.id} className="label-card overflow-hidden">
                <div className="bg-sem-blue text-white px-4 py-3 border-b-[3px] border-ink flex items-center justify-between gap-2">
                  <p className="font-mono text-[28px] font-bold leading-none tabular-nums">
                    {ord.queueNumber}
                  </p>
                  <StatusBadge
                    color={ord.deliveryPaymentType === 'COD' ? 'yellow' : 'green'}
                    label={ord.deliveryPaymentType ?? 'COD'}
                  />
                </div>

                <div className="p-4 space-y-3">
                  <p className="font-display text-[20px] font-black text-ink">
                    {ord.customerName}
                  </p>

                  <p className="text-[18px] font-semibold text-ink flex items-start gap-2">
                    <MapPin size={22} weight="bold" className="shrink-0 mt-0.5 text-ink" aria-hidden="true" />
                    <span>{ord.customerAddress}</span>
                  </p>

                  <div className="bg-paper border-[3px] border-ink rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[17px] font-bold text-ink tabular-nums">
                      {ord.items.length} obat
                    </span>
                    <span className="font-mono text-[20px] font-bold text-ink tabular-nums whitespace-nowrap shrink-0">
                      {formatRupiah(total)}
                    </span>
                  </div>

                  <BigButton
                    variant="blue"
                    size="primary"
                    fullWidth
                    icon={<Moped size={24} weight="bold" />}
                    onClick={() => handleClaim(ord)}
                  >
                    AMBIL ANTAR
                  </BigButton>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Proof of Delivery Modal */}
      <DialogModal
        open={Boolean(deliveringOrder)}
        onOpenChange={(open) => {
          if (!open) {
            setDeliveringOrder(null);
            setProofPreview(null);
          }
        }}
        title={`Bukti Pengantaran ${deliveringOrder?.queueNumber ?? ''}`}
        description="Unggah 1 foto bukti serah terima obat (atau bukti transfer) sebelum menyelesaikan pesanan."
        maxWidthClass="max-w-lg"
      >
        {deliveringOrder && (
          <div className="space-y-5">
            <div>
              <label
                htmlFor="proof-photo-input"
                className="flex flex-col items-center justify-center gap-2 min-h-[124px] border-[3px] border-dashed border-ink rounded-[6px] p-5 bg-paper cursor-pointer text-center"
              >
                <UploadSimple size={32} weight="bold" className="text-ink" aria-hidden="true" />
                <span className="font-display text-[19px] font-black uppercase text-ink">
                  {proofPreview ? 'Ganti Foto Bukti' : 'Pilih atau Ambil Foto Bukti'}
                </span>
                <span className="text-[16px] font-semibold text-ink">Wajib 1 foto (JPG/PNG)</span>
                <input
                  id="proof-photo-input"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </label>
            </div>

            {proofPreview && (
              <div className="rounded-[6px] border-[3px] border-ink overflow-hidden bg-paper">
                <img
                  src={proofPreview}
                  alt="Pratinjau foto bukti pengantaran"
                  className="w-full max-h-60 object-contain bg-paper"
                />
              </div>
            )}

            {deliveringOrder.deliveryPaymentType === 'COD' && (
              <WarningPanel
                tone="yellow"
                title="Tagihan Tunai COD"
                message={`Uang yang harus disetor: ${formatRupiah(
                  calculateOrderTotal(deliveringOrder.items)
                )}`}
              />
            )}

            <div className="flex flex-col sm:flex-row justify-end gap-3">
              <BigButton
                variant="outline"
                size="secondary"
                onClick={() => {
                  setDeliveringOrder(null);
                  setProofPreview(null);
                }}
              >
                Batal
              </BigButton>
              <BigButton
                variant="green"
                size="primary"
                disabled={!proofPreview}
                icon={<CheckCircle size={24} weight="bold" />}
                onClick={handleConfirmDelivered}
              >
                SIMPAN TERKIRIM
              </BigButton>
            </div>
          </div>
        )}
      </DialogModal>
    </PageShell>
  );
};
