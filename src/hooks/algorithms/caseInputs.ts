import type { SearchAlgorithmType } from './searchingAlgorithms';
import type { SortingAlgorithmType } from './sortingAlgorithms';

/** An input that makes an algorithm do little or much work. */
export interface CaseInput {
  array: number[];
  /** Searches only. */
  target?: number;
  why: string;
}

export interface CaseInputs {
  best?: CaseInput;
  worst?: CaseInput;
  /** Shown instead when the input order hardly matters. */
  note?: string;
}

const ascending = (size: number) => Array.from({ length: size }, (_, i) => i + 1);

/** Ordered so that quick sort's pivot, the last value, always splits evenly. */
const balancedForQuick = (sorted: number[]): number[] => {
  if (sorted.length <= 2) return sorted;
  const middle = Math.floor(sorted.length / 2);
  const left = balancedForQuick(sorted.slice(0, middle));
  const right = balancedForQuick(sorted.slice(middle + 1));
  // Placing the pivot moves the first value of the right part to its end
  return [...left, right[right.length - 1], ...right.slice(0, -1), sorted[middle]];
};

const ONE_PASS = 'already sorted, so one pass is enough';
const ALL_WRONG = 'reversed, so every pair is in the wrong order';

export const getSortingCases = (
  algorithm: SortingAlgorithmType,
  size: number,
): CaseInputs => {
  const sorted = ascending(size);
  const reversed = ascending(size).reverse();
  switch (algorithm) {
    case 'Bubble':
    case 'Cocktail':
    case 'Gnome':
    case 'Insertion':
      return {
        best: { array: sorted, why: ONE_PASS },
        worst: { array: reversed, why: ALL_WRONG },
      };
    case 'Quick':
      return {
        best: {
          array: balancedForQuick(sorted),
          why: 'every pivot splits its part into two halves',
        },
        worst: {
          array: sorted,
          why: 'already sorted, so every pivot is the biggest value and splits off nothing',
        },
      };
    case 'Selection':
      return {
        note: 'It always searches all the remaining values, so the input order hardly matters.',
      };
    case 'Merge':
    case 'Heap':
      return {
        note: 'It does a similar amount of work for every input order.',
      };
    case 'Counting':
      return { note: 'It never compares values, so their order does not matter.' };
    case 'Shell':
    case 'Comb':
      return {
        best: { array: sorted, why: 'already sorted, so nothing has to move' },
      };
  }
};

/** The last index is often in a short block, which is quick to search. */
const getSlowestExponentialIndex = (size: number) => {
  const countChecks = (index: number) => {
    if (index === 0) return 1;
    let checks = 1;
    let i = 1;
    while (i < size) {
      checks++;
      if (i > index) break;
      i *= 2;
    }
    let low = Math.floor(i / 2);
    let high = Math.min(i, size - 1);
    while (low <= high) {
      checks++;
      const mid = Math.floor((low + high) / 2);
      if (mid === index) break;
      if (mid < index) low = mid + 1;
      else high = mid - 1;
    }
    return checks;
  };
  let slowest = 0;
  for (let index = 1; index < size; index++) {
    if (countChecks(index) > countChecks(slowest)) slowest = index;
  }
  return slowest;
};

export const getSearchCases = (
  algorithm: SearchAlgorithmType,
  size: number,
): CaseInputs => {
  const array = ascending(size);
  const first = { array, target: array[0] };
  const last = { array, target: array[size - 1] };
  switch (algorithm) {
    case 'Linear':
      return {
        best: { ...first, why: 'the target is the first value' },
        worst: { ...last, why: 'the target is the last value' },
      };
    case 'Binary':
      return {
        best: {
          array,
          target: array[Math.floor((size - 1) / 2)],
          why: 'the target is exactly in the middle',
        },
        worst: {
          ...last,
          why: 'the target is at the end, so the list is halved until one value is left',
        },
      };
    case 'Jump': {
      const jump = Math.floor(Math.sqrt(size));
      return {
        best: { ...first, why: 'the target is at the start of the first block' },
        worst: {
          array,
          target: array[Math.floor(size / jump) * jump - 1],
          why: 'the target is at the end of the last full block',
        },
      };
    }
    case 'Interpolation':
      return {
        best: {
          array,
          target: array[Math.floor(size / 3)],
          why: 'the values are evenly spaced, so the first guess is right',
        },
      };
    case 'Exponential':
      return {
        best: { ...first, why: 'the target is the first value' },
        worst: {
          array,
          target: array[getSlowestExponentialIndex(size)],
          why: 'finding this target takes the most doubling and halving',
        },
      };
  }
};
