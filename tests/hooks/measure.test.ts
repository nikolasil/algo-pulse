import { describe, expect, it } from 'vitest';
import { bubbleSort } from '@/hooks/algorithms/sortingAlgorithms';
import {
  getDoublingFactor,
  makeInput,
  measureGrowth,
} from '@/hooks/measure';

const never = () => false;

describe('measure', () => {
  it('makes each value once, in the asked order', () => {
    expect(makeInput(4, 'sorted')).toEqual([1, 2, 3, 4]);
    expect(makeInput(4, 'reversed')).toEqual([4, 3, 2, 1]);
    const random = makeInput(50, 'random');
    expect(random).not.toEqual(makeInput(50, 'sorted'));
    expect(random.toSorted((a, b) => a - b)).toEqual(makeInput(50, 'sorted'));
  });

  it('repeats random inputs, with different ones per trial', () => {
    expect(makeInput(50, 'random', 1)).toEqual(makeInput(50, 'random', 1));
    expect(makeInput(50, 'random', 1)).not.toEqual(makeInput(50, 'random', 2));
  });

  it('counts one pass of comparisons for Bubble on sorted input', async () => {
    expect(await measureGrowth(bubbleSort, 'sorted', never, [10, 20])).toEqual([
      { n: 10, work: 9 },
      { n: 20, work: 19 },
    ]);
  });

  it('stops when cancelled', async () => {
    expect(await measureGrowth(bubbleSort, 'random', () => true)).toBeNull();
  });

  it('gives the growth of the work when the input doubles', () => {
    const points = [
      { n: 100, work: 50 },
      { n: 200, work: 200 },
    ];
    expect(getDoublingFactor(points)).toBe(4);
    expect(getDoublingFactor(points.slice(1))).toBeNull();
  });
});
