'use client';

import { useEffect, useState } from 'react';
import { MeasuredChart } from '@/components/MeasuredChart';
import { NavHeader } from '@/components/NavHeader';
import {
  sortingAlgorithms,
  sortingComplexities,
} from '@/hooks/algorithms/sortingAlgorithms';
import type { SortingAlgorithmType } from '@/hooks/algorithms/sortingAlgorithms';
import {
  DOUBLING_FROM,
  getDoublingFactor,
  measureGrowth,
  SIZES,
} from '@/hooks/measure';
import type { InputOrder, MeasuredPoint } from '@/hooks/measure';
import { createAlgoData } from '@/hooks/useSortingLogic';

// Checked for colour blindness on the page background. An algorithm keeps its
// slot while selected, so removing one does not recolour the others.
const COLORS = ['#338ced', '#e76624', '#00a888'];

const ORDERS: { id: InputOrder; label: string; hint: string }[] = [
  {
    id: 'random',
    label: 'Random',
    hint: 'Shuffled values, averaged over 5 inputs.',
  },
  {
    id: 'sorted',
    label: 'Already sorted',
    hint: 'Easy for some algorithms and a trap for others. Compare Bubble with Quick.',
  },
  {
    id: 'reversed',
    label: 'Reversed',
    hint: 'Largest value first, so every pair starts in the wrong order.',
  },
];

const BUTTON =
  'rounded-lg border px-3 text-sm touch-target transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 disabled:cursor-not-allowed disabled:opacity-40';
const SELECTED = 'border-primary-500 bg-primary-500/15 text-surface-100';
const UNSELECTED =
  'border-surface-700 bg-surface-900 text-surface-300 enabled:hover:bg-surface-800';

const LineKey = ({ color }: { color: string }) => (
  <span
    aria-hidden="true"
    className="inline-block h-0.5 w-4 shrink-0 rounded-full"
    style={{ backgroundColor: color }}
  />
);

