import React, { useMemo, useState } from 'react';
import {
  Pill,
  ClipboardText,
  MagnifyingGlass,
  Plus,
  PencilSimple,
  GitMerge,
  CheckCircle,
  ArrowCounterClockwise,
  UploadSimple,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { findSimilarMedicines, searchMedicines } from '../utils/pharmacyLogic';
import type { Medicine, PackagingStyle, SaleUnit } from '../types/pharmacy';
import { PageShell } from '../components/PageShell';
import { Stepper } from '../components/Stepper';
import { MedicineCard } from '../components/MedicineCard';
import { BigButton } from '../components/BigButton';
import { StatusBadge } from '../components/StatusBadge';
import { DialogModal } from '../components/DialogModal';
import { WarningPanel } from '../components/WarningPanel';

type ApotekerMode = 'menu' | 'daftar_obat' | 'persetujuan';

const SALE_UNITS: SaleUnit[] = ['Strip', 'Sachet', 'Botol', 'Tube'];
const PACK_STYLES: Array<{ value: PackagingStyle; label: string }> = [
  { value: 'box-strip', label: 'Kotak / Strip' },
  { value: 'sachet', label: 'Sachet' },
  { value: 'botol', label: 'Botol' },
  { value: 'tube', label: 'Tube / Salep' },
  { value: 'box-tablet', label: 'Kotak Tablet' },
];

export const ApotekerPage: React.FC = () => {
  const medicines = usePharmacyStore((s) => s.medicines);
  const suppliers = usePharmacyStore((s) => s.suppliers);
  const defektaBatches = usePharmacyStore((s) => s.defektaBatches);
  const addMedicine = usePharmacyStore((s) => s.addMedicine);
  const updateMedicine = usePharmacyStore((s) => s.updateMedicine);
  const mergeMedicineAlias = usePharmacyStore((s) => s.mergeMedicineAlias);
  const approveDefektaBatch = usePharmacyStore((s) => s.approveDefektaBatch);
  const reviseDefektaBatch = usePharmacyStore((s) => s.reviseDefektaBatch);
  const refreshAutoDefekta = usePharmacyStore((s) => s.refreshAutoDefekta);

  const [mode, setMode] = useState<ApotekerMode>('menu');
  const [query, setQuery] = useState('');

  // Add new medicine modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAliases, setNewAliases] = useState('');
  const [newRack, setNewRack] = useState('RAK F-01');
  const [newUnit, setNewUnit] = useState<SaleUnit>('Strip');
  const [newStock, setNewStock] = useState(20);
  const [newMinStock, setNewMinStock] = useState(10);
  const [newUnitsPerBox, setNewUnitsPerBox] = useState(10);
  const [newPrice, setNewPrice] = useState(10000);
  const [newBuyBox, setNewBuyBox] = useState(75000);
  const [newSupplierId, setNewSupplierId] = useState(suppliers[0]?.id ?? 'sup-1');
  const [newPackStyle, setNewPackStyle] = useState<PackagingStyle>('box-strip');
  const [newPhotoUrl, setNewPhotoUrl] = useState<string | undefined>(undefined);
  const [acknowledgedSimilar, setAcknowledgedSimilar] = useState(false);

  // Edit medicine modal state
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [editAliases, setEditAliases] = useState('');
  const [editRack, setEditRack] = useState('');
  const [editUnit, setEditUnit] = useState<SaleUnit>('Strip');
  const [editUnitsPerBox, setEditUnitsPerBox] = useState(10);
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | undefined>(undefined);

  // Revision modal for defekta
  const [reviseBatchId, setReviseBatchId] = useState<string | null>(null);
  const [reviseNote, setReviseNote] = useState('Mohon cek ulang jumlah box yang dibutuhkan.');

  const filteredMeds = useMemo(() => searchMedicines(medicines, query), [medicines, query]);
  const similarMatches = useMemo(
    () => findSimilarMedicines(medicines, newName),
    [medicines, newName]
  );

  const pendingApprovals = defektaBatches.filter((b) => b.status === 'menunggu_persetujuan');

  const openEditModal = (med: Medicine) => {
    setEditingMed(med);
    setEditAliases(med.aliases.join(', '));
    setEditRack(med.rackCode);
    setEditUnit(med.saleUnit);
    setEditUnitsPerBox(med.unitsPerBox);
    setEditPhotoUrl(med.customPhotoUrl);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMed) return;
    const aliasList = editAliases
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    updateMedicine(editingMed.id, {
      aliases: aliasList,
      rackCode: editRack.trim() || editingMed.rackCode,
      saleUnit: editUnit,
      unitsPerBox: Math.max(1, editUnitsPerBox),
      customPhotoUrl: editPhotoUrl,
    });
    toast.success(`Data obat ${editingMed.name} berhasil diperbarui.`);
    setEditingMed(null);
  };

  const handleSaveNewMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('Nama obat tidak boleh kosong.');
      return;
    }
    if (similarMatches.length > 0 && !acknowledgedSimilar) {
      toast.warning(
        `Obat ini hampir sama dengan "${similarMatches[0].name}". Gabungkan atau tekan simpan lagi jika berbeda.`
      );
      setAcknowledgedSimilar(true);
      return;
    }
    addMedicine({
      name: newName.trim(),
      aliases: newAliases
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      rackCode: newRack.trim().toUpperCase() || 'RAK F-01',
      saleUnit: newUnit,
      stock: Math.max(0, newStock),
      minStock: Math.max(1, newMinStock),
      unitsPerBox: Math.max(1, newUnitsPerBox),
      pricePerUnit: Math.max(500, newPrice),
      buyPricePerBox: Math.max(1000, newBuyBox),
      defaultSupplierId: newSupplierId,
      packagingStyle: newPackStyle,
      accentHex: '#06603A',
      customPhotoUrl: newPhotoUrl,
    });
    toast.success(`Obat baru "${newName.trim()}" tersimpan ke Master Obat.`);
    setAddModalOpen(false);
    setNewName('');
    setNewAliases('');
    setNewPhotoUrl(undefined);
    setAcknowledgedSimilar(false);
  };

  const handleMergeIntoExisting = (target: Medicine) => {
    mergeMedicineAlias(target.id, newName.trim(), 0);
    toast.success(
      `"${newName.trim()}" digabungkan ke ${target.name}. Nama lama tersimpan sebagai alias pencarian.`
    );
    setAddModalOpen(false);
    setNewName('');
    setNewAliases('');
    setAcknowledgedSimilar(false);
  };

  const handleFileToDataUrl = (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <PageShell
      roleName="Apoteker / Admin Master"
      onHomeClick={mode === 'menu' ? undefined : () => setMode('menu')}
    >
      {/* BERANDA APOTEKER: 2 BLOK BESAR */}
      {mode === 'menu' && (
        <div className="space-y-6">
          <Stepper
            steps={[
              {
                title: 'Pilih Tugas Apoteker',
                hint: 'Kelola daftar master obat baku atau setujui daftar pembelian stok kurang.',
              },
            ]}
            currentStep={0}
          />

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <button
              type="button"
              onClick={() => setMode('daftar_obat')}
              className="md:col-span-7 bg-sem-green text-white border-[3px] border-ink rounded-[6px] tactile-press p-7 text-left min-h-[240px] flex flex-col justify-between gap-6 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="w-16 h-16 rounded-[6px] bg-surface text-ink border-[3px] border-ink flex items-center justify-center">
                  <Pill size={36} weight="bold" aria-hidden="true" />
                </span>
                <span className="font-mono text-[44px] font-bold leading-none tabular-nums">
                  {medicines.length}
                </span>
              </div>
              <div>
                <h2 className="font-display text-[32px] font-black uppercase text-white leading-tight">
                  Daftar Obat
                </h2>
                <p className="text-[19px] font-semibold text-white mt-1">
                  Master obat baku · Edit rak, alias & cegah duplikat
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('persetujuan')}
              className="md:col-span-5 bg-sem-yellow text-ink border-[3px] border-ink rounded-[6px] tactile-press p-7 text-left min-h-[240px] flex flex-col justify-between gap-6 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="w-16 h-16 rounded-[6px] bg-surface text-ink border-[3px] border-ink flex items-center justify-center">
                  <ClipboardText size={36} weight="bold" aria-hidden="true" />
                </span>
                <span className="font-mono text-[44px] font-bold leading-none tabular-nums">
                  {pendingApprovals.length}
                </span>
              </div>
              <div>
                <h2 className="font-display text-[32px] font-black uppercase text-ink leading-tight">
                  Persetujuan Pembelian
                </h2>
                <p className="text-[19px] font-semibold text-ink mt-1">
                  Daftar stok kurang menunggu persetujuan
                </p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* SUB-ALUR 1: DAFTAR OBAT MASTER */}
      {mode === 'daftar_obat' && (
        <div className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Kelola Daftar Obat Baku',
                hint: 'Hanya Apoteker yang bisa menambah obat baru. Sistem otomatis memperingatkan jika ada nama mirip.',
              },
            ]}
            currentStep={0}
          />

          <div className="label-card p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={24}
                weight="bold"
                className="text-ink absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari obat master"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari obat, alias, atau kode rak..."
                className="w-full min-h-[56px] pl-13 pr-4 text-[19px] font-semibold bg-paper text-ink border-[3px] border-ink rounded-[6px]"
              />
            </div>

            <BigButton
              variant="green"
              size="primary"
              icon={<Plus size={24} weight="bold" />}
              onClick={() => {
                setAddModalOpen(true);
                setAcknowledgedSimilar(false);
              }}
            >
              Tambah Obat Baru
            </BigButton>
          </div>

          <div className="space-y-4">
            {filteredMeds.map((med) => (
              <MedicineCard
                key={med.id}
                medicine={med}
                showAliases
                action={
                  <BigButton
                    variant="outline"
                    size="secondary"
                    icon={<PencilSimple size={20} weight="bold" />}
                    onClick={() => openEditModal(med)}
                  >
                    Ubah Data
                  </BigButton>
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* SUB-ALUR 2: PERSETUJUAN PEMBELIAN (AUTO-DEFEKTA) */}
      {mode === 'persetujuan' && (
        <div className="space-y-5">
          <Stepper
            steps={[
              {
                title: 'Periksa Daftar Stok Kurang (Auto-Defekta)',
                hint: 'Obat di bawah batas minimum dikumpulkan otomatis. Tekan SETUJUI agar Pembelian bisa buat PO.',
              },
            ]}
            currentStep={0}
          />

          <div className="flex justify-end">
            <BigButton
              variant="outline"
              size="secondary"
              icon={<ArrowCounterClockwise size={20} weight="bold" />}
              onClick={() => {
                const created = refreshAutoDefekta();
                if (!created) {
                  toast.info('Semua stok obat saat ini masih aman di atas batas minimum.');
                } else {
                  toast.success(`Daftar stok kurang baru dibuat (${created.items.length} obat).`);
                }
              }}
            >
              Kumpulkan Obat Stok Kurang Sekarang
            </BigButton>
          </div>

          {defektaBatches.length === 0 ? (
            <div className="label-flat p-8 text-center">
              <p className="text-[20px] font-bold text-ink">
                Tidak ada daftar pembelian yang menunggu persetujuan.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {defektaBatches.map((batch) => (
                <article key={batch.id} className="label-card overflow-hidden">
                  <div className="bg-paper border-b-[3px] border-ink px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-[24px] font-black uppercase text-ink">
                        Usulan Pembelian ({batch.items.length} Obat)
                      </h2>
                      {batch.note && <p className="text-[18px] font-semibold text-ink">{batch.note}</p>}
                    </div>
                    <StatusBadge
                      color={
                        batch.status === 'disetujui'
                          ? 'green'
                          : batch.status === 'revisi'
                            ? 'red'
                            : 'yellow'
                      }
                      label={
                        batch.status === 'disetujui'
                          ? 'Sudah Disetujui'
                          : batch.status === 'revisi'
                            ? 'Perlu Revisi'
                            : 'Menunggu Persetujuan'
                      }
                    />
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface border-b-[3px] border-ink font-display text-[17px] font-black uppercase text-ink">
                          <th className="p-4 border-r-[3px] border-ink">Nama Obat</th>
                          <th className="p-4 border-r-[3px] border-ink text-right">Stok Kini</th>
                          <th className="p-4 border-r-[3px] border-ink text-right">Batas Min</th>
                          <th className="p-4 text-right">Usulan Pesan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y-[3px] divide-ink text-[18px]">
                        {batch.items.map((item) => (
                          <tr key={item.medicineId} className="bg-surface">
                            <td className="p-4 border-r-[3px] border-ink font-bold text-ink">
                              {item.medicineName}
                            </td>
                            <td className="p-4 border-r-[3px] border-ink text-right font-mono font-bold bg-sem-red text-white tabular-nums">
                              {item.currentStock}
                            </td>
                            <td className="p-4 border-r-[3px] border-ink text-right font-mono font-bold text-ink tabular-nums">
                              {item.minStock}
                            </td>
                            <td className="p-4 text-right font-mono font-bold text-ink tabular-nums">
                              {item.suggestedBoxes} Box
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {batch.status !== 'disetujui' && (
                    <div className="p-5 bg-paper border-t-[3px] border-ink flex flex-col sm:flex-row justify-end gap-3">
                      <BigButton
                        variant="yellow"
                        size="secondary"
                        onClick={() => setReviseBatchId(batch.id)}
                      >
                        REVISI
                      </BigButton>
                      <BigButton
                        variant="green"
                        size="primary"
                        icon={<CheckCircle size={26} weight="bold" />}
                        onClick={() => {
                          approveDefektaBatch(batch.id);
                          toast.success(
                            'Daftar pembelian disetujui. Sekarang masuk ke layar Pembelian.'
                          );
                        }}
                      >
                        SETUJUI
                      </BigButton>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL TAMBAH OBAT BARU (WAJIB DETEKSI KEMIRIPAN FUSE.JS) */}
      <DialogModal
        open={addModalOpen}
        onOpenChange={(open) => {
          setAddModalOpen(open);
          if (!open) setAcknowledgedSimilar(false);
        }}
        title="Tambah Obat Baru"
        description="Format baku: [Nama] [Dosis] - [Pabrik]."
      >
        <form onSubmit={handleSaveNewMedicine} className="space-y-4">
          <div>
            <label
              htmlFor="new-med-name"
              className="block font-display text-[17px] font-black uppercase text-ink mb-1.5"
            >
              Nama Baku Obat
            </label>
            <input
              id="new-med-name"
              type="text"
              required
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setAcknowledgedSimilar(false);
              }}
              placeholder="Parasetamol 500mg - Kimia Farma"
              className="w-full min-h-[54px] px-4 text-[19px] font-semibold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
            />
          </div>

          {/* ANTI-DUPLICATE SIMILARITY WARNING */}
          {similarMatches.length > 0 && (
            <WarningPanel
              tone="yellow"
              title={`Obat ini hampir sama dengan '${similarMatches[0].name}'. Yakin mau tambah baru?`}
              message="Supaya stok tidak terpecah jadi dua, sebaiknya gabungkan ke obat yang sudah ada."
            >
              <div className="space-y-2 pt-1">
                {similarMatches.map((sim) => (
                  <div
                    key={sim.id}
                    className="bg-surface border-[3px] border-ink rounded-[6px] p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display text-[18px] font-black text-ink">{sim.name}</p>
                      <p className="text-[16px] text-ink font-mono font-bold tabular-nums">
                        {sim.rackCode} · Stok {sim.stock} {sim.saleUnit}
                      </p>
                    </div>
                    <BigButton
                      variant="green"
                      size="secondary"
                      icon={<GitMerge size={20} weight="bold" />}
                      onClick={() => handleMergeIntoExisting(sim)}
                    >
                      Gabungkan dengan obat ini
                    </BigButton>
                  </div>
                ))}
              </div>
            </WarningPanel>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-med-aliases"
                className="block font-display text-[16px] font-black uppercase text-ink mb-1"
              >
                Nama Lain / Alias (pisah koma)
              </label>
              <input
                id="new-med-aliases"
                type="text"
                value={newAliases}
                onChange={(e) => setNewAliases(e.target.value)}
                placeholder="pct, obat panas"
                className="w-full min-h-[50px] px-4 text-[18px] font-semibold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>

            <div>
              <label
                htmlFor="new-med-rack"
                className="block font-display text-[16px] font-black uppercase text-ink mb-1"
              >
                Kode Rak
              </label>
              <input
                id="new-med-rack"
                type="text"
                required
                value={newRack}
                onChange={(e) => setNewRack(e.target.value)}
                className="w-full min-h-[50px] px-4 text-[18px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="new-med-unit"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Satuan Jual
              </label>
              <select
                id="new-med-unit"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as SaleUnit)}
                className="w-full min-h-[50px] px-3 text-[18px] font-bold text-ink border-[3px] border-ink rounded-[6px] bg-surface"
              >
                {SALE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="new-med-box"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Isi per Box
              </label>
              <input
                id="new-med-box"
                type="number"
                min={1}
                value={newUnitsPerBox}
                onChange={(e) => setNewUnitsPerBox(parseInt(e.target.value || '1', 10))}
                className="w-full min-h-[50px] px-3 text-[18px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>
            <div>
              <label
                htmlFor="new-med-stock"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Stok Awal
              </label>
              <input
                id="new-med-stock"
                type="number"
                min={0}
                value={newStock}
                onChange={(e) => setNewStock(parseInt(e.target.value || '0', 10))}
                className="w-full min-h-[50px] px-3 text-[18px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>
            <div>
              <label
                htmlFor="new-med-min"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Stok Min
              </label>
              <input
                id="new-med-min"
                type="number"
                min={1}
                value={newMinStock}
                onChange={(e) => setNewMinStock(parseInt(e.target.value || '1', 10))}
                className="w-full min-h-[50px] px-3 text-[18px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="new-med-price"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Harga Jual / {newUnit}
              </label>
              <input
                id="new-med-price"
                type="number"
                min={500}
                value={newPrice}
                onChange={(e) => setNewPrice(parseInt(e.target.value || '500', 10))}
                className="w-full min-h-[50px] px-3 text-[18px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>
            <div>
              <label
                htmlFor="new-med-buy"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Harga Beli / Box
              </label>
              <input
                id="new-med-buy"
                type="number"
                min={1000}
                value={newBuyBox}
                onChange={(e) => setNewBuyBox(parseInt(e.target.value || '1000', 10))}
                className="w-full min-h-[50px] px-3 text-[18px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>
            <div>
              <label
                htmlFor="new-med-pack"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Bentuk Kemasan
              </label>
              <select
                id="new-med-pack"
                value={newPackStyle}
                onChange={(e) => setNewPackStyle(e.target.value as PackagingStyle)}
                className="w-full min-h-[50px] px-3 text-[18px] font-bold text-ink border-[3px] border-ink rounded-[6px] bg-surface"
              >
                {PACK_STYLES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-med-sup"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Supplier Utama
              </label>
              <select
                id="new-med-sup"
                value={newSupplierId}
                onChange={(e) => setNewSupplierId(e.target.value)}
                className="w-full min-h-[50px] px-3 text-[17px] font-bold text-ink border-[3px] border-ink rounded-[6px] bg-surface"
              >
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-med-photo"
                className="block font-display text-[15px] font-black uppercase text-ink mb-1"
              >
                Foto Kemasan (Opsional)
              </label>
              <label
                htmlFor="new-med-photo"
                className="min-h-[50px] px-4 rounded-[6px] border-[3px] border-ink bg-paper flex items-center gap-2 cursor-pointer text-[17px] font-bold text-ink"
              >
                <UploadSimple size={22} weight="bold" aria-hidden="true" />
                <span>{newPhotoUrl ? 'Foto Dipilih' : 'Unggah Foto'}</span>
                <input
                  id="new-med-photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileToDataUrl(e, setNewPhotoUrl)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
            <BigButton variant="outline" size="secondary" onClick={() => setAddModalOpen(false)}>
              Batal
            </BigButton>
            <BigButton
              type="submit"
              variant={similarMatches.length > 0 ? 'yellow' : 'green'}
              size="primary"
            >
              {similarMatches.length > 0 && !acknowledgedSimilar
                ? 'Tetap Tambah Sebagai Obat Baru'
                : 'Simpan Obat Baru'}
            </BigButton>
          </div>
        </form>
      </DialogModal>

      {/* MODAL EDIT OBAT */}
      <DialogModal
        open={Boolean(editingMed)}
        onOpenChange={(open) => !open && setEditingMed(null)}
        title={`Ubah Data: ${editingMed?.name ?? ''}`}
        maxWidthClass="max-w-lg"
      >
        {editingMed && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div>
              <label
                htmlFor="edit-aliases"
                className="block font-display text-[16px] font-black uppercase text-ink mb-1"
              >
                Nama Lain / Alias (pisah koma)
              </label>
              <input
                id="edit-aliases"
                type="text"
                value={editAliases}
                onChange={(e) => setEditAliases(e.target.value)}
                className="w-full min-h-[52px] px-4 text-[18px] font-semibold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="edit-rack"
                  className="block font-display text-[16px] font-black uppercase text-ink mb-1"
                >
                  Kode Rak
                </label>
                <input
                  id="edit-rack"
                  type="text"
                  value={editRack}
                  onChange={(e) => setEditRack(e.target.value)}
                  className="w-full min-h-[52px] px-4 text-[18px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-unit"
                  className="block font-display text-[16px] font-black uppercase text-ink mb-1"
                >
                  Satuan Jual
                </label>
                <select
                  id="edit-unit"
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value as SaleUnit)}
                  className="w-full min-h-[52px] px-3 text-[18px] font-bold text-ink border-[3px] border-ink rounded-[6px] bg-surface"
                >
                  {SALE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="edit-box"
                className="block font-display text-[16px] font-black uppercase text-ink mb-1"
              >
                Isi Standar per Box
              </label>
              <input
                id="edit-box"
                type="number"
                min={1}
                value={editUnitsPerBox}
                onChange={(e) => setEditUnitsPerBox(parseInt(e.target.value || '1', 10))}
                className="w-full min-h-[52px] px-4 text-[18px] font-mono font-bold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-photo"
                className="block font-display text-[16px] font-black uppercase text-ink mb-1"
              >
                Foto Kemasan
              </label>
              <label
                htmlFor="edit-photo"
                className="min-h-[52px] px-4 rounded-[6px] border-[3px] border-ink bg-paper flex items-center gap-2 cursor-pointer text-[18px] font-bold text-ink"
              >
                <UploadSimple size={22} weight="bold" aria-hidden="true" />
                <span>{editPhotoUrl ? 'Ganti Foto Kemasan' : 'Unggah Foto Kemasan'}</span>
                <input
                  id="edit-photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileToDataUrl(e, setEditPhotoUrl)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <BigButton variant="outline" size="secondary" onClick={() => setEditingMed(null)}>
                Batal
              </BigButton>
              <BigButton type="submit" variant="green" size="secondary">
                Simpan Perubahan
              </BigButton>
            </div>
          </form>
        )}
      </DialogModal>

      {/* MODAL REVISI DEFEKTA */}
      <DialogModal
        open={Boolean(reviseBatchId)}
        onOpenChange={(open) => !open && setReviseBatchId(null)}
        title="Minta Revisi Daftar Pembelian"
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="revise-note"
              className="block font-display text-[16px] font-black uppercase text-ink mb-1.5"
            >
              Catatan Revisi untuk Gudang
            </label>
            <textarea
              id="revise-note"
              rows={3}
              value={reviseNote}
              onChange={(e) => setReviseNote(e.target.value)}
              className="w-full p-3 text-[18px] font-semibold text-ink bg-surface border-[3px] border-ink rounded-[6px]"
            />
          </div>
          <div className="flex justify-end gap-3">
            <BigButton variant="outline" size="secondary" onClick={() => setReviseBatchId(null)}>
              Batal
            </BigButton>
            <BigButton
              variant="yellow"
              size="secondary"
              onClick={() => {
                if (!reviseBatchId) return;
                reviseDefektaBatch(reviseBatchId, reviseNote.trim());
                toast.warning('Daftar pembelian ditandai Perlu Revisi.');
                setReviseBatchId(null);
              }}
            >
              Kirim Catatan Revisi
            </BigButton>
          </div>
        </div>
      </DialogModal>
    </PageShell>
  );
};
