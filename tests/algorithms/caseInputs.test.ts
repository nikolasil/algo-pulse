import { describe, expect, it } from 'vitest';
import {
  getSearchCases,
  getSortingCases,
} from '@/hooks/algorithms/caseInputs';
import {
  searchAlgorithms,
} from '@/hooks/algorithms/searchingAlgorithms';
import { sortingAlgorithms } from '@/hooks/algorithms/sortingAlgorithms';
import { countWork } from '@/hooks/benchmark';
import { makeInput } from '@/hooks/measure';
import { createAlgoData as getSearch } from '@/hooks/useSearchingLogic';
import { createAlgoData as getSort } from '@/hooks/useSortingLogic';

const SIZES = [10, 30, 31, 50, 100];

describe('sorting cases', () => {
  it.each(sortingAlgorithms)('%s: best < random < worst', async (name) => {
    const { gen } = getSort(name);
    const work = (array: number[]) => countWork(() => gen({ array: [...array] }));
    for (const size of SIZES) {
      const { best, worst, note } = getSortingCases(name, size);
      expect(Boolean(best || worst)).not.toBe(Boolean(note));
      for (const trial of [0, 1, 2]) {
        const random = await work(makeInput(size, 'random', trial));
        if (best) expect(await work(best.array)).toBeLessThan(random);
        if (worst) expect(await work(worst.array)).toBeGreaterThan(random);
      }
      for (const input of [best, worst]) {
        if (!input) continue;
        expect([...input.array].sort((a, b) => a - b)).toEqual(
          makeInput(size, 'sorted'),
        );
      }
    }
  });
});

describe('search cases', () => {
  it.each(searchAlgorithms)(
    '%s: no other target in the list takes less or more work',
    async (name) => {
      const { gen } = getSearch(name);
      for (const size of SIZES) {
        const { best, worst } = getSearchCases(name, size);
        const { array } = best!;
        const work = (target: number) =>
          countWork(() => gen({ array: [...array], target }));
        const all = await Promise.all(array.map(work));
        expect(await work(best!.target!)).toBe(Math.min(...all));
        if (worst) expect(await work(worst.target!)).toBe(Math.max(...all));
      }
    },
  );

  it.each([1, 2, 3])('works for a list of %i', (size) => {
    for (const name of searchAlgorithms) {
      const { best, worst } = getSearchCases(name, size);
      for (const input of [best, worst]) {
        if (input) expect(input.array).toContain(input.target);
      }
    }
  });
});
