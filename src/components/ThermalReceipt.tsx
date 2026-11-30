import React from 'react';
import { motion } from 'framer-motion';

interface ThermalReceiptProps {
  headerLabel: string;
  bigCode: string;
  timestamp: string;
  codeTestId?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Thermal printer receipt component with paper background, dashed ink dividers,
 * sawtooth perforated bottom edge, and top-down print slide animation (<= 300ms).
 */
export const ThermalReceipt: React.FC<ThermalReceiptProps> = ({
  headerLabel,
  bigCode,
  timestamp,
  codeTestId,
  children,
  footer,
}) => {
  return (
    <div className="overflow-hidden pt-2 pb-4 max-w-lg mx-auto">
      {/* Thermal Printer Slot Bar */}
      <div className="h-4 bg-ink rounded-[6px] mb-[-6px] relative z-10" aria-hidden="true" />

      <motion.div
        initial={{ y: -42, opacity: 0.2 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 38, duration: 0.28 }}
        className="relative"
      >
        <div className="bg-paper border-x-[3px] border-t-[3px] border-ink px-6 pt-7 pb-6 text-ink">
          <div className="text-center pb-5 border-b-[3px] border-dashed border-ink">
            <p className="font-display text-[16px] font-black uppercase tracking-wider text-ink">
              {headerLabel}
            </p>
            <p
              data-testid={codeTestId}
              className="font-mono text-[72px] sm:text-[84px] font-bold text-ink leading-none tracking-tight my-3 tabular-nums"
            >
              {bigCode}
            </p>
            <p className="font-mono text-[15px] font-bold text-ink tabular-nums">
              {timestamp}
            </p>
          </div>

          <div className="py-5 border-b-[3px] border-dashed border-ink">{children}</div>

          {footer && <div className="pt-5">{footer}</div>}
        </div>

        {/* Sawtooth Perforated Thermal Paper Bottom Edge */}
        <svg
          viewBox="0 0 400 18"
          preserveAspectRatio="none"
          className="w-full h-[18px] block"
          aria-hidden="true"
        >
          <polygon
            points="0,0 400,0 400,2 390,16 380,2 370,16 360,2 350,16 340,2 330,16 320,2 310,16 300,2 290,16 280,2 270,16 260,2 250,16 240,2 230,16 220,2 210,16 200,2 190,16 180,2 170,16 160,2 150,16 140,2 130,16 120,2 110,16 100,2 90,16 80,2 70,16 60,2 50,16 40,2 30,16 20,2 10,16 0,2"
            fill="#F4F1EA"
          />
          <polyline
            points="1.5,0 1.5,2 10,16 20,2 30,16 40,2 50,16 60,2 70,16 80,2 90,16 100,2 110,16 120,2 130,16 140,2 150,16 160,2 170,16 180,2 190,16 200,2 210,16 220,2 230,16 240,2 250,16 260,2 270,16 280,2 290,16 300,2 310,16 320,2 330,16 340,2 350,16 360,2 370,16 380,2 390,16 398.5,2 398.5,0"
            fill="none"
            stroke="#0B1F2A"
            strokeWidth="3"
            strokeLinejoin="miter"
          />
        </svg>
      </motion.div>
    </div>
  );
};
