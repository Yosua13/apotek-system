import React, { useMemo, useState } from 'react';
import {
  FileText,
  Copy,
  DownloadSimple,
  CheckCircle,
  PaperPlaneTilt,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { downloadTextFile, formatDate, formatRupiah } from '../utils/format';
import type { PurchaseOrder } from '../types/pharmacy';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { BigButton } from '../components/BigButton';
import { StatusBadge } from '../components/StatusBadge';
import { WarningPanel } from '../components/WarningPanel';

function buildWhatsAppText(po: PurchaseOrder): string {
  const lines = [
    `*SURAT PESANAN OBAT (${po.poNumber})*`,
    `Kepada: ${po.supplierName}`,
    `Tanggal: ${formatDate(po.createdAt)}`,
    '',
    'Mohon dikirimkan obat berikut:',
    ...po.items.map(
      (it, idx) =>
        `${idx + 1}. ${it.medicineName} — ${it.orderedBoxes} Box (@ ${formatRupiah(it.buyPricePerBox)})`
    ),
    '',
    po.warehouseMemo ? `Catatan Gudang: ${po.warehouseMemo}` : '',
    'Terima kasih.',
  ].filter(Boolean);
  return lines.join('\n');
}

export const PembelianPage: React.FC = () => {
  const defektaBatches = usePharmacyStore((s) => s.defektaBatches);
  const purchaseOrders = usePharmacyStore((s) => s.purchaseOrders);
  const suppliers = usePharmacyStore((s) => s.suppliers);
  const issuePOFromApprovedDefekta = usePharmacyStore((s) => s.issuePOFromApprovedDefekta);
  const issueDraftPO2 = usePharmacyStore((s) => s.issueDraftPO2);

  const [supplierOverrides, setSupplierOverrides] = useState<Record<string, string>>({});
  const [po2SupplierChoice, setPo2SupplierChoice] = useState<Record<string, string>>({});
  const [recentlyIssued, setRecentlyIssued] = useState<PurchaseOrder[]>([]);

  const approvedBatches = useMemo(
    () => defektaBatches.filter((b) => b.status === 'disetujui'),
    [defektaBatches]
  );

  const draftPO2List = useMemo(
    () => purchaseOrders.filter((p) => p.status === 'draft_po2'),
    [purchaseOrders]
  );

  const issuedPOs = useMemo(
    () => purchaseOrders.filter((p) => p.status !== 'draft_po2'),
    [purchaseOrders]
  );

  const handleCopyWhatsApp = async (po: PurchaseOrder) => {
    const text = buildWhatsAppText(po);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Teks ${po.poNumber} disalin. Siap tempel di WhatsApp supplier.`);
    } catch {
      toast.success(`Teks ${po.poNumber} siap dikirim ke WhatsApp supplier.`);
    }
  };

  const handleDownloadPdf = (po: PurchaseOrder) => {
    const content = buildWhatsAppText(po).replace(/\*/g, '');
    downloadTextFile(`${po.poNumber}.txt`, content);
    toast.success(`Dokumen ${po.poNumber} berhasil diunduh.`);
  };

  const handleIssueApprovedBatch = (batchId: string) => {
    const created = issuePOFromApprovedDefekta(batchId, supplierOverrides);
    if (created.length === 0) return;
    setRecentlyIssued(created);
    toast.success(`${created.length} Surat PO berhasil diterbitkan ke supplier.`);
  };

  const handleIssuePO2 = (po: PurchaseOrder) => {
    const targetSupplierId = po2SupplierChoice[po.id] || po.supplierId;
    const issued = issueDraftPO2(po.id, targetSupplierId);
    if (!issued) return;
    setRecentlyIssued([issued]);
    toast.success(`${issued.poNumber} berhasil diterbitkan ke ${issued.supplierName}.`);
  };

  const currentStep = recentlyIssued.length > 0 ? 1 : 0;

  return (
    <PageShell roleName="Pembelian">
      <Stepper
        steps={[
          {
            title: 'Kelompokkan & Terbitkan PO',
            hint: 'Pilih supplier untuk daftar yang sudah disetujui Apoteker atau Draft PO2 dari Gudang, lalu tekan TERBITKAN PO.',
          },
          {
            title: 'Kirim ke Supplier',
            hint: 'Salin teks untuk WhatsApp atau unduh dokumen PO untuk dikirim ke supplier.',
          },
        ]}
        currentStep={currentStep}
      />

      {/* RECENTLY ISSUED PO ACTION BANNER */}
      {recentlyIssued.length > 0 && (
        <section className="label-card overflow-hidden mb-6">
          <div className="bg-sem-green text-white px-5 py-4 border-b-[3px] border-ink flex items-center gap-3">
            <CheckCircle size={32} weight="bold" className="shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-[24px] font-black uppercase text-white leading-tight">
                PO Berhasil Diterbitkan
              </h2>
              <p className="text-[18px] font-semibold text-white">
                Kirim pesanan ini ke supplier melalui tombol di bawah.
              </p>
            </div>
          </div>

          <div className="p-5 bg-paper space-y-3">
            {recentlyIssued.map((po) => (
              <div
                key={po.id}
                className="bg-surface border-[3px] border-ink rounded-[6px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-mono text-[22px] font-bold text-ink">{po.poNumber}</p>
                  <p className="text-[18px] font-bold text-ink">{po.supplierName}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <BigButton
                    variant="green"
                    size="secondary"
                    icon={<Copy size={20} weight="bold" />}
                    onClick={() => handleCopyWhatsApp(po)}
                  >
                    Salin untuk WhatsApp
                  </BigButton>
                  <BigButton
                    variant="outline"
                    size="secondary"
                    icon={<DownloadSimple size={20} weight="bold" />}
                    onClick={() => handleDownloadPdf(po)}
                  >
                    Unduh PDF
                  </BigButton>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 1: DRAFT PO2 OTOMATIS DARI BARANG KURANG GUDANG */}
      {draftPO2List.length > 0 && (
        <section className="space-y-4 mb-8">
          <h2 className="font-display text-[24px] font-black uppercase text-ink">
            Draft PO2 Otomatis (Barang Kurang dari Gudang)
          </h2>

          {draftPO2List.map((po2) => {
            const chosenSup = po2SupplierChoice[po2.id] || po2.supplierId;
            return (
              <article key={po2.id} className="label-card overflow-hidden">
                <div className="bg-sem-yellow text-ink px-5 py-4 border-b-[3px] border-ink flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-[24px] font-bold text-ink">
                      {po2.poNumber}
                    </span>
                    {po2.parentPoNumber && (
                      <p className="text-[17px] font-bold text-ink">
                        Sisa kekurangan dari {po2.parentPoNumber}
                      </p>
                    )}
                  </div>
                  <StatusBadge color="yellow" label="Draft PO2 Otomatis" />
                </div>

                <div className="p-5 space-y-4">
                  {po2.warehouseMemo && (
                    <WarningPanel
                      tone="yellow"
                      title="Memo Gudang"
                      message={po2.warehouseMemo}
                    />
                  )}

                  <ul className="divide-y-[3px] divide-ink border-[3px] border-ink rounded-[6px] bg-paper">
                    {po2.items.map((it) => (
                      <li
                        key={it.medicineId}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-[18px]"
                      >
                        <span className="font-bold text-ink">{it.medicineName}</span>
                        <span className="font-mono text-[20px] font-bold text-ink tabular-nums whitespace-nowrap">
                          {it.orderedBoxes} Box
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2 border-t-[3px] border-ink">
                    <div className="flex-1">
                      <label
                        htmlFor={`po2-sup-${po2.id}`}
                        className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
                      >
                        Pilih Supplier Tujuan PO2
                      </label>
                      <select
                        id={`po2-sup-${po2.id}`}
                        value={chosenSup}
                        onChange={(e) =>
                          setPo2SupplierChoice((prev) => ({ ...prev, [po2.id]: e.target.value }))
                        }
                        className="w-full min-h-[54px] px-4 text-[18px] font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
                      >
                        {suppliers.map((sup) => (
                          <option key={sup.id} value={sup.id}>
                            {sup.name} (Tempo {sup.termDays} hari)
                          </option>
                        ))}
                      </select>
                    </div>

                    <BigButton
                      variant="green"
                      size="primary"
                      icon={<PaperPlaneTilt size={24} weight="bold" />}
                      onClick={() => handleIssuePO2(po2)}
                    >
                      TERBITKAN PO
                    </BigButton>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* SECTION 2: DAFTAR DISETUJUI APOTEKER */}
      <section className="space-y-4 mb-8">
        <h2 className="font-display text-[24px] font-black uppercase text-ink">
          Daftar Disetujui Apoteker ({approvedBatches.length})
        </h2>

        {approvedBatches.length === 0 ? (
          <div className="label-flat p-6 text-center">
            <p className="text-[19px] font-bold text-ink">
              Belum ada usulan baru yang disetujui Apoteker.
            </p>
            <p className="text-[18px] font-semibold text-ink mt-1">
              Apoteker perlu menekan SETUJUI di menu Persetujuan Pembelian terlebih dahulu.
            </p>
          </div>
        ) : (
          approvedBatches.map((batch) => (
            <article key={batch.id} className="label-card overflow-hidden">
              <div className="bg-paper border-b-[3px] border-ink px-5 py-4 flex items-center justify-between gap-3">
                <h3 className="font-display text-[20px] font-black uppercase text-ink">
                  Kelompokkan ke Supplier ({batch.items.length} Obat)
                </h3>
                <StatusBadge color="green" label="Disetujui Apoteker" />
              </div>

              <div className="p-5 space-y-4">
                <div className="space-y-3">
                  {batch.items.map((item) => {
                    const supId = supplierOverrides[item.medicineId] || item.supplierId;
                    return (
                      <div
                        key={item.medicineId}
                        className="bg-paper border-[3px] border-ink rounded-[6px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-display text-[20px] font-black text-ink">
                            {item.medicineName}
                          </p>
                          <p className="font-mono text-[18px] font-bold text-ink tabular-nums">
                            Jumlah pesan: {item.suggestedBoxes} Box
                          </p>
                        </div>

                        <div className="min-w-[260px]">
                          <label
                            htmlFor={`sup-${batch.id}-${item.medicineId}`}
                            className="sr-only"
                          >
                            Supplier untuk {item.medicineName}
                          </label>
                          <select
                            id={`sup-${batch.id}-${item.medicineId}`}
                            value={supId}
                            onChange={(e) =>
                              setSupplierOverrides((prev) => ({
                                ...prev,
                                [item.medicineId]: e.target.value,
                              }))
                            }
                            className="w-full min-h-[50px] px-3 text-[17px] font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
                          >
                            {suppliers.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2 border-t-[3px] border-ink">
                  <BigButton
                    variant="green"
                    size="primary"
                    icon={<FileText size={24} weight="bold" />}
                    onClick={() => handleIssueApprovedBatch(batch.id)}
                  >
                    TERBITKAN PO
                  </BigButton>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {/* SECTION 3: RIWAYAT PO TERBIT */}
      <section className="space-y-3">
        <h2 className="font-display text-[24px] font-black uppercase text-ink">
          PO yang Sudah Diterbitkan
        </h2>
        {issuedPOs.map((po) => (
          <div
            key={po.id}
            className="label-flat p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-[22px] font-bold text-ink">{po.poNumber}</span>
                <StatusBadge
                  color={
                    po.status === 'diterima_penuh'
                      ? 'green'
                      : po.status === 'diterima_parsial'
                        ? 'yellow'
                        : 'blue'
                  }
                  label={
                    po.status === 'diterima_penuh'
                      ? 'Diterima Penuh'
                      : po.status === 'diterima_parsial'
                        ? 'Diterima Sebagian'
                        : 'Sudah Terbit'
                  }
                />
              </div>
              <p className="text-[18px] font-bold text-ink mt-1">{po.supplierName}</p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <BigButton
                variant="outline"
                size="secondary"
                icon={<Copy size={20} weight="bold" />}
                onClick={() => handleCopyWhatsApp(po)}
              >
                Salin untuk WhatsApp
              </BigButton>
              <BigButton
                variant="outline"
                size="secondary"
                icon={<DownloadSimple size={20} weight="bold" />}
                onClick={() => handleDownloadPdf(po)}
              >
                Unduh PDF
              </BigButton>
            </div>
          </div>
        ))}
      </section>
    </PageShell>
  );
};
