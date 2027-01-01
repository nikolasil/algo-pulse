import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TreeVisualizer } from '@/components/vizualizer/TreeVisualizer';

const tree = () => screen.getByRole('img', { name: /binary search tree/i });
const left = () => Number(tree().getAttribute('viewBox')!.split(' ')[0]);

describe('TreeVisualizer keyboard', () => {
  beforeEach(() => {
    // jsdom has no layout
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 360, 260),
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('moves a zoomed tree with the arrow keys', () => {
    render(<TreeVisualizer values={[4, 2, 1, 3, 6, 5, 7]} />);
    expect(tree()).not.toHaveAttribute('tabindex');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(tree()).toHaveAttribute('tabindex', '0');
    const before = left();
    // False: the page must not scroll
    expect(fireEvent.keyDown(tree(), { key: 'ArrowRight' })).toBe(false);
    expect(left()).toBeGreaterThan(before);
    fireEvent.keyDown(tree(), { key: 'ArrowLeft' });
    expect(left()).toBeCloseTo(before);
  });

  it('leaves the arrow keys alone when not zoomed', () => {
    render(<TreeVisualizer values={[2, 1, 3]} />);
    expect(fireEvent.keyDown(tree(), { key: 'ArrowRight' })).toBe(true);
  });
});
