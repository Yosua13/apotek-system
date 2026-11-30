import React from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import { Check } from '@phosphor-icons/react';
import { cn } from '../utils/cn';

interface BigCheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
  id?: string;
}

export const BigCheckbox: React.FC<BigCheckboxProps> = ({
  checked,
  onCheckedChange,
  ariaLabel,
  disabled = false,
  id,
}) => {
  return (
    <Checkbox.Root
      id={id}
      checked={checked}
      disabled={disabled}
      onCheckedChange={(val) => onCheckedChange(val === true)}
      aria-label={ariaLabel}
      className={cn(
        'w-12 h-12 min-w-[48px] min-h-[48px] rounded-[6px] border-[3px] border-ink flex items-center justify-center cursor-pointer shrink-0 tactile-press',
        checked ? 'bg-sem-green text-white' : 'bg-surface text-ink',
        disabled && 'opacity-50 cursor-not-allowed shadow-none'
      )}
    >
      <Checkbox.Indicator>
        <Check size={28} weight="bold" aria-hidden="true" />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
};
