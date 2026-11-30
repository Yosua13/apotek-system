import React from 'react';
import { cn } from '../utils/cn';

export type ButtonSemantic = 'green' | 'yellow' | 'red' | 'blue' | 'outline' | 'dark';

export interface BigButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonSemantic;
  size?: 'primary' | 'secondary' | 'icon';
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonSemantic, string> = {
  green: 'bg-sem-green text-white border-ink',
  yellow: 'bg-sem-yellow text-ink border-ink',
  red: 'bg-sem-red text-white border-ink',
  blue: 'bg-sem-blue text-white border-ink',
  dark: 'bg-ink text-white border-ink',
  outline: 'bg-surface text-ink border-ink',
};

const SIZE_CLASSES = {
  primary: 'min-h-[64px] px-6 py-3 text-[20px] font-black tracking-[-0.02em] gap-3',
  secondary: 'min-h-[52px] px-5 py-2.5 text-[18px] font-extrabold tracking-[-0.02em] gap-2.5',
  icon: 'min-h-[52px] min-w-[52px] p-2.5',
};

export const BigButton = React.forwardRef<HTMLButtonElement, BigButtonProps>(
  (
    {
      variant = 'green',
      size = 'primary',
      icon,
      fullWidth = false,
      className,
      children,
      disabled,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        className={cn(
          'font-display uppercase inline-flex items-center justify-center leading-none border-[3px] rounded-[6px] select-none whitespace-nowrap shrink-0 cursor-pointer tactile-press',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          disabled && 'bg-paper text-ink opacity-50 cursor-not-allowed shadow-none',
          fullWidth && 'w-full',
          className
        )}
        {...rest}
      >
        {icon && (
          <span className="shrink-0 flex items-center" aria-hidden="true">
            {icon}
          </span>
        )}
        {children && <span className="truncate">{children}</span>}
      </button>
    );
  }
);

BigButton.displayName = 'BigButton';