export default function ComplexityPage() {
  const [slots, setSlots] = useState<(SortingAlgorithmType | null)[]>([
    'Bubble',
    'Quick',
    'Merge',
  ]);
  const [order, setOrder] = useState<InputOrder>('random');
  const [size, setSize] = useState<number | null>(null);
  // By input order and algorithm; the inputs are fixed, so results stay valid
  const [results, setResults] = useState<Record<string, MeasuredPoint[]>>({});

  const selected = slots.flatMap((name, i) =>
    name ? [{ name, color: COLORS[i] }] : [],
  );
  const series = selected.flatMap(({ name, color }) => {
    const points = results[`${order}:${name}`];
    return points ? [{ name, color, points }] : [];
  });
  const missing = selected.find(({ name }) => !results[`${order}:${name}`])
    ?.name;

  // One algorithm at a time; each result starts the next
  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    void measureGrowth(
      createAlgoData(missing).gen,
      order,
      () => cancelled,
    ).then((points) => {
      if (points) {
        setResults((old) => ({ ...old, [`${order}:${missing}`]: points }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [missing, order]);

  const toggle = (name: SortingAlgorithmType) =>
    setSlots((old) => {
      const free = old.includes(name) ? old.indexOf(name) : old.indexOf(null);
      return old.map((slot, i) =>
        i === free ? (slot === name ? null : name) : slot,
      );
    });

  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-8 p-4 pb-16 lg:p-8">
      <NavHeader title="Complexity Lab" subtitle="Measured, not just theory" />

      <p className="max-w-2xl text-sm leading-relaxed text-surface-300">
        Big-O says how work grows, not how long it takes. Here each algorithm
        really sorts lists of up to {SIZES[SIZES.length - 1]} items, and its
        comparisons, moves and reads are counted.
      </p>

      <div className="space-y-5">
        <div role="group" aria-labelledby="order-label" className="space-y-2">
          <h2 id="order-label" className="text-sm font-medium text-surface-200">
            Order of the input
          </h2>
          <div className="flex flex-wrap gap-2">
            {ORDERS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={order === id}
                onClick={() => setOrder(id)}
                className={`${BUTTON} ${order === id ? SELECTED : UNSELECTED}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-sm text-surface-400">
            {ORDERS.find(({ id }) => id === order)?.hint}
          </p>
        </div>

        <div role="group" aria-labelledby="algo-label" className="space-y-2">
          <h2 id="algo-label" className="text-sm font-medium text-surface-200">
            Algorithms (up to {COLORS.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {sortingAlgorithms.map((name) => {
              const color = selected.find((s) => s.name === name)?.color;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={color !== undefined}
                  disabled={!color && !slots.includes(null)}
                  onClick={() => toggle(name)}
                  className={`flex items-center gap-2 ${BUTTON} ${color ? SELECTED : UNSELECTED}`}
                >
                  {color && <LineKey color={color} />}
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p role="status" className="sr-only">
        {missing ? `Measuring ${missing}` : 'Measurements ready'}
      </p>

      {selected.length === 0 ? (
        <p className="rounded-xl border border-surface-800 p-8 text-center text-sm text-surface-400">
          Choose an algorithm to measure.
        </p>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section
            aria-labelledby="chart-label"
            className="rounded-xl border border-surface-800 p-4"
          >
            <h2
              id="chart-label"
              className="mb-3 text-sm font-medium text-surface-200"
            >
              Operations by input size
            </h2>
            <MeasuredChart series={series} size={size} onSizeChange={setSize} />
          </section>

          <div className="overflow-x-auto rounded-xl border border-surface-800 p-4">
            <table className="w-full text-right text-sm tabular-nums">
              <caption className="mb-3 text-left text-sm font-medium text-surface-200">
                Operations counted
              </caption>
              <thead>
                <tr className="text-surface-300">
                  <th scope="col" className="py-2 text-left font-medium">
                    n
                  </th>
                  {selected.map(({ name, color }) => (
                    <th
                      key={name}
                      scope="col"
                      className="py-2 pl-3 font-medium"
                    >
                      <span className="inline-flex items-center gap-2">
                        <LineKey color={color} />
                        {name}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SIZES.map((n, i) => (
                  <tr
                    key={n}
                    className={`border-t border-surface-800 ${n === size ? 'bg-surface-800' : ''}`}
                  >
                    <th
                      scope="row"
                      className="py-1.5 text-left font-normal text-surface-400"
                    >
                      {n}
                    </th>
                    {selected.map(({ name }) => (
                      <td key={name} className="py-1.5 pl-3 text-surface-100">
                        {results[`${order}:${name}`]?.[i].work.toLocaleString(
                          'en-US',
                        ) ?? '…'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-surface-600">
                  <th
                    scope="row"
                    className="py-2 text-left font-medium text-surface-200"
                  >
                    {DOUBLING_FROM} → {DOUBLING_FROM * 2}
                  </th>
                  {selected.map(({ name }) => {
                    const factor = getDoublingFactor(
                      results[`${order}:${name}`] ?? [],
                    );
                    return (
                      <td
                        key={name}
                        className="py-2 pl-3 font-medium text-surface-100"
                      >
                        {factor ? `×${factor.toFixed(1)}` : '…'}
                      </td>
                    );
                  })}
                </tr>
                {(['best', 'average', 'worst'] as const).map((name) => (
                  <tr key={name} className="text-surface-300">
                    <th
                      scope="row"
                      className="py-1 text-left font-normal text-surface-400"
                    >
                      Theory, {name}
                    </th>
                    {selected.map((algo) => (
                      <td key={algo.name} className="whitespace-nowrap py-1 pl-3">
                        {sortingComplexities[algo.name][name]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tfoot>
            </table>
            <p className="mt-3 text-sm leading-relaxed text-surface-400">
              When the input doubles from {DOUBLING_FROM} to{' '}
              {DOUBLING_FROM * 2}, work of O(n) grows about ×2, O(n log n)
              about ×2.3 and O(n²) about ×4.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
