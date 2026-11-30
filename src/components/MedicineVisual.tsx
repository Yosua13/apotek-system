import React from 'react';
import type { Medicine, SaleUnit } from '../types/pharmacy';
import { cn } from '../utils/cn';

interface MedicineVisualProps {
  medicine: Pick<Medicine, 'name' | 'packagingStyle' | 'saleUnit' | 'customPhotoUrl'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const UNIT_PALETTE: Record<SaleUnit, { fill: string; text: string }> = {
  Strip: { fill: '#06603A', text: '#FFFFFF' },
  Sachet: { fill: '#FFD23F', text: '#0B1F2A' },
  Botol: { fill: '#0A3FB5', text: '#FFFFFF' },
  Tube: { fill: '#B3141B', text: '#FFFFFF' },
};

/**
 * Flat 2-3 color pharmacy packaging SVG illustration (box, strip, bottle, sachet, tube)
 * strictly obeying the 7-color Pharmacy Label palette.
 */
export const MedicineVisual: React.FC<MedicineVisualProps> = ({
  medicine,
  size = 'md',
  className,
}) => {
  const sizeClass =
    size === 'sm' ? 'w-16 h-16' : size === 'lg' ? 'w-28 h-28' : 'w-24 h-24';

  if (medicine.customPhotoUrl) {
    return (
      <div
        className={cn(
          'rounded-[6px] border-[3px] border-ink bg-surface overflow-hidden shrink-0 flex items-center justify-center',
          sizeClass,
          className
        )}
      >
        <img
          src={medicine.customPhotoUrl}
          alt={`Kemasan ${medicine.name}`}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  const palette = UNIT_PALETTE[medicine.saleUnit] ?? UNIT_PALETTE.Strip;
  const shortTitle = medicine.name.split(' ')[0].slice(0, 8).toUpperCase();
  const dosageMatch = medicine.name.match(/(\d+(?:\.\d+)?(?:mg|ml|g|%))/i);
  const dosageText = dosageMatch ? dosageMatch[1] : medicine.saleUnit.toUpperCase();

  return (
    <div
      className={cn(
        'rounded-[6px] border-[3px] border-ink bg-paper overflow-hidden shrink-0 flex items-center justify-center p-1',
        sizeClass,
        className
      )}
      role="img"
      aria-label={`Ilustrasi kemasan ${medicine.name}`}
    >
      {medicine.packagingStyle === 'botol' ? (
        <svg viewBox="0 0 96 96" className="w-full h-full">
          {/* Cap */}
          <rect x="33" y="6" width="30" height="14" rx="2" fill="#0B1F2A" />
          {/* Neck */}
          <rect x="37" y="20" width="22" height="8" fill="#FFFFFF" stroke="#0B1F2A" strokeWidth="3" />
          {/* Body */}
          <rect x="20" y="28" width="56" height="62" rx="6" fill="#FFFFFF" stroke="#0B1F2A" strokeWidth="3.5" />
          {/* Flat color label */}
          <rect x="22" y="40" width="52" height="36" fill={palette.fill} stroke="#0B1F2A" strokeWidth="2.5" />
          <text x="48" y="56" textAnchor="middle" fill={palette.text} fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
            {shortTitle}
          </text>
          <text x="48" y="69" textAnchor="middle" fill={palette.text} fontSize="9.5" fontWeight="700" fontFamily="monospace">
            {dosageText}
          </text>
        </svg>
      ) : medicine.packagingStyle === 'sachet' ? (
        <svg viewBox="0 0 96 96" className="w-full h-full">
          {/* Sachet body */}
          <rect x="16" y="8" width="64" height="80" rx="3" fill={palette.fill} stroke="#0B1F2A" strokeWidth="3.5" />
          {/* Crimp lines */}
          <line x1="16" y1="18" x2="80" y2="18" stroke="#0B1F2A" strokeWidth="3" strokeDasharray="4 3" />
          <line x1="16" y1="78" x2="80" y2="78" stroke="#0B1F2A" strokeWidth="3" strokeDasharray="4 3" />
          {/* White center tag */}
          <rect x="24" y="30" width="48" height="36" rx="2" fill="#FFFFFF" stroke="#0B1F2A" strokeWidth="3" />
          <text x="48" y="46" textAnchor="middle" fill="#0B1F2A" fontSize="9" fontWeight="900" fontFamily="sans-serif">
            {shortTitle}
          </text>
          <text x="48" y="59" textAnchor="middle" fill="#0B1F2A" fontSize="9" fontWeight="700" fontFamily="monospace">
            {dosageText}
          </text>
        </svg>
      ) : medicine.packagingStyle === 'tube' ? (
        <svg viewBox="0 0 96 96" className="w-full h-full">
          {/* Tube cap */}
          <rect x="38" y="6" width="20" height="13" rx="2" fill="#0B1F2A" />
          {/* Tube body */}
          <path d="M35 19 L61 19 L70 32 L66 88 L30 88 L26 32 Z" fill="#FFFFFF" stroke="#0B1F2A" strokeWidth="3.5" />
          {/* Flat color band */}
          <rect x="29" y="36" width="38" height="34" fill={palette.fill} stroke="#0B1F2A" strokeWidth="2.5" />
          <text x="48" y="51" textAnchor="middle" fill={palette.text} fontSize="8.5" fontWeight="900" fontFamily="sans-serif">
            {shortTitle.slice(0, 7)}
          </text>
          <text x="48" y="64" textAnchor="middle" fill={palette.text} fontSize="8.5" fontWeight="700" fontFamily="monospace">
            {dosageText}
          </text>
          {/* Crimped base */}
          <line x1="30" y1="81" x2="66" y2="81" stroke="#0B1F2A" strokeWidth="3" />
        </svg>
      ) : medicine.packagingStyle === 'box-tablet' ? (
        <svg viewBox="0 0 96 96" className="w-full h-full">
          {/* Flat blister strip */}
          <rect x="10" y="14" width="76" height="68" rx="4" fill="#FFFFFF" stroke="#0B1F2A" strokeWidth="3.5" />
          <rect x="10" y="14" width="76" height="22" rx="2" fill={palette.fill} stroke="#0B1F2A" strokeWidth="3" />
          <text x="48" y="29" textAnchor="middle" fill={palette.text} fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
            {shortTitle}
          </text>
          {/* 2x3 tablet circles */}
          <circle cx="27" cy="49" r="6" fill="#F4F1EA" stroke="#0B1F2A" strokeWidth="2.5" />
          <circle cx="48" cy="49" r="6" fill="#F4F1EA" stroke="#0B1F2A" strokeWidth="2.5" />
          <circle cx="69" cy="49" r="6" fill="#F4F1EA" stroke="#0B1F2A" strokeWidth="2.5" />
          <circle cx="27" cy="68" r="6" fill="#F4F1EA" stroke="#0B1F2A" strokeWidth="2.5" />
          <circle cx="48" cy="68" r="6" fill="#F4F1EA" stroke="#0B1F2A" strokeWidth="2.5" />
          <circle cx="69" cy="68" r="6" fill="#F4F1EA" stroke="#0B1F2A" strokeWidth="2.5" />
        </svg>
      ) : (
        <svg viewBox="0 0 96 96" className="w-full h-full">
          {/* Medicine Box */}
          <rect x="8" y="12" width="80" height="58" rx="4" fill="#FFFFFF" stroke="#0B1F2A" strokeWidth="3.5" />
          <rect x="8" y="12" width="80" height="22" rx="2" fill={palette.fill} stroke="#0B1F2A" strokeWidth="3" />
          <text x="48" y="27" textAnchor="middle" fill={palette.text} fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
            {shortTitle}
          </text>
          {/* Capsules */}
          <rect x="18" y="45" width="16" height="11" rx="5.5" fill={palette.fill} stroke="#0B1F2A" strokeWidth="2.5" />
          <rect x="40" y="45" width="16" height="11" rx="5.5" fill="#F4F1EA" stroke="#0B1F2A" strokeWidth="2.5" />
          <rect x="62" y="45" width="16" height="11" rx="5.5" fill={palette.fill} stroke="#0B1F2A" strokeWidth="2.5" />
          <text x="48" y="86" textAnchor="middle" fill="#0B1F2A" fontSize="11" fontWeight="700" fontFamily="monospace">
            {dosageText}
          </text>
        </svg>
      )}
    </div>
  );
};
