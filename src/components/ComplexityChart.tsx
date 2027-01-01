'use client';

import { useId, useState } from 'react';
import type { PointerEvent } from 'react';
import type { Complexity } from '@/hooks/algorithms/general';
import { getGrowthCurves, GROWTHS } from '@/hooks/algorithms/growth';
import type {
  ComplexityCase,
  Growth,
  GrowthCurve,
} from '@/hooks/algorithms/growth';

const MAX_N = 50;
const MAX_STEPS = 100;

// The plot area inside the viewBox; the margins hold the axis text
const VIEW = { width: 240, height: 172 };
const PLOT = { left: 26, right: 204, top: 16, bottom: 144 };

const x = (n: number) =>
  PLOT.left + ((n - 1) / (MAX_N - 1)) * (PLOT.right - PLOT.left);
const y = (steps: number) =>
  PLOT.bottom - (steps / MAX_STEPS) * (PLOT.bottom - PLOT.top);

const CASE_COLORS: Record<ComplexityCase, string> = {
  best: 'var(--color-success-600)',
  average: 'var(--color-primary-400)',
  worst: 'var(--color-error-500)',
};

const CASE_NAMES: Record<ComplexityCase, string> = {
  best: 'Best',
  average: 'Average',
  worst: 'Worst',
};

const REFERENCES: Growth[] = ['log', 'linear', 'nLogN', 'quadratic'];

/** Where a curve leaves the plot: through the top or at the right edge. */
const getEnd = (growth: Growth) => {
  const { steps } = GROWTHS[growth];
  if (steps(MAX_N) <= MAX_STEPS) return { n: MAX_N, steps: steps(MAX_N) };
  let low = 1;
  let high = MAX_N;
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (steps(middle) > MAX_STEPS) high = middle;
    else low = middle;
  }
  return { n: low, steps: MAX_STEPS };
};

const getPath = (growth: Growth) => {
  const end = getEnd(growth);
  const points = Array.from({ length: 61 }, (_, i) => {
    const n = 1 + ((end.n - 1) * i) / 60;
    return `${x(n).toFixed(1)},${y(GROWTHS[growth].steps(n)).toFixed(1)}`;
  });
  return `M${points.join('L')}`;
};

// An end this close to another would put a label on top of a curve
const endsClose = (a: Growth, b: Growth) => {
  const [first, second] = [getEnd(a), getEnd(b)];
  return (
    Math.hypot(x(first.n) - x(second.n), y(first.steps) - y(second.steps)) < 12
  );
};

const getColor = ({ cases }: GrowthCurve) =>
  CASE_COLORS[cases.includes('average') ? 'average' : cases[0]];

const getCaseLabel = ({ cases }: GrowthCurve) =>
  cases.length === 3
    ? 'Every case'
    : cases.map((name) => CASE_NAMES[name]).join(' and ');

/** At least one step: the curves ignore constant work. */
const formatSteps = (growth: Growth, n: number) => {
  const steps = Math.max(1, Math.round(GROWTHS[growth].steps(n)));
  return `≈ ${steps.toLocaleString('en-US')} ${steps === 1 ? 'step' : 'steps'}`;
};

