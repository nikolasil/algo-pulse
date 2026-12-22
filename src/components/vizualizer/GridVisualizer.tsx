'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { PathfindingNode } from '@/hooks/algorithms/pathfindingAlgorithms';
import { ZoomIn, ZoomOut, Maximize2, Grid3X3 } from 'lucide-react';

export type PaintBrush = 'Wall' | 'Mud';
export type CellPaint = 'wall' | 'mud' | 'empty';

interface Position {
  row: number;
  col: number;
}

interface GridVisualizerProps {
  grid: PathfindingNode[][];
  dimensions: { rows: number; cols: number };
  startPos: Position;
  endPos: Position;
  brush: PaintBrush;
  /**
   * Set (never toggle) a cell to `paint`. Called at most once per cell entry
   * and never for the start or end cell. Several calls can arrive before a
   * re-render, so update the grid with a functional state update.
   */
  onPaintCell: (row: number, col: number, paint: CellPaint) => void;
  /** Blocks editing; touch panning of a zoomed grid is then allowed. */
  disabled?: boolean;
}

interface GridCellProps {
  row: number;
  col: number;
  size: number;
  isStart: boolean;
  isEnd: boolean;
  isWall: boolean;
  isMud: boolean;
  isVisited: boolean;
  isPath: boolean;
  isTabStop: boolean;
}

const BASE_NODE_SIZE = 24;
const MIN_NODE_SIZE = 4;
const DESKTOP_WIDTH = 1024;
// Share of a short landscape screen that the fitted grid may take
const LANDSCAPE_HEIGHT_SHARE = 0.7;
const MIN_SCALE = 0.3;
const MAX_SCALE = 1.5;

// Exactly one background per cell. Mud uses an inset ring on top of visited and
// path cells. Fills keep at least 3:1 contrast against an empty cell.
const getCellStyles = ({
  isStart,
  isEnd,
  isWall,
  isMud,
  isVisited,
  isPath,
}: GridCellProps) => {
  if (isStart) return 'bg-success-400 shadow-lg z-20 rounded-md scale-95';
  if (isEnd) return 'bg-error-500 shadow-lg z-20 rounded-md scale-95';
  if (isWall) return 'bg-surface-500 border border-surface-400 rounded-sm';

  const mudRing = (color: string) =>
    isMud ? `ring-2 ring-inset ${color}` : '';
  if (isPath)
    return `bg-warning-400 z-10 rounded-sm scale-95 ${mudRing('ring-amber-800')}`;
  if (isVisited)
    return `bg-primary-600 border border-primary-500 ${mudRing('ring-amber-400')}`;
  if (isMud) return 'bg-amber-700 border border-amber-600 rounded-sm';

  return 'bg-surface-800/60 border border-surface-700';
};

const getCellLabel = ({
  row,
  col,
  isStart,
  isEnd,
  isWall,
  isMud,
  isVisited,
  isPath,
}: GridCellProps) => {
  const states = [
    isStart && 'start',
    isEnd && 'end',
    isWall && 'wall',
    isMud && 'mud',
    isPath ? 'path' : isVisited && 'visited',
  ].filter(Boolean);

  return `Row ${row + 1}, column ${col + 1}, ${states.join(', ') || 'empty'}`;
};

