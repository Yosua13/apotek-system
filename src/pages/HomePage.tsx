import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardText,
  Package,
  Money,
  PhoneCall,
  Moped,
  ShieldCheck,
  ShoppingBag,
  Receipt,
  Calculator,
  Television,
  ArrowCounterClockwise,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { usePharmacyStore } from '../store/usePharmacyStore';
import type { RoleId } from '../types/pharmacy';
import { BigButton } from '../components/BigButton';
import { DialogModal } from '../components/DialogModal';

interface RoleBlock {
  id: RoleId;
  title: string;
  code: string;
  path: string;
  icon: React.ReactNode;
  bgClass: string;
  spanClass?: string;
}

const ROLE_BLOCKS: RoleBlock[] = [
  {
    id: 'pencatatan',
    title: 'PENCATATAN',
    code: '01 · DEPAN',
    path: '/pencatatan',
    icon: <ClipboardText size={44} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-sem-green text-white',
    spanClass: 'lg:col-span-4',
  },
  {
    id: 'gudang',
    title: 'GUDANG',
    code: '02 · RAK & PO',
    path: '/gudang',
    icon: <Package size={44} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-sem-green text-white',
    spanClass: 'lg:col-span-4',
  },
  {
    id: 'kasir-onsite',
    title: 'KASIR ONSITE',
    code: '03 · BAYAR',
    path: '/kasir-onsite',
    icon: <Money size={44} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-sem-green text-white',
    spanClass: 'lg:col-span-4',
  },
  {
    id: 'kasir-delivery',
    title: 'KASIR DELIVERY',
    code: '04 · TELEPON & COD',
    path: '/kasir-delivery',
    icon: <PhoneCall size={44} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-sem-blue text-white',
    spanClass: 'lg:col-span-7',
  },
  {
    id: 'kurir',
    title: 'KURIR',
    code: '05 · ANTAR HP',
    path: '/kurir',
    icon: <Moped size={44} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-sem-blue text-white',
    spanClass: 'lg:col-span-5',
  },
  {
    id: 'apoteker',
    title: 'APOTEKER / ADMIN MASTER',
    code: '06 · MASTER OBAT',
    path: '/apoteker',
    icon: <ShieldCheck size={42} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-surface text-ink',
    spanClass: 'lg:col-span-6',
  },
  {
    id: 'pembelian',
    title: 'PEMBELIAN',
    code: '07 · PO1 & PO2',
    path: '/pembelian',
    icon: <ShoppingBag size={42} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-sem-yellow text-ink',
    spanClass: 'lg:col-span-6',
  },
  {
    id: 'hutang',
    title: 'HUTANG',
    code: '08 · FAKTUR & TTF',
    path: '/hutang',
    icon: <Receipt size={42} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-sem-yellow text-ink',
    spanClass: 'lg:col-span-5',
  },
  {
    id: 'admin-uang',
    title: 'ADMIN UANG',
    code: '09 · REKONSILIASI',
    path: '/admin-uang',
    icon: <Calculator size={42} weight="bold" aria-hidden="true" />,
    bgClass: 'bg-surface text-ink',
    spanClass: 'lg:col-span-7',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const setActiveRole = usePharmacyStore((s) => s.setActiveRole);
  const resetDemoData = usePharmacyStore((s) => s.resetDemoData);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSelectRole = (role: RoleBlock) => {
    setActiveRole(role.id);
    navigate(role.path);
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <header className="pb-5 mb-6 border-b-[3px] border-ink flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <h1 className="font-display text-[32px] font-black text-ink uppercase leading-none">
            SIAPA ANDA?
          </h1>

          <div className="flex flex-wrap items-center gap-3">
            <BigButton
              variant="dark"
              size="secondary"
              icon={<Television size={24} weight="bold" />}
              onClick={() => navigate('/display')}
            >
              TV ANTREAN (/DISPLAY)
            </BigButton>
            <BigButton
              variant="outline"
              size="secondary"
              icon={<ArrowCounterClockwise size={22} weight="bold" />}
              onClick={() => setConfirmReset(true)}
            >
              ULANG DATA
            </BigButton>
          </div>
        </header>

        {/* Asymmetric high-contrast flat role station blocks — no greetings, no filler text */}
        <section
          aria-label="Pilihan peran karyawan apotek"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4"
        >
          {ROLE_BLOCKS.map((role) => (
            <button
              key={role.id}
              type="button"
              onClick={() => handleSelectRole(role)}
              className={`text-left border-[3px] border-ink rounded-[6px] p-5 sm:p-6 min-h-[132px] flex flex-col justify-between gap-4 cursor-pointer tactile-press ${role.bgClass} ${role.spanClass ?? 'lg:col-span-4'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="shrink-0">{role.icon}</span>
                <span className="font-mono text-[14px] font-bold tracking-wider uppercase border-[2px] border-current px-2 py-0.5 rounded-[4px] whitespace-nowrap">
                  {role.code}
                </span>
              </div>
              <span className="font-display text-[22px] sm:text-[24px] font-black uppercase leading-tight tracking-[-0.02em]">
                {role.title}
              </span>
            </button>
          ))}
        </section>
      </div>

      <DialogModal
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Ulang Data Awal?"
        description="Seluruh transaksi yang sudah dicoba akan dikembalikan ke data awal."
        maxWidthClass="max-w-lg"
      >
        <div className="flex flex-col sm:flex-row justify-end gap-3 mt-4">
          <BigButton variant="outline" size="secondary" onClick={() => setConfirmReset(false)}>
            BATAL
          </BigButton>
          <BigButton
            variant="red"
            size="secondary"
            onClick={() => {
              resetDemoData();
              setConfirmReset(false);
              toast.success('Data dikembalikan ke kondisi awal.');
            }}
          >
            YA, ULANG DATA
          </BigButton>
        </div>
      </DialogModal>
    </div>
  );
};
