'use client';

import type { PointerEvent } from 'react';
import { SIZES } from '@/hooks/measure';
import type { MeasuredPoint } from '@/hooks/measure';

export interface MeasuredSeries {
  name: string;
  color: string;
  points: MeasuredPoint[];
}

interface Props {
  series: MeasuredSeries[];
  /** The highlighted input size. */
  size: number | null;
  onSizeChange: (size: number | null) => void;
}

const VIEW = { width: 480, height: 280 };
const PLOT = { left: 52, right: 466, top: 14, bottom: 238 };
const MAX_N = SIZES[SIZES.length - 1];

const x = (n: number) => PLOT.left + (n / MAX_N) * (PLOT.right - PLOT.left);

/** Rounds up to a clean axis end whose half is clean too. */
export const getAxisMax = (value: number) => {
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  const step = [1, 2, 4, 6, 8, 10].find((s) => s * unit >= value) ?? 10;
  return Math.max(10, step * unit);
};

export const MeasuredChart = ({ series, size, onSizeChange }: Props) => {
  const max = getAxisMax(
    Math.max(0, ...series.flatMap(({ points }) => points.map((p) => p.work))),
  );
  const y = (work: number) =>
    PLOT.bottom - (work / max) * (PLOT.bottom - PLOT.top);

  const followPointer = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    const position = ((event.clientX - box.left) / box.width) * VIEW.width;
    onSizeChange(
      SIZES.reduce((best, n) =>
        Math.abs(x(n) - position) < Math.abs(x(best) - position) ? n : best,
      ),
    );
  };

  return (
    <svg
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      role="img"
      aria-label={`Operations by input size for ${series.map(({ name }) => name).join(', ')}. The table below has the values.`}
      className="w-full touch-pan-y"
      onPointerDown={followPointer}
      onPointerMove={followPointer}
      onPointerLeave={() => onSizeChange(null)}
    >
      {[0, max / 2, max].map((work) => (
        <g key={work}>
          <line
            x1={PLOT.left}
            x2={PLOT.right}
            y1={y(work)}
            y2={y(work)}
            className="stroke-surface-800"
          />
          <text
            x={PLOT.left - 8}
            y={y(work) + 4}
            textAnchor="end"
            className="fill-surface-400 text-xs tabular-nums"
          >
            {work.toLocaleString('en-US')}
          </text>
        </g>
      ))}
      {[0, 50, 100, 150, 200].map((n) => (
        <text
          key={n}
          x={x(n)}
          y={PLOT.bottom + 17}
          textAnchor="middle"
          className="fill-surface-400 text-xs"
        >
          {n}
        </text>
      ))}
      <text
        x={(PLOT.left + PLOT.right) / 2}
        y={VIEW.height - 5}
        textAnchor="middle"
        className="fill-surface-400 text-xs"
      >
        Items to sort (n)
      </text>
      {size !== null && (
        <line
          x1={x(size)}
          x2={x(size)}
          y1={PLOT.top}
          y2={PLOT.bottom}
          className="stroke-surface-500"
        />
      )}
      {series.map(({ name, color, points }) => (
        <g key={name} data-series={name}>
          <polyline
            points={points.map((p) => `${x(p.n)},${y(p.work)}`).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.map((p) => (
            <circle
              key={p.n}
              cx={x(p.n)}
              cy={y(p.work)}
              r={p.n === size ? 6 : 4}
              fill={color}
              strokeWidth={2}
              className="stroke-surface-950"
            />
          ))}
        </g>
      ))}
    </svg>
  );
};
