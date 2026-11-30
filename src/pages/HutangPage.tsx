import React, { useMemo, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import {
  CheckCircle,
  Printer,
  CalendarBlank,
  ArrowLeft,
  Money,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { evaluateThreeWayMatch, getDueDateStatus } from '../utils/pharmacyLogic';
import { formatDate, formatRupiah } from '../utils/format';
import type { PayableDebt } from '../types/pharmacy';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { BigButton } from '../components/BigButton';
import { StatusBadge } from '../components/StatusBadge';
import { WarningPanel } from '../components/WarningPanel';
import { ThermalReceipt } from '../components/ThermalReceipt';

export const HutangPage: React.FC = () => {
  const debts = usePharmacyStore((s) => s.debts);
  const updateDebtInvoiceChecks = usePharmacyStore((s) => s.updateDebtInvoiceChecks);
  const issueTTF = usePharmacyStore((s) => s.issueTTF);
  const markDebtPaid = usePharmacyStore((s) => s.markDebtPaid);

  const [activeTab, setActiveTab] = useState<'matching' | 'kalender'>('matching');
  const [selectedDebtId, setSelectedDebtId] = useState<string | null>(null);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [printedTtf, setPrintedTtf] = useState<PayableDebt | null>(null);

  const draftDebts = useMemo(() => debts.filter((d) => d.status === 'draft_hutang'), [debts]);
  const scheduledDebts = useMemo(
    () =>
      debts
        .filter((d) => d.status !== 'draft_hutang')
        .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()),
    [debts]
  );

  const selectedDebt = useMemo(
    () => debts.find((d) => d.id === selectedDebtId) ?? null,
    [debts, selectedDebtId]
  );

  const matchResult = useMemo(
    () => (selectedDebt ? evaluateThreeWayMatch(selectedDebt.items) : null),
    [selectedDebt]
  );

  const handleInvoiceFieldChange = (
    medicineId: string,
    field: 'invoiceBoxes' | 'invoicePricePerBox',
    rawVal: string
  ) => {
    if (!selectedDebt) return;
    const val = Math.max(0, parseInt(rawVal || '0', 10));
    const nextUpdates = selectedDebt.items.map((it) => ({
      medicineId: it.medicineId,
      invoiceBoxes:
        it.medicineId === medicineId && field === 'invoiceBoxes' ? val : it.invoiceBoxes,
      invoicePricePerBox:
        it.medicineId === medicineId && field === 'invoicePricePerBox'
          ? val
          : it.invoicePricePerBox,
    }));
    updateDebtInvoiceChecks(selectedDebt.id, nextUpdates);
  };

  const handlePrintTtf = () => {
    if (!selectedDebt || !matchResult) return;
    if (matchResult.hasOverbilling) {
      toast.error('Faktur melebihi barang yang diterima. Kembalikan ke collector.');
      return;
    }
    if (!invoiceNumber.trim()) {
      toast.error('Masukkan nomor faktur fisik dari collector terlebih dahulu.');
      return;
    }
    const updated = issueTTF(selectedDebt.id, invoiceNumber);
    if (!updated) return;
    setPrintedTtf(updated);
    setSelectedDebtId(null);
    setInvoiceNumber('');
    toast.success(`Tanda Terima Faktur (${updated.ttfNumber}) dicetak & masuk kalender jatuh tempo.`);
  };

  return (
    <PageShell roleName="Hutang">
      <Tabs.Root
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v as 'matching' | 'kalender');
          setPrintedTtf(null);
        }}
      >
        <Tabs.List
          aria-label="Menu Hutang Supplier"
          className="grid grid-cols-2 gap-3 mb-6"
        >
          <Tabs.Trigger
            value="matching"
            className="min-h-[56px] px-4 rounded-[6px] border-[3px] border-ink font-display text-[18px] font-black uppercase cursor-pointer tactile-press bg-surface text-ink data-[state=active]:bg-sem-green data-[state=active]:text-white"
          >
            Cocokkan Faktur ({draftDebts.length})
          </Tabs.Trigger>
          <Tabs.Trigger
            value="kalender"
            className="min-h-[56px] px-4 rounded-[6px] border-[3px] border-ink font-display text-[18px] font-black uppercase cursor-pointer tactile-press bg-surface text-ink data-[state=active]:bg-ink data-[state=active]:text-white"
          >
            Kalender Jatuh Tempo ({scheduledDebts.length})
          </Tabs.Trigger>
        </Tabs.List>

        {/* TAB 1: 3-WAY MATCHING & CETAK TTF */}
        <Tabs.Content value="matching" className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Pilih GRN / Draft Hutang',
                hint: 'Pilih penerimaan barang gudang yang fakturnya dibawa oleh collector.',
              },
              {
                title: 'Cocokkan 3 Dokumen',
                hint: 'Bandingkan PO1, GRN Gudang, dan Faktur Fisik. Jika faktur lebih besar dari barang diterima, cetak TTF diblokir.',
              },
              {
                title: 'Cetak TTF',
                hint: 'Masukkan nomor faktur resmi lalu cetak Tanda Terima Faktur.',
              },
            ]}
            currentStep={printedTtf ? 2 : selectedDebt ? 1 : 0}
            onStepClick={(idx) => {
              if (idx === 0) {
                setSelectedDebtId(null);
                setPrintedTtf(null);
              }
            }}
          />

          {!selectedDebt && !printedTtf && (
            <div className="space-y-4">
              {draftDebts.length === 0 ? (
                <div className="label-flat p-8 text-center">
                  <p className="text-[20px] font-bold text-ink">
                    Semua GRN gudang sudah dicetak Tanda Terima Fakturnya.
                  </p>
                </div>
              ) : (
                draftDebts.map((debt) => (
                  <div
                    key={debt.id}
                    className="label-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-[24px] font-bold text-ink">
                          {debt.grnNumber}
                        </span>
                        <StatusBadge color="yellow" label={`Tempo ${debt.termDays} Hari`} />
                      </div>
                      <p className="font-display text-[20px] font-black text-ink mt-1">
                        {debt.supplierName}
                      </p>
                      <p className="text-[17px] text-ink font-mono font-bold tabular-nums">
                        PO: {debt.poNumber} · Nilai GRN: {formatRupiah(debt.grnTotalAmount)} · Jatuh tempo{' '}
                        {formatDate(debt.dueDate)}
                      </p>
                    </div>
                    <BigButton
                      variant="green"
                      size="secondary"
                      onClick={() => {
                        setSelectedDebtId(debt.id);
                        setInvoiceNumber('');
                      }}
                    >
                      Periksa 3-Way Matching
                    </BigButton>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ONE-PAGE 3-WAY MATCHING SCREEN */}
          {selectedDebt && matchResult && !printedTtf && (
            <div className="space-y-5">
              <div className="label-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-[24px] font-black uppercase text-ink">
                    3-Way Matching: {selectedDebt.grnNumber}
                  </h2>
                  <p className="text-[18px] text-ink font-semibold">
                    {selectedDebt.supplierName} · Tempo {selectedDebt.termDays} hari (Jatuh tempo{' '}
                    {formatDate(selectedDebt.dueDate)})
                  </p>
                </div>
                <BigButton
                  variant="outline"
                  size="secondary"
                  icon={<ArrowLeft size={20} weight="bold" />}
                  onClick={() => setSelectedDebtId(null)}
                >
                  Pilih GRN Lain
                </BigButton>
              </div>

              {/* 3-Column Comparison Table: PO1 | GRN Gudang | Faktur Fisik */}
              <div className="label-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b-[3px] border-ink font-display text-[17px] font-black uppercase">
                        <th className="p-4 bg-paper text-ink border-r-[3px] border-ink">
                          Nama Obat
                        </th>
                        <th className="p-4 bg-paper text-ink border-r-[3px] border-ink text-right">
                          PO1 (Pesanan Awal)
                        </th>
                        <th className="p-4 bg-sem-green text-white border-r-[3px] border-ink text-right">
                          GRN Gudang (Fisik)
                        </th>
                        <th className="p-4 bg-sem-yellow text-ink text-right">
                          Faktur Fisik (Collector)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-[3px] divide-ink text-[18px]">
                      {selectedDebt.items.map((item) => {
                        const check = matchResult.itemChecks.find(
                          (c) => c.medicineId === item.medicineId
                        );
                        const isOver = check?.qtyExceedsGrn || check?.priceExceedsPo;
                        const isDiff = check?.hasMismatch;
                        return (
                          <tr
                            key={item.medicineId}
                            className={
                              isDiff
                                ? 'bg-sem-red text-white'
                                : 'bg-surface text-ink'
                            }
                          >
                            <td className="p-4 border-r-[3px] border-ink font-bold">
                              {item.medicineName}
                              {isOver && (
                                <p className="font-display text-[15px] font-black uppercase mt-1 underline decoration-2">
                                  Tagihan melebihi barang diterima
                                </p>
                              )}
                            </td>

                            <td className="p-4 border-r-[3px] border-ink text-right font-mono tabular-nums">
                              <p className="font-bold">{item.poBoxes} Box</p>
                              <p className="text-[16px] font-semibold">
                                {formatRupiah(item.poBoxes * item.buyPricePerBox)}
                              </p>
                            </td>

                            <td className="p-4 border-r-[3px] border-ink text-right font-mono tabular-nums">
                              <p className="font-bold">{item.grnBoxes} Box</p>
                              <p className="text-[16px] font-semibold">
                                {formatRupiah(item.grnBoxes * item.buyPricePerBox)}
                              </p>
                            </td>

                            <td className="p-4 text-right">
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <label
                                  htmlFor={`inv-box-${item.medicineId}`}
                                  className="font-display text-[15px] font-black uppercase"
                                >
                                  Box:
                                </label>
                                <input
                                  id={`inv-box-${item.medicineId}`}
                                  type="number"
                                  min={0}
                                  value={item.invoiceBoxes}
                                  onChange={(e) =>
                                    handleInvoiceFieldChange(
                                      item.medicineId,
                                      'invoiceBoxes',
                                      e.target.value
                                    )
                                  }
                                  className="w-24 min-h-[48px] px-3 text-[20px] font-mono font-bold rounded-[6px] border-[3px] border-ink tabular-nums bg-surface text-ink text-right"
                                />
                                <span className="font-mono text-[17px] font-bold tabular-nums whitespace-nowrap">
                                  = {formatRupiah(item.invoiceBoxes * item.invoicePricePerBox)}
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-[3px] border-ink bg-paper font-mono text-[19px] font-bold tabular-nums text-ink">
                        <td className="p-4 border-r-[3px] border-ink font-display font-black uppercase">
                          TOTAL NILAI
                        </td>
                        <td className="p-4 border-r-[3px] border-ink text-right">
                          {formatRupiah(matchResult.poTotal)}
                        </td>
                        <td className="p-4 border-r-[3px] border-ink text-right bg-sem-green text-white">
                          {formatRupiah(matchResult.grnTotal)}
                        </td>
                        <td
                          className={`p-4 text-right ${
                            matchResult.hasOverbilling
                              ? 'bg-sem-red text-white'
                              : 'bg-surface text-ink'
                          }`}
                        >
                          {formatRupiah(matchResult.invoiceTotal)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* BLOCKING RED ALERT IF OVERBILLED */}
              {matchResult.hasOverbilling ? (
                <WarningPanel
                  tone="red"
                  title="Faktur melebihi barang yang diterima. Kembalikan ke collector."
                  message="Sesuaikan jumlah box pada kolom Faktur Fisik setelah collector membawa faktur revisi agar sama dengan GRN Gudang."
                />
              ) : (
                <div className="bg-sem-green text-white border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-5 flex items-center gap-3">
                  <CheckCircle size={32} weight="bold" className="shrink-0" aria-hidden="true" />
                  <p className="font-display text-[20px] font-black">
                    Faktur cocok dengan barang fisik diterima (GRN). Isi nomor faktur lalu cetak TTF.
                  </p>
                </div>
              )}

              <div className="label-card p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex-1">
                  <label
                    htmlFor="invoice-no-input"
                    className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
                  >
                    Nomor Faktur Resmi Supplier
                  </label>
                  <input
                    id="invoice-no-input"
                    type="text"
                    disabled={matchResult.hasOverbilling}
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="FKT-ENS-2026-991"
                    className="w-full min-h-[56px] px-4 text-[20px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px] disabled:bg-paper disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>

                <BigButton
                  variant="green"
                  size="primary"
                  disabled={matchResult.hasOverbilling}
                  icon={<Printer size={26} weight="bold" />}
                  onClick={handlePrintTtf}
                  className="w-full sm:w-auto"
                >
                  CETAK TTF
                </BigButton>
              </div>
            </div>
          )}

          {printedTtf && (
            <ThermalReceipt
              headerLabel="TANDA TERIMA FAKTUR (TTF)"
              bigCode={printedTtf.ttfNumber ?? 'TTF'}
              timestamp={`Jatuh Tempo: ${formatDate(printedTtf.dueDate)}`}
              footer={
                <BigButton
                  variant="green"
                  size="primary"
                  fullWidth
                  onClick={() => {
                    setPrintedTtf(null);
                    setActiveTab('kalender');
                  }}
                >
                  Lihat di Kalender Jatuh Tempo
                </BigButton>
              }
            >
              <div className="space-y-2 text-[18px] text-ink">
                <div className="flex justify-between gap-3">
                  <span className="font-bold">Supplier:</span>
                  <span className="font-display font-black text-right">
                    {printedTtf.supplierName}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="font-bold">No. Faktur:</span>
                  <span className="font-mono font-bold text-right">
                    {printedTtf.invoiceNumber}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="font-bold">Tempo:</span>
                  <span className="font-mono font-bold text-right">
                    {printedTtf.termDays} Hari
                  </span>
                </div>
                <div className="flex justify-between gap-3 pt-2 border-t-[3px] border-dashed border-ink">
                  <span className="font-display font-black uppercase">Nilai Sah (GRN):</span>
                  <span className="font-mono text-[22px] font-bold tabular-nums">
                    {formatRupiah(printedTtf.grnTotalAmount)}
                  </span>
                </div>
              </div>
            </ThermalReceipt>
          )}
        </Tabs.Content>

        {/* TAB 2: KALENDER JATUH TEMPO SEDERHANA */}
        <Tabs.Content value="kalender" className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Pantau Jatuh Tempo Tagihan',
                hint: 'MERAH berarti jatuh tempo hari ini atau lewat. KUNING berarti kurang dari 7 hari lagi (H-7).',
              },
            ]}
            currentStep={0}
          />

          <div className="space-y-4">
            {scheduledDebts.map((debt) => {
              const { urgency, daysRemaining } = getDueDateStatus(debt.dueDate);
              const isPaid = debt.status === 'lunas';

              const cardStyle = isPaid
                ? 'bg-surface text-ink'
                : urgency === 'hari_h'
                  ? 'bg-sem-red text-white'
                  : urgency === 'h_minus_7'
                    ? 'bg-sem-yellow text-ink'
                    : 'bg-surface text-ink';

              return (
                <article
                  key={debt.id}
                  className={`rounded-[6px] border-[3px] border-ink shadow-[4px_4px_0_#0B1F2A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardStyle}`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <CalendarBlank size={24} weight="bold" aria-hidden="true" />
                      <span className="font-display text-[20px] font-black uppercase">
                        Jatuh Tempo: {formatDate(debt.dueDate)}
                      </span>
                      {isPaid ? (
                        <StatusBadge color="green" label="Lunas" />
                      ) : urgency === 'hari_h' ? (
                        <span className="inline-flex items-center px-3 py-1 rounded-[6px] border-[3px] border-ink bg-surface text-ink font-display text-[14px] font-black uppercase">
                          {daysRemaining === 0
                            ? 'HARI-H (BAYAR HARI INI)'
                            : `LEWAT ${Math.abs(daysRemaining)} HARI`}
                        </span>
                      ) : urgency === 'h_minus_7' ? (
                        <span className="inline-flex items-center px-3 py-1 rounded-[6px] border-[3px] border-ink bg-surface text-ink font-display text-[14px] font-black uppercase">
                          H-{daysRemaining} (SEGERA JATUH TEMPO)
                        </span>
                      ) : (
                        <StatusBadge color="green" label={`Sisa ${daysRemaining} Hari`} />
                      )}
                    </div>

                    <p className="font-display text-[20px] font-black">{debt.supplierName}</p>
                    <p className="font-mono text-[18px] font-bold tabular-nums">
                      {debt.ttfNumber} · Faktur {debt.invoiceNumber} ·{' '}
                      {formatRupiah(debt.grnTotalAmount)}
                    </p>
                  </div>

                  {!isPaid && (
                    <BigButton
                      variant={urgency === 'hari_h' ? 'outline' : 'green'}
                      size="secondary"
                      icon={<Money size={20} weight="bold" />}
                      onClick={() => {
                        markDebtPaid(debt.id);
                        toast.success(`Tagihan ${debt.ttfNumber} ditandai LUNAS.`);
                      }}
                    >
                      Tandai Lunas
                    </BigButton>
                  )}
                </article>
              );
            })}
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </PageShell>
  );
};
