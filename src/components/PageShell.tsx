import React from 'react';
import { useNavigate } from 'react-router-dom';
import { House, ArrowsLeftRight } from '@phosphor-icons/react';
import { cn } from '../utils/cn';

interface PageShellProps {
  roleName: string;
  children: React.ReactNode;
  onHomeClick?: () => void;
  narrowMobile?: boolean;
}

export const PageShell: React.FC<PageShellProps> = ({
  roleName,
  children,
  onHomeClick,
  narrowMobile = false,
}) => {
  const navigate = useNavigate();

  const handleHome = () => {
    if (onHomeClick) {
      onHomeClick();
    } else {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Crisp 1-row pharmacy top strip with thick 3px ink bottom border */}
      <header className="sticky top-0 z-30 bg-surface border-b-[3px] border-ink">
        <div
          className={cn(
            'mx-auto px-3 sm:px-6 h-[72px] flex items-center justify-between gap-2 sm:gap-4',
            narrowMobile ? 'max-w-xl' : 'max-w-7xl'
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleHome}
              className="min-h-[48px] px-3 sm:px-4 rounded-[6px] border-[3px] border-ink bg-paper text-ink font-display font-black uppercase text-[15px] sm:text-[17px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 tactile-press"
              aria-label="Kembali ke beranda"
            >
              <House size={22} weight="bold" aria-hidden="true" />
              <span>BERANDA</span>
            </button>
            <h1 className="font-display text-[20px] sm:text-[30px] font-black text-ink uppercase tracking-[-0.02em] truncate leading-none">
              {roleName}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="min-h-[48px] px-3 rounded-[6px] border-[3px] border-ink bg-surface text-ink font-display font-extrabold uppercase text-[14px] sm:text-[16px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 tactile-press"
            aria-label="Ganti peran pengguna"
          >
            <ArrowsLeftRight size={20} weight="bold" aria-hidden="true" />
            <span>GANTI PERAN</span>
          </button>
        </div>
      </header>

      <main
        className={cn(
          'flex-1 w-full mx-auto px-4 sm:px-6 py-6',
          narrowMobile ? 'max-w-xl' : 'max-w-7xl'
        )}
      >
        {children}
      </main>
    </div>
  );
};
