import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GridVisualizer } from '@/components/vizualizer/GridVisualizer';
import type { PathfindingNode } from '@/hooks/algorithms/pathfindingAlgorithms';

const node = (row: number, col: number, isWall = false): PathfindingNode => ({
  row,
  col,
  isWall,
  isMud: false,
  isVisited: false,
  isPath: false,
  distance: Infinity,
  heuristic: 0,
  totalCost: Infinity,
  previousNode: null,
});

const cell = (row: number, col: number) =>
  screen.getByRole('gridcell', {
    name: new RegExp(`^Row ${row + 1}, column ${col + 1},`),
  });

const renderGrid = (walls: string[] = [], disabled = false) => {
  const onPaintCell = vi.fn();
  render(
    <GridVisualizer
      grid={[0, 1].map((row) =>
        [0, 1, 2, 3, 4].map((col) =>
          node(row, col, walls.includes(`${row}-${col}`)),
        ),
      )}
      dimensions={{ rows: 2, cols: 5 }}
      startPos={{ row: 1, col: 0 }}
      endPos={{ row: 1, col: 4 }}
      brush="Wall"
      onPaintCell={onPaintCell}
      disabled={disabled}
    />,
  );
  return onPaintCell;
};

const pointer = { pointerId: 1, button: 0, isPrimary: true };

/** Drags from one cell to another in a single move event. */
const drag = (from: Element, to: Element) => {
  document.elementFromPoint = () => to;
  fireEvent.pointerDown(from, { ...pointer, pointerType: 'mouse' });
  fireEvent.pointerMove(from, { ...pointer, pointerType: 'mouse' });
  fireEvent.pointerMove(from, { ...pointer, pointerType: 'mouse' });
  fireEvent.pointerUp(from, pointer);
};

describe('GridVisualizer', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'elementFromPoint');
  });

  it('paints every cell in between once on a fast drag', () => {
    const onPaintCell = renderGrid();

    drag(cell(0, 0), cell(0, 4));

    expect(onPaintCell.mock.calls).toEqual(
      [0, 1, 2, 3, 4].map((col) => [0, col, 'wall']),
    );
  });

  it('erases when the stroke starts on a wall', () => {
    const onPaintCell = renderGrid(['0-0']);

    drag(cell(0, 0), cell(0, 2));

    expect(onPaintCell.mock.calls).toEqual(
      [0, 1, 2].map((col) => [0, col, 'empty']),
    );
  });

  it('keeps a mouse click from focusing a cell while locked', () => {
    const onPaintCell = renderGrid([], true);
    const down = (pointerType: string) =>
      fireEvent.pointerDown(cell(0, 0), { ...pointer, pointerType });

    // false: the default action (focus) was prevented
    expect(down('mouse')).toBe(false);
    expect(down('touch')).toBe(true);
    expect(onPaintCell).not.toHaveBeenCalled();
  });

  it('explains the movement costs', () => {
    renderGrid();
    expect(screen.getByText('Mud (cost 5)')).toBeInTheDocument();
    expect(screen.getByText('Other cells cost 1')).toBeInTheDocument();
  });
});
