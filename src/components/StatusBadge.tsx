import React from 'react';
import { CheckCircle, Clock, Warning, Truck } from '@phosphor-icons/react';
import { cn } from '../utils/cn';

export type StatusColor = 'green' | 'yellow' | 'red' | 'blue';

interface StatusBadgeProps {
  color: StatusColor;
  label: string;
  className?: string;
}

const COLOR_MAP: Record<StatusColor, { wrap: string; icon: React.ReactNode }> = {
  green: {
    wrap: 'bg-sem-green text-white border-ink',
    icon: <CheckCircle size={20} weight="bold" className="shrink-0" aria-hidden="true" />,
  },
  yellow: {
    wrap: 'bg-sem-yellow text-ink border-ink',
    icon: <Clock size={20} weight="bold" className="shrink-0" aria-hidden="true" />,
  },
  red: {
    wrap: 'bg-sem-red text-white border-ink',
    icon: <Warning size={20} weight="bold" className="shrink-0" aria-hidden="true" />,
  },
  blue: {
    wrap: 'bg-sem-blue text-white border-ink',
    icon: <Truck size={20} weight="bold" className="shrink-0" aria-hidden="true" />,
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ color, label, className }) => {
  const cfg = COLOR_MAP[color];
  return (
    <span
      className={cn(
        'font-display uppercase inline-flex items-center gap-2 px-3 py-1.5 rounded-[6px] border-[3px] text-[15px] font-black leading-none tracking-[-0.01em] whitespace-nowrap shrink-0',
        cfg.wrap,
        className
      )}
    >
      {cfg.icon}
      <span>{label}</span>
    </span>
  );
};
