'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import type { StepAction } from '@/hooks/algorithms/general';

type VisualizerBarStatus =
  | 'idle'
  | 'comparing'
  | 'swapping'
  | 'reading'
  | 'pivot'
  | 'found'
  | 'sorted';

interface VisualizerBarProps {
  val: number;
  status: VisualizerBarStatus;
  maxVal?: number;
  className?: string;
  isFirst?: boolean;
  isLast?: boolean;
  barWidth?: number;
  dimmed?: boolean;
}

export const VisualizerBar = ({
  val,
  status,
  maxVal = 100,
  className = '',
  isFirst = false,
  isLast = false,
  barWidth = 24,
  dimmed = false,
}: VisualizerBarProps) => {
  const colors = {
    idle: 'bg-surface-500',
    comparing: 'bg-error-500 shadow-lg z-10',
    swapping: 'bg-indigo-400 shadow-lg z-10',
    reading: 'bg-primary-500 shadow-lg z-10',
    pivot: 'bg-warning-400 shadow-lg z-10',
    found: 'bg-success-400 shadow-xl z-20',
    sorted: 'bg-success-400',
  } as const;

  const roundedClass = `
    ${isFirst ? 'rounded-l-lg' : 'rounded-l-sm'}
    ${isLast ? 'rounded-r-lg' : 'rounded-r-sm'}
  `;

  const showLabel = barWidth >= 20;

  return (
    <div
      data-testid="visualizer-bar"
      className={`
        relative w-full
        ${colors[status]} ${roundedClass} ${className}
        ${dimmed ? 'opacity-25' : ''}
        transition-[height,background-color,opacity] duration-200 ease-out
      `}
      style={{ height: `${Math.max((val / maxVal) * 100, 4)}%` }}
    >
      {status === 'found' && (
        <div
          data-testid="bar-sparkle"
          className="absolute -top-1 left-0 right-0 h-1 bg-white blur-[2px] z-30 animate-pulse-soft"
        />
      )}

      <div
        className={`absolute top-0 left-0 right-0 h-0.5 w-full brightness-150 ${roundedClass} ${
          status !== 'idle' ? 'bg-white/50' : 'bg-white/10'
        }`}
      />

      {showLabel && (
        <span
          className={`
            absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] font-mono font-bold select-none
            ${status === 'idle' ? 'text-surface-400' : 'text-surface-200'}
          `}
        >
          {val}
        </span>
      )}

      {/* Marker shapes so that states do not rely on colour alone */}
      {status === 'found' && (
        <Check
          data-testid="bar-found-marker"
          size={14}
          strokeWidth={4}
          className="absolute -top-5 left-1/2 -translate-x-1/2 text-success-400 z-40"
        />
      )}
      {status === 'comparing' && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-l-transparent border-r-4 border-r-transparent border-b-8 border-b-error-500 z-40" />
      )}
      {status === 'swapping' && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-2 h-2 bg-indigo-400 z-40" />
      )}
      {status === 'reading' && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full border-2 border-primary-500 z-40" />
      )}
      {status === 'pivot' && (
        <div
          data-testid="bar-pivot-marker"
          className="absolute -top-3 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-warning-400 z-40"
        />
      )}
    </div>
  );
};

interface BarVisualizerContainerProps {
  data: number[];
  comparing?: number[];
  found?: number[];
  /** Index of the pivot element. */
  pivot?: number | null;
  /** Inclusive [low, high] indices still in play; bars outside are dimmed. */
  range?: [number, number] | null;
  /** Applied to the chart box. */
  className?: string;
  /** Colours every bar green, for a finished sort. */
  sorted?: boolean;
  /** Text shown under the chart. Not a live region. */
  caption?: string;
  /** What the step does with the `comparing` bars. Defaults to comparing. */
  action?: StepAction;
  /** Legend and label wording for the `pivot` bar. */
  pivotLabel?: string;
}

const ACTIONS = {
  compare: { status: 'comparing', verb: 'comparing' },
  move: { status: 'swapping', verb: 'moving' },
  read: { status: 'reading', verb: 'reading' },
} as const;

const LEGEND = [
  { status: 'idle', label: 'Idle', swatch: 'bg-surface-500 rounded-sm' },
  {
    status: 'comparing',
    label: 'Comparing',
    swatch: 'bg-error-500 [clip-path:polygon(50%_0,100%_100%,0_100%)]',
  },
  {
    status: 'swapping',
    label: 'Moving',
    swatch: 'bg-indigo-400 scale-75',
  },
  {
    status: 'reading',
    label: 'Reading',
    swatch: 'border-2 border-primary-500 rounded-full',
  },
  { status: 'pivot', label: 'Pivot', swatch: 'bg-warning-400 rotate-45 scale-75' },
  { status: 'found', label: 'Found', swatch: 'bg-success-400 rounded-full' },
  { status: 'sorted', label: 'Sorted', swatch: 'bg-success-400 rounded-sm' },
] as const;