const GridCell = memo(function GridCell(props: GridCellProps) {
  const { row, col, size, isStart, isEnd, isTabStop } = props;

  return (
    <div
      role="gridcell"
      aria-label={getCellLabel(props)}
      data-node={`${row}-${col}`}
      tabIndex={isTabStop ? 0 : -1}
      className={`
        relative shrink-0 transition-colors duration-150 cursor-crosshair select-none
        focus-visible:z-30
        ${getCellStyles(props)}
      `}
      style={{ width: size, height: size }}
    >
      {(isStart || isEnd) && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-md blur-md -z-10 animate-pulse-soft ${
            isStart ? 'bg-success-400' : 'bg-error-500'
          }`}
        />
      )}
    </div>
  );
});

const getCellElement = (target: Element | null) =>
  target?.closest<HTMLElement>('[data-node]') ?? null;

const parseCell = (element: HTMLElement): Position => {
  const [row, col] = (element.dataset.node ?? '0-0').split('-').map(Number);
  return { row, col };
};

/** Cells on the straight line from `from` (excluded) to `to` (included). */
const getLine = (from: Position, to: Position): Position[] => {
  const dRow = Math.abs(to.row - from.row);
  const dCol = Math.abs(to.col - from.col);
  const stepRow = Math.sign(to.row - from.row);
  const stepCol = Math.sign(to.col - from.col);
  const cells: Position[] = [];
  let { row, col } = from;
  let error = dCol - dRow;

  while (row !== to.row || col !== to.col) {
    const doubled = error * 2;
    if (doubled > -dRow) {
      error -= dRow;
      col += stepCol;
    }
    if (doubled < dCol) {
      error += dCol;
      row += stepRow;
    }
    cells.push({ row, col });
  }
  return cells;
};

export const GridVisualizer = ({
  grid,
  dimensions,
  startPos,
  endPos,
  brush,
  onPaintCell,
  disabled = false,
}: GridVisualizerProps) => {
  const [manualScale, setManualScale] = useState<number | null>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [maxHeight, setMaxHeight] = useState(0);
  const [activeCell, setActiveCell] = useState<Position>({ row: 0, col: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const strokeRef = useRef<{
    pointerId: number;
    paint: CellPaint;
    last: Position;
  } | null>(null);
  // A touch on a pannable grid paints only if it ends as a tap
  const tapRef = useRef<{ pointerId: number; element: HTMLElement } | null>(
    null,
  );

  useEffect(() => {
    const measure = () => {
      const { innerWidth: width, innerHeight: height } = window;
      setMaxHeight(
        width < DESKTOP_WIDTH && width > height
          ? height * LANDSCAPE_HEIGHT_SHARE
          : 0,
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(([entry]) => {
      setAvailableWidth(entry.contentRect.width);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const isFitMode = manualScale === null;
  // 1px gap between cells.
  const fitSize =
    availableWidth > 0
      ? Math.floor((availableWidth - (dimensions.cols - 1)) / dimensions.cols)
      : BASE_NODE_SIZE;
  const fitHeightSize =
    maxHeight > 0
      ? Math.floor((maxHeight - (dimensions.rows - 1)) / dimensions.rows)
      : BASE_NODE_SIZE;
  const cellSize = isFitMode
    ? Math.max(
        MIN_NODE_SIZE,
        Math.min(BASE_NODE_SIZE, fitSize, fitHeightSize),
      )
    : Math.round(BASE_NODE_SIZE * manualScale);
  const scale = manualScale ?? cellSize / BASE_NODE_SIZE;
  const overflows =
    availableWidth > 0 &&
    dimensions.cols * (cellSize + 1) - 1 > availableWidth;

  const handleZoom = (delta: number) => {
    setManualScale(Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale + delta)));
  };

  const activeRow = Math.min(activeCell.row, dimensions.rows - 1);
  const activeCol = Math.min(activeCell.col, dimensions.cols - 1);

  const isEndpoint = ({ row, col }: Position) =>
    (row === startPos.row && col === startPos.col) ||
    (row === endPos.row && col === endPos.col);

  // Painting a cell that already holds the brush erases it.
  const getPaint = ({ row, col }: Position): CellPaint => {
    const node = grid[row]?.[col];
    if (brush === 'Wall') return node?.isWall ? 'empty' : 'wall';
    return node?.isMud ? 'empty' : 'mud';
  };

  const startStroke = (element: HTMLElement, pointerId: number) => {
    const cell = parseCell(element);
    // A stroke that starts on the start/end marker paints with the brush.
    const paint: CellPaint = isEndpoint(cell)
      ? brush === 'Wall'
        ? 'wall'
        : 'mud'
      : getPaint(cell);
    // Focus stays off the grid, so that Space starts the run instead of erasing
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveCell(cell);
    if (!isEndpoint(cell)) onPaintCell(cell.row, cell.col, paint);
    return { pointerId, paint, last: cell };
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) {
      // A focused cell would take the Space that should start the next run
      if (e.pointerType === 'mouse') e.preventDefault();
      return;
    }
    if (e.button !== 0 || !e.isPrimary) return;
    const element = getCellElement(e.target as Element);
    if (!element) return;

    if (overflows && e.pointerType === 'touch') {
      tapRef.current = { pointerId: e.pointerId, element };
      return;
    }

    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    strokeRef.current = startStroke(element, e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const stroke = strokeRef.current;
    if (disabled || !stroke || stroke.pointerId !== e.pointerId) return;

    // Touch and captured pointers keep their first target, so hit-test.
    const element = getCellElement(
      document.elementFromPoint(e.clientX, e.clientY),
    );
    if (!element || !e.currentTarget.contains(element)) return;

    // Fast drags skip cells between events, so fill the line
    const cell = parseCell(element);
    for (const next of getLine(stroke.last, cell)) {
      if (!isEndpoint(next)) onPaintCell(next.row, next.col, stroke.paint);
    }
    stroke.last = cell;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const tap = tapRef.current;
    if (!disabled && tap?.pointerId === e.pointerId) {
      startStroke(tap.element, e.pointerId);
    }
    endStroke();
  };

  const endStroke = () => {
    strokeRef.current = null;
    tapRef.current = null;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const element = getCellElement(e.target as Element);
    if (!element) return;
    const { row, col } = parseCell(element);

    // While locked, Space is left to the run shortcuts
    if (e.key === ' ' && disabled && !e.repeat) return;

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!disabled && !e.repeat && !isEndpoint({ row, col })) {
        onPaintCell(row, col, getPaint({ row, col }));
      }
      return;
    }

    const lastRow = dimensions.rows - 1;
    const lastCol = dimensions.cols - 1;
    const moves: Record<string, Position> = {
      ArrowUp: { row: Math.max(0, row - 1), col },
      ArrowDown: { row: Math.min(lastRow, row + 1), col },
      ArrowLeft: { row, col: Math.max(0, col - 1) },
      ArrowRight: { row, col: Math.min(lastCol, col + 1) },
      Home: { row: e.ctrlKey ? 0 : row, col: 0 },
      End: { row: e.ctrlKey ? lastRow : row, col: lastCol },
    };
    const next = moves[e.key];
    if (!next) return;

    e.preventDefault();
    setActiveCell(next);
    e.currentTarget
      .querySelector<HTMLElement>(`[data-node="${next.row}-${next.col}"]`)
      ?.focus();
  };

  const handleFocus = useCallback((e: { target: EventTarget }) => {
    const element = getCellElement(e.target as Element);
    if (element) setActiveCell(parseCell(element));
  }, []);

  return (
    <div className="w-full min-w-0 flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-4 px-2">
        <div className="flex items-center gap-2">
          <Grid3X3 size={14} className="text-surface-400" />
          <span className="text-xs text-surface-400">
            {dimensions.rows} × {dimensions.cols}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-surface-800/80 px-1 rounded-full border border-surface-700">
          <button
            type="button"
            onClick={() => handleZoom(-0.1)}
            disabled={scale <= MIN_SCALE}
            className="touch-target flex items-center justify-center rounded-full hover:bg-surface-700 disabled:opacity-30 transition-colors"
            title="Zoom Out"
            aria-label="Zoom out"
          >
            <ZoomOut size={14} className="text-surface-300" />
          </button>

          <button
            type="button"
            onClick={() => setManualScale(null)}
            className={`touch-target flex items-center justify-center rounded-full transition-colors ${isFitMode ? 'bg-primary-500/20 text-primary-400' : 'hover:bg-surface-700 text-surface-300'}`}
            title="Fit to Screen"
            aria-label="Fit to screen"
            aria-pressed={isFitMode}
          >
            <Maximize2 size={14} />
          </button>

          <span className="text-xs font-mono text-surface-400 w-12 text-center">
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            onClick={() => handleZoom(0.1)}
            disabled={scale >= MAX_SCALE}
            className="touch-target flex items-center justify-center rounded-full hover:bg-surface-700 disabled:opacity-30 transition-colors"
            title="Zoom In"
            aria-label="Zoom in"
          >
            <ZoomIn size={14} className="text-surface-300" />
          </button>
        </div>
      </div>

      {/* Grid Container */}
      <div
        ref={containerRef}
        className="w-full overflow-auto p-3 bg-surface-950 rounded-xl border border-surface-800 shadow-inner"
      >
        <div
          role="grid"
          aria-label={`Pathfinding grid, ${dimensions.rows} rows by ${dimensions.cols} columns. Arrow keys move, Space or Enter paints ${brush.toLowerCase()}.`}
          aria-readonly={disabled}
          className="mx-auto flex w-fit flex-col gap-px bg-surface-800/50"
          style={{
            touchAction: disabled
              ? 'auto'
              : overflows
                ? 'pan-x pan-y'
                : 'none',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={endStroke}
          onLostPointerCapture={endStroke}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
        >
          {grid.map((row, rIdx) => (
            <div key={rIdx} role="row" className="flex gap-px">
              {row.map((node, cIdx) => (
                <GridCell
                  key={cIdx}
                  row={rIdx}
                  col={cIdx}
                  size={cellSize}
                  isStart={rIdx === startPos.row && cIdx === startPos.col}
                  isEnd={rIdx === endPos.row && cIdx === endPos.col}
                  isWall={node.isWall}
                  isMud={node.isMud}
                  isVisited={node.isVisited}
                  isPath={node.isPath}
                  isTabStop={rIdx === activeRow && cIdx === activeCol}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 px-2">
        {[
          { color: 'bg-success-400', label: 'Start' },
          { color: 'bg-error-500', label: 'End' },
          { color: 'bg-warning-400', label: 'Path' },
          { color: 'bg-primary-600', label: 'Visited' },
          { color: 'bg-surface-500', label: 'Wall' },
          { color: 'bg-amber-700', label: 'Mud (cost 5)' },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <div
              className={`w-3 h-3 rounded-sm ${item.color} border border-surface-600`}
            />
            <span className="text-[10px] text-surface-400">{item.label}</span>
          </div>
        ))}
        <span className="text-[10px] text-surface-400">Other cells cost 1</span>
      </div>
    </div>
  );
};
