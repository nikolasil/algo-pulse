import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BenchmarkModal } from '@/components/BenchmarkModal';
import type { RawBenchmarkData } from '@/components/BenchmarkModal';

const show = (data: Partial<RawBenchmarkData>[]) =>
  render(
    <BenchmarkModal
      data={data.map((d, i) => ({
        name: `Algo ${i}`,
        time: 1,
        complexity: 'O(n)',
        work: 0,
        ...d,
      }))}
      onClose={() => {}}
      onReRun={() => {}}
    />,
  );

describe('BenchmarkModal', () => {
  it('ranks by work, not time', () => {
    show([
      { name: 'Quick', work: 150, time: 1 },
      { name: 'Merge', work: 100, time: 9 },
    ]);

    expect(
      screen.getAllByRole('heading', { level: 5 }).map((h) => h.textContent),
    ).toEqual(['Merge', 'Quick']);
    expect(screen.getAllByText('FEWEST')).toHaveLength(1);
    expect(screen.getByText('+50%')).toBeInTheDocument();
    expect(screen.getByText('100 operations')).toBeInTheDocument();
    expect(screen.getByText(/comparisons, moves and reads/)).toBeInTheDocument();
    expect(screen.getByText('9ms')).toBeInTheDocument();
  });

  it('counts comparisons for a search and copes with no work', () => {
    show([
      { work: 0, success: true },
      { work: 3, success: true },
    ]);

    expect(screen.getByText('FEWEST')).toBeInTheDocument();
    expect(screen.getByText('+3')).toBeInTheDocument();
    expect(screen.getByText('3 comparisons')).toBeInTheDocument();
  });

  it('badges every path tied for the lowest cost', () => {
    show([
      { work: 10, pathLength: 5, cost: 9, success: true },
      { work: 20, pathLength: 4, cost: 8, success: true },
      { work: 30, pathLength: 4, cost: 8, success: true },
      { work: 40, pathLength: 0, success: false },
    ]);

    expect(screen.getAllByText('LOWEST COST')).toHaveLength(2);
    expect(screen.getByText('Path: 5 · Cost: 9')).toBeInTheDocument();
    expect(screen.getByText('Path: 0')).toBeInTheDocument();
    expect(screen.getByText('10 cells visited')).toBeInTheDocument();
  });
});
