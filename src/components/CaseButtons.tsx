'use client';

import type { CaseInput, CaseInputs } from '@/hooks/algorithms/caseInputs';

interface Props {
  cases: CaseInputs;
  disabled: boolean;
  onSelect: (input: CaseInput) => void;
}

const NAMES = { best: 'Best case', worst: 'Worst case' };

/** Loads an input on which the algorithm does little or much work. */
export const CaseButtons = ({ cases, disabled, onSelect }: Props) => (
  <div role="group" aria-label="Example inputs" className="mb-4 space-y-2">
    {(['best', 'worst'] as const).map((name) => {
      const input = cases[name];
      return (
        input && (
          <div key={name} className="flex items-center gap-3">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSelect(input)}
              className="shrink-0 w-28 rounded-lg border border-surface-700 bg-surface-800 px-3 text-xs font-bold text-surface-200 transition-colors touch-target enabled:hover:bg-surface-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
            >
              {NAMES[name]}
            </button>
            <p className="text-xs text-surface-400">
              {input.why[0].toUpperCase() + input.why.slice(1)}.
            </p>
          </div>
        )
      );
    })}
    {cases.note && <p className="text-xs text-surface-400">{cases.note}</p>}
  </div>
);