export const ComplexityChart = ({ complexity }: { complexity: Complexity }) => {
  const [size, setSize] = useState(10);
  const id = useId();
  const data = getGrowthCurves(complexity);
  if (!data) return null;
  const { curves, notes } = data;

  const references = REFERENCES.filter(
    (growth) => !curves.some((curve) => endsClose(curve.growth, growth)),
  );

  const followPointer = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    const position = ((event.clientX - box.left) / box.width) * VIEW.width;
    const ratio = (position - PLOT.left) / (PLOT.right - PLOT.left);
    const n = Math.round(1 + ratio * (MAX_N - 1));
    setSize(Math.min(MAX_N, Math.max(1, n)));
  };

  return (
    <div className="max-w-md space-y-3 rounded-lg bg-surface-800/30 p-2">
      <p className="text-xs text-surface-400">How the work grows with the input</p>
      <svg
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
        role="img"
        aria-label={`Steps by input size. ${curves
          .map(
            (curve) =>
              `${getCaseLabel(curve)}: grows like ${GROWTHS[curve.growth].label}`,
          )
          .join('. ')}.`}
        className="w-full touch-pan-y"
        onPointerDown={followPointer}
        onPointerMove={(event) => {
          if (event.buttons > 0) followPointer(event);
        }}
      >
        {[0, 50, 100].map((steps) => (
          <g key={steps}>
            <line
              x1={PLOT.left}
              x2={PLOT.right}
              y1={y(steps)}
              y2={y(steps)}
              className="stroke-surface-800"
            />
            <text
              x={PLOT.left - 5}
              y={y(steps) + 3}
              textAnchor="end"
              className="fill-surface-400 text-[10px]"
            >
              {steps}
            </text>
          </g>
        ))}
        {[1, 25, 50].map((n) => (
          <text
            key={n}
            x={x(n)}
            y={PLOT.bottom + 12}
            textAnchor="middle"
            className="fill-surface-400 text-[10px]"
          >
            {n}
          </text>
        ))}
        <text
          x={(PLOT.left + PLOT.right) / 2}
          y={VIEW.height - 3}
          textAnchor="middle"
          className="fill-surface-400 text-[10px]"
        >
          Input size (n)
        </text>

        {references.map((growth) => {
          const end = getEnd(growth);
          const atTop = end.n < MAX_N;
          return (
            <g key={growth} data-reference={growth}>
              <path
                d={getPath(growth)}
                fill="none"
                className="stroke-surface-500"
              />
              <text
                x={x(end.n) + (atTop ? 0 : 5)}
                y={y(end.steps) + (atTop ? -5 : 3)}
                textAnchor={atTop ? 'middle' : 'start'}
                className="fill-surface-400 text-[10px]"
              >
                {GROWTHS[growth].label}
              </text>
            </g>
          );
        })}

        <line
          x1={x(size)}
          x2={x(size)}
          y1={PLOT.top}
          y2={PLOT.bottom}
          className="stroke-surface-500"
        />
        {curves.map((curve) => (
          <path
            key={curve.growth}
            data-curve={curve.growth}
            d={getPath(curve.growth)}
            fill="none"
            stroke={getColor(curve)}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {curves.map((curve) => {
          const steps = GROWTHS[curve.growth].steps(size);
          if (steps > MAX_STEPS) return null;
          return (
            <circle
              key={curve.growth}
              cx={x(size)}
              cy={y(steps)}
              r={4}
              fill={getColor(curve)}
              strokeWidth={2}
              className="stroke-surface-950"
            />
          );
        })}
      </svg>

      <div className="flex items-center gap-3">
        <label htmlFor={id} className="text-xs text-surface-300">
          Input size <span className="inline-block w-10">n = {size}</span>
        </label>
        <input
          id={id}
          type="range"
          min={1}
          max={MAX_N}
          value={size}
          aria-valuetext={`n = ${size}. ${curves
            .map(
              (curve) =>
                `${getCaseLabel(curve)}: ${formatSteps(curve.growth, size)}`,
            )
            .join('. ')}`}
          onChange={(event) => setSize(Number(event.target.value))}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-primary-500 lg:h-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
        />
      </div>

      <ul className="space-y-2">
        {curves.map((curve) => (
          <li key={curve.growth} className="flex items-start gap-2 text-xs">
            <span
              aria-hidden="true"
              className="mt-[7px] h-0.5 w-4 shrink-0 rounded-full"
              style={{ backgroundColor: getColor(curve) }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2">
                <span className="text-surface-300">
                  {getCaseLabel(curve)}: {GROWTHS[curve.growth].label}
                </span>
                <span className="font-medium tabular-nums text-surface-100">
                  {formatSteps(curve.growth, size)}
                </span>
              </div>
              <p className="text-surface-400">
                {GROWTHS[curve.growth].doubling}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <p className="text-xs text-surface-400">
        {[
          ...notes,
          'The curves show the shape of the growth, not exact step counts or time.',
        ].join(' ')}
      </p>
    </div>
  );
};
