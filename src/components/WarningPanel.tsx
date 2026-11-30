import React from 'react';
import { Warning } from '@phosphor-icons/react';
import { cn } from '../utils/cn';

interface WarningPanelProps {
  title: string;
  message?: string;
  tone?: 'yellow' | 'red';
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export const WarningPanel: React.FC<WarningPanelProps> = ({
  title,
  message,
  tone = 'yellow',
  action,
  children,
  className,
}) => {
  const isRed = tone === 'red';
  return (
    <div
      role="alert"
      className={cn(
        'border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-4 sm:p-5 space-y-3',
        isRed ? 'bg-sem-red text-white' : 'bg-sem-yellow text-ink',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Warning size={32} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-display text-[20px] font-black leading-snug">{title}</p>
            {message && <p className="text-[18px] font-semibold mt-1">{message}</p>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </div>
  );
};
