import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ComplexityPage from '@/app/complexity/page';
import { getAxisMax } from '@/components/MeasuredChart';

const LONG = { timeout: 15000 };
const button = (name: string) => screen.getByRole('button', { name });
const ready = () => screen.findByText('Measurements ready', {}, LONG);
const row = (name: string) =>
  within(screen.getByRole('row', { name: new RegExp(`^${name} `) }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('Complexity lab', () => {
  it('shows that sorted input is easy for Bubble and hard for Quick', async () => {
    render(<ComplexityPage />);
    fireEvent.click(button('Already sorted'));
    await ready();

    const [bubble, quick] = row('100 → 200').map((text) =>
      Number(text?.slice(1)),
    );
    expect(bubble).toBeCloseTo(2, 0);
    expect(quick).toBeGreaterThan(3.5);
    expect(row('200')[0]).toBe('199');
  }, 20000);

  it('limits the selection and keeps the colours of the others', async () => {
    render(<ComplexityPage />);
    await ready();
    const color = () =>
      document
        .querySelector('[data-series="Merge"] polyline')
        ?.getAttribute('stroke');
    const before = color();

    expect(button('Heap')).toBeDisabled();
    fireEvent.click(button('Bubble'));
    expect(button('Heap')).toBeEnabled();
    expect(color()).toBe(before);

    fireEvent.click(button('Heap'));
    await ready();
    expect(screen.getByRole('columnheader', { name: 'Heap' })).toBeVisible();
  }, 20000);

  it('says what to do when nothing is selected', () => {
    render(<ComplexityPage />);
    for (const name of ['Bubble', 'Quick', 'Merge']) {
      fireEvent.click(button(name));
    }
    expect(screen.getByText('Choose an algorithm to measure.')).toBeVisible();
  });

  it('rounds the axis up to a clean number', () => {
    expect([0, 199, 1761, 30100].map(getAxisMax)).toEqual([
      10, 200, 2000, 40000,
    ]);
  });
});
