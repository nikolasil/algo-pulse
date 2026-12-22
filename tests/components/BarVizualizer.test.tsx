import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import {
  BarVisualizerContainer,
  VisualizerBar,
} from '@/components/vizualizer/BarVizualizer';

describe('VisualizerBar', () => {
  const bar = () => screen.getByTestId('visualizer-bar');

  it('sets the height relative to the max value', () => {
    render(<VisualizerBar val={50} status="idle" maxVal={200} />);
    expect(bar()).toHaveStyle({ height: '25%' });
  });

  it('keeps a minimum height for tiny values', () => {
    render(<VisualizerBar val={1} status="idle" />);
    expect(bar()).toHaveStyle({ height: '4%' });
  });

  it.each([
    ['idle', 'bg-surface-500'],
    ['comparing', 'bg-error-500'],
    ['swapping', 'bg-indigo-400'],
    ['reading', 'bg-primary-500'],
    ['pivot', 'bg-warning-400'],
    ['found', 'bg-success-400'],
  ] as const)('applies the %s status style', (status, className) => {
    render(<VisualizerBar val={50} status={status} />);
    expect(bar()).toHaveClass(className);
  });

  it('shows the value only when the bar is wide enough', () => {
    const { rerender } = render(
      <VisualizerBar val={50} status="idle" barWidth={20} />,
    );
    expect(bar()).toHaveTextContent('50');

    rerender(<VisualizerBar val={50} status="idle" barWidth={19} />);
    expect(bar()).not.toHaveTextContent('50');
  });

  it('rounds the outer corners and keeps custom classes', () => {
    render(
      <VisualizerBar val={50} status="idle" isFirst isLast className="custom" />,
    );
    expect(bar()).toHaveClass('rounded-l-lg', 'rounded-r-lg', 'custom');
  });

  it('marks a found bar with more than colour', () => {
    render(<VisualizerBar val={50} status="found" />);
    expect(screen.getByTestId('bar-found-marker')).toBeInTheDocument();
    expect(screen.getByTestId('bar-sparkle')).toBeInTheDocument();
  });
});

describe('BarVisualizerContainer', () => {
  it('summarises the state in its label', () => {
    render(
      <BarVisualizerContainer
        data={[5, 9, 2]}
        comparing={[0]}
        found={[1]}
        pivot={2}
        range={[1, 2]}
      />,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Bar chart of 3 values from 2 to 9, found at index 1 (value 9), pivot at index 2 (value 2), comparing index 0 (value 5), active range index 1 to 2',
    );
  });

  it('dims bars outside the range and marks the pivot', () => {
    render(
      <BarVisualizerContainer data={[5, 9, 2]} pivot={2} range={[1, 2]} />,
    );
    const [first, second, third] = screen.getAllByTestId('visualizer-bar');
    expect(first).toHaveClass('opacity-25');
    expect(second).not.toHaveClass('opacity-25');
    expect(third).toHaveClass('bg-warning-400');
    expect(screen.getByTestId('bar-pivot-marker')).toBeInTheDocument();
  });

  it('colours every bar when sorted, without found markers', () => {
    render(<BarVisualizerContainer data={[2, 5, 9]} comparing={[0]} sorted />);
    screen
      .getAllByTestId('visualizer-bar')
      .forEach((bar) => expect(bar).toHaveClass('bg-success-400'));
    expect(screen.queryByTestId('bar-found-marker')).not.toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName(/sorted/);
    expect(screen.getByTestId('bar-legend')).toHaveTextContent(/^Sorted$/);
  });

  it('lists only the states shown in the legend', () => {
    render(<BarVisualizerContainer data={[5, 9, 2]} comparing={[0]} />);
    expect(screen.getByTestId('bar-legend')).toHaveTextContent(
      /^IdleComparing$/,
    );
  });

  it.each([
    ['move', 'Moving', 'bg-indigo-400'],
    ['read', 'Reading', 'bg-primary-500'],
  ] as const)('words and colours a %s step', (action, word, colour) => {
    render(
      <BarVisualizerContainer data={[5, 9]} comparing={[0]} action={action} />,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      new RegExp(`${word.toLowerCase()} index 0`),
    );
    expect(screen.getByTestId('bar-legend')).toHaveTextContent(word);
    expect(screen.getAllByTestId('visualizer-bar')[0]).toHaveClass(colour);
  });

  it('takes its own pivot wording', () => {
    render(
      <BarVisualizerContainer data={[5, 9]} pivot={1} pivotLabel="Minimum" />,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(/minimum at index 1/);
    expect(screen.getByTestId('bar-legend')).toHaveTextContent('Minimum');
  });

  it('drops the active range once sorted', () => {
    render(<BarVisualizerContainer data={[2, 5]} range={[0, 1]} sorted />);
    expect(screen.getByRole('img')).not.toHaveAccessibleName(/active range/);
  });

  it('shows the caption outside the chart without announcing it', () => {
    render(<BarVisualizerContainer data={[1]} caption="Pass 1" />);
    const caption = screen.getByText('Pass 1');
    expect(screen.getByRole('img')).not.toContainElement(caption);
    expect(caption).not.toHaveAttribute('aria-live');
  });
});
