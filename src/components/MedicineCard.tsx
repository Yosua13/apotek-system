import React from 'react';
import type { Medicine, SaleUnit } from '../types/pharmacy';
import { getAvailableStock } from '../utils/pharmacyLogic';
import { formatRupiah } from '../utils/format';
import { MedicineVisual } from './MedicineVisual';
import { cn } from '../utils/cn';

interface MedicineCardProps {
  medicine: Medicine;
  action?: React.ReactNode;
  highlighted?: boolean;
  showAliases?: boolean;
}

const UNIT_RIBBON: Record<SaleUnit, { bg: string; text: string; label: string }> = {
  Strip: { bg: 'bg-sem-green', text: 'text-white', label: 'STRIP' },
  Sachet: { bg: 'bg-sem-yellow', text: 'text-ink', label: 'SACHET' },
  Botol: { bg: 'bg-sem-blue', text: 'text-white', label: 'BOTOL' },
  Tube: { bg: 'bg-sem-red', text: 'text-white', label: 'TUBE / SALEP' },
};

export const MedicineCard: React.FC<MedicineCardProps> = ({
  medicine,
  action,
  highlighted = false,
  showAliases = false,
}) => {
  const available = getAvailableStock(medicine);
  const isOut = available <= 0;
  const isLow = available > 0 && medicine.stock <= medicine.minStock;
  const ribbon = UNIT_RIBBON[medicine.saleUnit] ?? UNIT_RIBBON.Strip;
  const shortRack = medicine.rackCode.replace(/^RAK\s*/i, '');

  return (
    <article
      className={cn(
        'bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] overflow-hidden',
        highlighted && 'bg-paper'
      )}
    >
      {/* Top category color ribbon */}
      <div
        className={cn(
          'px-4 py-1.5 border-b-[3px] border-ink flex items-center justify-between gap-2',
          isOut ? 'bg-sem-red text-white' : `${ribbon.bg} ${ribbon.text}`
        )}
      >
        <span className="font-display text-[14px] font-black tracking-wide uppercase">
          SATUAN: {ribbon.label}
        </span>
        <span className="font-mono text-[15px] font-bold tabular-nums">
          1 BOX = {medicine.unitsPerBox} {medicine.saleUnit.toUpperCase()}
        </span>
      </div>

      <div className="p-4 sm:p-5 flex flex-col gap-4">
        {/* Top Row: Packaging SVG + Name/Price + Big Square RACK STAMP on top-right */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <MedicineVisual medicine={medicine} size="md" />
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-[20px] sm:text-[22px] font-black text-ink leading-snug">
                {medicine.name}
              </h3>

              <p className="font-mono text-[20px] font-bold text-ink mt-1.5 tabular-nums">
                {formatRupiah(medicine.pricePerUnit)}{' '}
                <span className="text-[16px] font-sans font-bold">/ {medicine.saleUnit}</span>
              </p>

              {showAliases && medicine.aliases.length > 0 && (
                <p className="mt-1.5 text-[16px] font-semibold text-ink">
                  Alias: {medicine.aliases.join(', ')}
                </p>
              )}
            </div>
          </div>

          {/* Giant 40px+ Square Rack Code Stamp at Top-Right */}
          <div
            aria-label={`Lokasi ${medicine.rackCode}`}
            className="shrink-0 bg-paper border-[3px] border-ink rounded-[6px] px-3 py-1.5 text-center min-w-[116px]"
          >
            <span className="block font-display text-[12px] font-black tracking-widest text-ink leading-none">
              KODE RAK
            </span>
            <span className="block font-mono text-[38px] sm:text-[42px] font-bold text-ink leading-none mt-1 tabular-nums whitespace-nowrap">
              {shortRack}
            </span>
          </div>
        </div>

        {/* Bottom Row: Mono Stock Counters + Action Button */}
        <div className="pt-3 border-t-[3px] border-ink flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[17px] font-bold tabular-nums">
            <span
              className={cn(
                'px-2.5 py-1 rounded-[6px] border-[3px] border-ink',
                isOut
                  ? 'bg-sem-red text-white'
                  : isLow
                    ? 'bg-sem-yellow text-ink'
                    : 'bg-sem-green text-white'
              )}
            >
              {isOut ? 'HABIS (0)' : `TERSEDIA: ${available} ${medicine.saleUnit.toUpperCase()}`}
            </span>

            {medicine.reservedStock > 0 && (
              <span className="px-2.5 py-1 rounded-[6px] border-[3px] border-ink bg-sem-yellow text-ink">
                DIPESAN: {medicine.reservedStock}
              </span>
            )}
          </div>

          {action && <div className="shrink-0 flex items-center sm:justify-end">{action}</div>}
        </div>
      </div>
    </article>
  );
};
