import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListVisualizer } from '@/components/vizualizer/ListVisualizer';
import { buildList } from '@/structures/listAlgorithms';

const links = () => screen.getAllByTestId('list-link');
const image = () => screen.getByRole('img');

/** Screen positions of the nodes, in id order. */
const positions = () =>
  screen
    .getAllByTestId('list-node')
    .map((node) =>
      node.style.transform.match(/[\d.]+/g)!.map((n) => Number(n)),
    );

afterEach(() => vi.unstubAllGlobals());

describe('ListVisualizer', () => {
  it('describes the list from the head', () => {
    const scene = buildList([5, 2, 8]);
    scene.pointers = { prev: null, curr: 1 };
    render(<ListVisualizer scene={scene} />);
    expect(image()).toHaveAccessibleName(
      'Singly linked list, 3 nodes. From head: 5, 2, 8, then null. Pointers: prev at null, curr at 2 (node 2).',
    );
    expect(screen.getByText('prev → ∅')).toBeInTheDocument();
    expect(links()).toHaveLength(2);
  });

  it('draws next and prev links for a doubly linked list', () => {
    render(<ListVisualizer scene={buildList([1, 2, 3], { doubly: true })} />);
    expect(links().filter((l) => l.dataset.link === 'prev')).toHaveLength(2);
    expect(screen.getByText('prev')).toBeInTheDocument();
    expect(screen.getByText('tail')).toBeInTheDocument();
  });

  it('marks the link back as the cycle, including a self loop', () => {
    const { rerender } = render(
      <ListVisualizer scene={buildList([1, 2, 3], { cycleTo: 0 })} />,
    );
    expect(links().filter((l) => l.dataset.cycle === 'true')).toHaveLength(1);
    expect(image()).toHaveAccessibleName(/then back to 1 \(node 1\)/);
    expect(screen.getByText('Cycle link')).toBeInTheDocument();

    rerender(<ListVisualizer scene={buildList([4], { cycleTo: 0 })} />);
    expect(links()[0].dataset.cycle).toBe('true');
  });

  it('does not take reversed links for a cycle and highlights writes', () => {
    const scene = buildList([1, 2, 3]);
    scene.nodes[0].next = null;
    scene.nodes[1].next = 0;
    scene.changed = [{ from: 1, link: 'next' }];
    render(<ListVisualizer scene={scene} />);
    expect(links().every((l) => l.dataset.cycle === 'false')).toBe(true);
    expect(links().filter((l) => l.dataset.changed === 'true')).toHaveLength(1);
    expect(image()).toHaveAccessibleName(
      /From head: 1, then null\. Not reached from head: 2 linking to 1/,
    );
  });

  it('stacks several pointer names on one node', () => {
    const scene = buildList([1, 2], { doubly: true });
    scene.pointers = { curr: 0, after: 0 };
    render(<ListVisualizer scene={scene} />);
    const rows = screen
      .getAllByTestId('list-pointer')
      .filter((t) => ['head', 'curr', 'after'].includes(t.textContent!))
      .map((t) => t.getAttribute('y'));
    expect(new Set(rows).size).toBe(3);
  });

  it('shows an empty list', () => {
    render(<ListVisualizer scene={buildList([], { doubly: true })} />);
    expect(screen.getByText('The list is empty.')).toBeInTheDocument();
    expect(screen.getByText('head → ∅')).toBeInTheDocument();
    expect(screen.getByText('tail → ∅')).toBeInTheDocument();
  });

  it('wraps into snaking rows on a narrow screen', () => {
    let resize: (width: number) => void = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(
          callback: (entries: { contentRect: { width: number } }[]) => void,
        ) {
          resize = (width) => callback([{ contentRect: { width } }]);
        }
        observe() {}
        disconnect() {}
      },
    );
    render(<ListVisualizer scene={buildList([1, 2, 3, 4, 5, 6, 7])} />);
    act(() => resize(270));

    const width = Number(image().getAttribute('width'));
    expect(width).toBeLessThanOrEqual(270);
    const at = positions();
    // Three to a row; the second row reads from right to left
    expect(new Set(at.map(([, y]) => y)).size).toBe(3);
    expect(at[3][0]).toBe(at[2][0]);
    expect(at[4][0]).toBeLessThan(at[3][0]);
    expect(at.every(([x]) => x > 0 && x < width)).toBe(true);
  });
});
