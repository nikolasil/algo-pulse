'use client';

interface Props<T extends string> {
  operations: readonly T[];
  value: T;
  disabled: boolean;
  onSelect: (op: T) => void;
}

/** Columns that leave no gap for the given number of operations. */
const COLUMNS: Record<number, string> = {
  3: 'grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
  6: 'grid-cols-3 sm:grid-cols-6',
};

export const OperationPicker = <T extends string>({
  operations,
  value,
  disabled,
  onSelect,
}: Props<T>) => (
  <div
    role="group"
    aria-label="Operation"
    className={`grid ${COLUMNS[operations.length] ?? COLUMNS[6]} gap-2 pb-2 lg:pt-4`}
  >
    {operations.map((name) => (
      <button
        key={name}
        type="button"
        aria-pressed={value === name}
        disabled={disabled}
        onClick={() => onSelect(name)}
        className={`py-2 rounded-lg text-xs font-bold uppercase transition-colors touch-target disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 ${
          value === name
            ? 'bg-primary-500 text-surface-950'
            : 'bg-surface-800 text-surface-300 hover:bg-surface-700'
        }`}
      >
        {name}
      </button>
    ))}
  </div>
);