const getSummary = (
  data: number[],
  comparing: number[],
  found: number[],
  pivot: number | null,
  range: [number, number] | null,
  sorted: boolean,
  verb: string,
  pivotLabel: string,
) => {
  if (data.length === 0) return 'Bar chart with no values';

  const describe = (indices: number[]) =>
    indices
      .filter((i) => i >= 0 && i < data.length)
      .map((i) => `index ${i} (value ${data[i]})`)
      .join(' and ');

  const parts = [
    `Bar chart of ${data.length} values from ${Math.min(...data)} to ${Math.max(...data)}`,
  ];
  if (sorted) parts.push('sorted');
  if (describe(found)) parts.push(`found at ${describe(found)}`);
  if (pivot !== null && describe([pivot]))
    parts.push(`${pivotLabel.toLowerCase()} at ${describe([pivot])}`);
  if (describe(comparing)) parts.push(`${verb} ${describe(comparing)}`);
  if (range && !sorted) parts.push(`active range index ${range[0]} to ${range[1]}`);

  return parts.join(', ');
};

export function BarVisualizerContainer({
  data,
  comparing = [],
  found = [],
  pivot = null,
  range = null,
  className = '',
  sorted = false,
  caption,
  action = 'compare',
  pivotLabel = 'Pivot',
}: BarVisualizerContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(([entry]) => {
      setContainerWidth(entry.contentRect.width);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Layout is pure CSS; this estimate only decides whether labels fit.
  const isDense = data.length > 50;
  // Past this many bars even 1px gaps would swallow most of a narrow chart
  const isPacked = data.length > 100;
  const gap = isPacked ? 0 : isDense ? 1 : 4;
  const barWidth = Math.min(
    40,
    (containerWidth - gap * (data.length - 1)) / Math.max(data.length, 1),
  );
  const maxVal = Math.max(...data, 1);

  const bars = data.map((val, idx) => {
    const status: VisualizerBarStatus = found.includes(idx)
      ? 'found'
      : sorted
        ? 'sorted'
        : pivot === idx
          ? 'pivot'
          : comparing.includes(idx)
            ? ACTIONS[action].status
            : 'idle';
    const isOutOfRange =
      range !== null && (idx < range[0] || idx > range[1]);
    return {
      val,
      status,
      dimmed: isOutOfRange && status !== 'found' && status !== 'sorted',
    };
  });
  const shownStates = new Set(bars.map((bar) => bar.status));

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div
        ref={containerRef}
        role="img"
        aria-label={getSummary(
          data,
          comparing,
          found,
          pivot,
          range,
          sorted,
          ACTIONS[action].verb,
          pivotLabel,
        )}
        className={`
          relative w-full min-w-0 h-52 sm:h-60 lg:h-96
          bg-surface-900/30 rounded-xl border border-surface-800
          flex items-end justify-start px-2 pt-6 pb-8
          ${isPacked ? 'gap-0' : isDense ? 'gap-px' : 'gap-0.5 sm:gap-1'}
          overflow-hidden
          ${className}
        `}
      >
        {/* Value tooltip on hover */}
        <AnimatePresence>
          {hoveredIndex !== null && hoveredIndex < data.length && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute top-2 left-1/2 -translate-x-1/2 z-50 px-3 py-1.5 bg-surface-800 border border-surface-700 rounded-lg shadow-xl whitespace-nowrap"
            >
              <span className="text-sm font-medium text-surface-200">
                Index {hoveredIndex}: <span className="text-primary-400">{data[hoveredIndex]}</span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {bars.map(({ val, status, dimmed }, idx) => {
          return (
            <div
              key={idx}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              className="flex h-full min-w-0 max-w-10 flex-1 items-end"
            >
              <VisualizerBar
                val={val}
                status={status}
                maxVal={maxVal}
                barWidth={barWidth}
                dimmed={dimmed}
                isFirst={idx === 0}
                isLast={idx === data.length - 1}
              />
            </div>
          );
        })}
      </div>

      <div
        aria-hidden="true"
        data-testid="bar-legend"
        className="flex min-h-4 flex-wrap items-center gap-x-4 gap-y-1 px-2"
      >
        {LEGEND.filter((item) => shownStates.has(item.status)).map((item) => (
          <span
            key={item.status}
            className="flex items-center gap-1.5 text-[10px] text-surface-400"
          >
            <span className={`h-2.5 w-2.5 ${item.swatch}`} />
            {item.status === 'pivot' ? pivotLabel : item.label}
          </span>
        ))}
      </div>

      {caption && (
        <p className="px-2 text-center text-xs text-surface-400">{caption}</p>
      )}
    </div>
  );
}
