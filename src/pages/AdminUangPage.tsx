import React, { useState } from 'react';
import {
  CheckCircle,
  WarningOctagon,
  ShieldCheck,
} from '@phosphor-icons/react';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { calculateReconciliation } from '../utils/pharmacyLogic';
import { formatDateTime, formatRupiah, formatSignedRupiah } from '../utils/format';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { BigButton } from '../components/BigButton';
import { StatusBadge } from '../components/StatusBadge';
import { DialogModal } from '../components/DialogModal';
import { WarningPanel } from '../components/WarningPanel';

export const AdminUangPage: React.FC = () => {
  const blindClosings = usePharmacyStore((s) => s.blindClosings);
  const voidLogs = usePharmacyStore((s) => s.voidLogs);
  const approveDailyReport = usePharmacyStore((s) => s.approveDailyReport);

  const [voidModalOpen, setVoidModalOpen] = useState(false);

  const unapprovedIds = blindClosings.filter((c) => !c.approved).map((c) => c.id);
  const allApproved = blindClosings.length > 0 && unapprovedIds.length === 0;

  const handleApproveAll = () => {
    if (unapprovedIds.length === 0) return;
    approveDailyReport(unapprovedIds);
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
    toast.success('Laporan Harian disahkan dan dikunci.');
  };

  return (
    <PageShell roleName="Admin Uang">
      <Stepper
        steps={[
          {
            title: 'Periksa Setoran Kasir',
            hint: 'Bandingkan Setoran Fisik dengan Angka Sistem. Baris MERAH menandakan selisih — buka Catatan Pembatalan.',
          },
          {
            title: 'Sahkan Laporan Harian',
            hint: 'Setelah diperiksa, tekan tombol hijau untuk mengunci laporan harian.',
          },
        ]}
        currentStep={allApproved ? 1 : 0}
      />

      {blindClosings.length === 0 ? (
        <div className="label-flat p-8 text-center">
          <p className="font-display text-[24px] font-black text-ink">
            Belum ada kasir yang mengirim Tutup Kasir hari ini.
          </p>
          <p className="text-[18px] font-semibold text-ink mt-1">
            Data rekonsiliasi muncul otomatis setelah Kasir Onsite atau Kasir Delivery mengirim hasil hitung.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {blindClosings.map((closing) => {
            const rec = calculateReconciliation(closing.physicalAmounts, closing.systemAmounts);
            return (
              <article key={closing.id} className="label-card overflow-hidden">
                <div className="p-5 bg-paper border-b-[3px] border-ink flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[24px] font-black uppercase text-ink">
                      {closing.cashierLabel}
                    </h2>
                    <p className="text-[17px] text-ink font-mono font-bold tabular-nums">
                      Dikirim: {formatDateTime(closing.submittedAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {closing.pendingCodWarning && (
                      <StatusBadge color="yellow" label="Ada Kurir Belum Setor COD" />
                    )}
                    {closing.approved ? (
                      <StatusBadge color="green" label="Disahkan & Terkunci" />
                    ) : rec.hasDiscrepancy ? (
                      <StatusBadge color="red" label="Ada Selisih" />
                    ) : (
                      <StatusBadge color="green" label="Cocok (Selisih Rp 0)" />
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface border-b-[3px] border-ink font-display text-[17px] font-black uppercase text-ink">
                        <th className="p-4 border-r-[3px] border-ink">Metode Bayar</th>
                        <th className="p-4 border-r-[3px] border-ink text-right">Setoran Fisik</th>
                        <th className="p-4 border-r-[3px] border-ink text-right">Angka Sistem</th>
                        <th className="p-4 text-right">Selisih (+/−)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-[3px] divide-ink text-[19px] font-mono tabular-nums">
                      {rec.rows.map((row) => {
                        const isDiff = row.diff !== 0;
                        return (
                          <tr
                            key={row.method}
                            className={
                              isDiff ? 'bg-sem-red text-white' : 'bg-surface text-ink'
                            }
                          >
                            <td className="p-4 border-r-[3px] border-ink font-display font-black uppercase">
                              {row.method}
                            </td>
                            <td className="p-4 border-r-[3px] border-ink text-right font-bold">
                              {formatRupiah(row.physical)}
                            </td>
                            <td className="p-4 border-r-[3px] border-ink text-right font-bold">
                              {formatRupiah(row.system)}
                            </td>
                            <td className="p-4 text-right font-bold">
                              {formatSignedRupiah(row.diff)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-[3px] border-ink bg-paper text-[20px] font-mono font-bold tabular-nums text-ink">
                        <td className="p-4 border-r-[3px] border-ink font-display font-black uppercase">
                          TOTAL SHIFT
                        </td>
                        <td className="p-4 border-r-[3px] border-ink text-right">
                          {formatRupiah(rec.totalPhysical)}
                        </td>
                        <td className="p-4 border-r-[3px] border-ink text-right">
                          {formatRupiah(rec.totalSystem)}
                        </td>
                        <td
                          className={`p-4 text-right ${
                            rec.totalDiff !== 0
                              ? 'bg-sem-red text-white'
                              : 'bg-sem-green text-white'
                          }`}
                        >
                          {formatSignedRupiah(rec.totalDiff)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {rec.hasDiscrepancy && (
                  <div className="p-4 bg-paper border-t-[3px] border-ink">
                    <WarningPanel
                      tone="red"
                      title={`Ditemukan selisih ${formatSignedRupiah(rec.totalDiff)}`}
                      message="Periksa catatan pembatalan dan koreksi shift ini sebelum mengesahkan laporan."
                      action={
                        <BigButton
                          variant="outline"
                          size="secondary"
                          icon={<WarningOctagon size={20} weight="bold" />}
                          onClick={() => setVoidModalOpen(true)}
                        >
                          Lihat Catatan Pembatalan
                        </BigButton>
                      }
                    />
                  </div>
                )}
              </article>
            );
          })}

          {/* Primary Action Bar */}
          <div className="label-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <BigButton
              variant="outline"
              size="secondary"
              icon={<WarningOctagon size={20} weight="bold" />}
              onClick={() => setVoidModalOpen(true)}
            >
              Lihat Catatan Pembatalan ({voidLogs.length})
            </BigButton>

            {allApproved ? (
              <div className="inline-flex items-center gap-2.5 bg-sem-green text-white border-[3px] border-ink rounded-[6px] px-5 py-3 font-display text-[20px] font-black uppercase">
                <CheckCircle size={28} weight="bold" aria-hidden="true" />
                <span>Semua Laporan Harian Sudah Disahkan</span>
              </div>
            ) : (
              <BigButton
                variant="green"
                size="primary"
                icon={<ShieldCheck size={28} weight="bold" />}
                onClick={handleApproveAll}
                className="w-full sm:w-auto"
              >
                SAHKAN LAPORAN HARIAN
              </BigButton>
            )}
          </div>
        </div>
      )}

      {/* Void / Cancellation Log Modal */}
      <DialogModal
        open={voidModalOpen}
        onOpenChange={setVoidModalOpen}
        title="Catatan Pembatalan & Koreksi (Log Void)"
        description="Riwayat obat yang dibatalkan atau dikurangi jumlahnya pada shift hari ini."
      >
        <div className="space-y-3">
          {voidLogs.length === 0 ? (
            <p className="text-[18px] font-semibold text-ink py-4">
              Tidak ada pembatalan transaksi hari ini.
            </p>
          ) : (
            voidLogs.map((log) => (
              <div key={log.id} className="label-flat p-4 space-y-1.5 bg-paper">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[19px] font-bold text-ink">
                    {log.queueNumber} · {log.actor}
                  </span>
                  <span className="bg-sem-red text-white border-[3px] border-ink rounded-[6px] px-2.5 py-0.5 font-mono text-[18px] font-bold tabular-nums">
                    −{formatRupiah(log.amount)}
                  </span>
                </div>
                <p className="text-[18px] font-semibold text-ink">{log.reason}</p>
                <p className="text-[15px] text-ink font-mono font-bold tabular-nums">
                  {formatDateTime(log.timestamp)}
                </p>
              </div>
            ))
          )}

          <div className="flex justify-end pt-2">
            <BigButton variant="outline" size="secondary" onClick={() => setVoidModalOpen(false)}>
              Tutup
            </BigButton>
          </div>
        </div>
      </DialogModal>
    </PageShell>
  );
};
