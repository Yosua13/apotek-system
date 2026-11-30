import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from '@phosphor-icons/react';
import { cn } from '../utils/cn';

interface DialogModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const DialogModal: React.FC<DialogModalProps> = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidthClass = 'max-w-2xl',
}) => {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* Flat ink scrim with ZERO blur */}
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/60" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-h-[90vh] overflow-y-auto bg-surface border-[3px] border-ink rounded-[6px] p-6 shadow-[4px_4px_0_#0B1F2A]',
            maxWidthClass
          )}
        >
          <div className="flex items-start justify-between gap-4 pb-4 mb-4 border-b-[3px] border-ink">
            <div>
              <Dialog.Title className="font-display text-[24px] font-black text-ink uppercase leading-tight">
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description className="text-[18px] font-semibold text-ink mt-1">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Tutup jendela"
                className="min-h-[48px] min-w-[48px] rounded-[6px] border-[3px] border-ink bg-paper text-ink flex items-center justify-center cursor-pointer shrink-0 tactile-press"
              >
                <X size={24} weight="bold" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
