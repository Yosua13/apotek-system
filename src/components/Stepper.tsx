import React from 'react';
import { Check } from '@phosphor-icons/react';
import { cn } from '../utils/cn';

export interface StepItem {
  title: string;
  hint: string;
}

interface StepperProps {
  steps: StepItem[];
  currentStep: number; // 0-indexed
  onStepClick?: (stepIndex: number) => void;
}

export const Stepper: React.FC<StepperProps> = ({ steps, currentStep, onStepClick }) => {
  const active = steps[currentStep] ?? steps[0];

  return (
    <section
      aria-label="Tahapan pekerjaan"
      className="bg-surface border-[3px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] p-4 sm:p-5 mb-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b-[3px] border-ink">
        <div className="min-w-0">
          <p className="font-mono text-[16px] font-bold uppercase tracking-wider text-ink">
            LANGKAH {currentStep + 1} DARI {steps.length}
          </p>
          <h2 className="font-display text-[24px] font-black text-ink leading-tight uppercase">
            {active.title}
          </h2>
        </div>

        {/* Signboard-style connected square numbered boxes */}
        <ol className="flex items-center flex-wrap gap-y-2" aria-label="Daftar langkah">
          {steps.map((step, index) => {
            const isDone = index < currentStep;
            const isActive = index === currentStep;
            const canClick = onStepClick && isDone;

            const box = (
              <span className="inline-flex items-center gap-2">
                <span
                  className={cn(
                    'w-11 h-11 rounded-[6px] border-[3px] border-ink flex items-center justify-center font-mono text-[19px] font-bold shrink-0',
                    isDone && 'bg-sem-green text-white',
                    isActive && 'bg-ink text-white',
                    !isDone && !isActive && 'bg-paper text-ink'
                  )}
                >
                  {isDone ? <Check size={24} weight="bold" aria-hidden="true" /> : index + 1}
                </span>
                <span
                  className={cn(
                    'hidden xl:inline font-display text-[16px] uppercase whitespace-nowrap',
                    isActive ? 'font-black text-ink underline decoration-[3px] underline-offset-4' : 'font-bold text-ink'
                  )}
                >
                  {step.title}
                </span>
              </span>
            );

            return (
              <li key={step.title} className="flex items-center">
                {canClick ? (
                  <button
                    type="button"
                    onClick={() => onStepClick(index)}
                    className="min-h-[48px] px-1 cursor-pointer"
                    aria-label={`Kembali ke langkah ${index + 1}: ${step.title}`}
                  >
                    {box}
                  </button>
                ) : (
                  <div className="min-h-[48px] flex items-center px-1">{box}</div>
                )}
                {index < steps.length - 1 && (
                  <span
                    className={cn(
                      'w-6 sm:w-8 h-[3px] mx-1 shrink-0',
                      isDone ? 'bg-sem-green' : 'bg-ink'
                    )}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <p className="text-[19px] font-semibold text-ink pt-3">{active.hint}</p>
    </section>
  );
};
