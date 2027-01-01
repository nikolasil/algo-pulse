import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ComplexityChart } from '@/components/ComplexityChart';
import { getGrowthCurves, GROWTHS } from '@/hooks/algorithms/growth';
import { PathfindingComplexities } from '@/hooks/algorithms/pathfindingAlgorithms';
import { searchComplexities } from '@/hooks/algorithms/searchingAlgorithms';
import { sortingComplexities } from '@/hooks/algorithms/sortingAlgorithms';
import { graphAlgorithms } from '@/structures/graphAlgorithms';
import { listAlgorithms } from '@/structures/listAlgorithms';
import { treeAlgorithms } from '@/structures/treeAlgorithms';

const structures = { ...graphAlgorithms, ...listAlgorithms };

const all = [
  ...Object.entries(sortingComplexities),
  ...Object.entries(searchComplexities),
  ...Object.entries(PathfindingComplexities),
  ...[...Object.entries(structures), ...Object.entries(treeAlgorithms)].map(
    ([name, { complexity }]) => [name, complexity] as const,
  ),
];

const drawn = () =>
  Array.from(document.querySelectorAll('[data-curve]'), (path) =>
    path.getAttribute('data-curve'),
  );

describe('growth', () => {
  it.each(all)('knows every time complexity of %s', (_name, complexity) => {
    expect(getGrowthCurves(complexity)).not.toBeNull();
  });

  it('never gives a negative or undefined step count', () => {
    for (const { steps } of Object.values(GROWTHS)) {
      for (const n of [1, 2, 50]) expect(steps(n)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('ComplexityChart', () => {
  it('draws one curve per distinct growth', () => {
    const { rerender } = render(
      <ComplexityChart complexity={sortingComplexities.Quick} />,
    );
    expect(drawn()).toEqual(['nLogN', 'quadratic']);
    expect(screen.getByText('Best and Average: n log n')).toBeInTheDocument();
    expect(screen.getByText('Worst: n²')).toBeInTheDocument();

    rerender(<ComplexityChart complexity={sortingComplexities.Merge} />);
    expect(drawn()).toEqual(['nLogN']);
    expect(screen.getByText('Every case: n log n')).toBeInTheDocument();
  });

  it('updates the step counts with the input size', () => {
    render(<ComplexityChart complexity={sortingComplexities.Bubble} />);
    const slider = screen.getByRole('slider', { name: /^Input size/ });

    fireEvent.change(slider, { target: { value: '10' } });
    expect(screen.getByText('≈ 10 steps')).toBeInTheDocument();
    expect(screen.getByText('≈ 100 steps')).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '50' } });
    expect(screen.getByText('≈ 2,500 steps')).toBeInTheDocument();
  });

  it('says what n stands for when the cost has other variables', () => {
    render(<ComplexityChart complexity={PathfindingComplexities.BFS} />);
    expect(screen.getByText(/number of nodes/)).toBeInTheDocument();
  });

  it('draws nothing for a notation it does not know', () => {
    const { container } = render(
      <ComplexityChart
        complexity={{ best: 'O(n!)', average: 'O(n!)', worst: 'O(n!)', space: 'O(1)' }}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
