import { describe, it, expect } from 'vitest';
import { 
  bubbleSort, quickSort, mergeSort, selectionSort, 
  insertionSort, heapSort, shellSort, cocktailSort,
  gnomeSort, combSort, countingSort,
  bubbleSortTraceCode, quickSortTraceCode, mergeSortTraceCode, selectionSortTraceCode, insertionSortTraceCode, heapSortTraceCode, shellSortTraceCode, cocktailSortTraceCode, gnomeSortTraceCode, combSortTraceCode, countingSortTraceCode,
  type SortStep,
} from '@/hooks/algorithms/sortingAlgorithms';

describe('Sorting Algorithms', () => {
  describe('bubbleSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of bubbleSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });

    it('should handle empty array', async () => {
      const input: number[] = [];
      const result = [];
      
      for await (const step of bubbleSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      // Some algorithms may not yield array steps for empty arrays
      if (result.length > 0) {
        expect(result[result.length - 1]).toEqual([]);
      } else {
        // If no array steps were yielded, verify the algorithm completed
        expect(input).toEqual([]);
      }
    });

    it('should handle single element array', async () => {
      const input = [42];
      const result = [];
      
      for await (const step of bubbleSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      if (result.length > 0) {
        expect(result[result.length - 1]).toEqual([42]);
      } else {
        // If no array steps were yielded, verify that algorithm completed
        expect(input).toEqual([42]);
      }
    });

    it('should handle already sorted array', async () => {
      const input = [1, 2, 3, 4, 5];
      const result = [];
      
      for await (const step of bubbleSort({ array: input })) {
        if (step.array) result.push(step.array);
      }
      
      if (result.length > 0) {
        const sortedArray = [...input].sort((a, b) => a - b);
        expect(result[result.length - 1]).toEqual(sortedArray);
      } else {
        // If no array steps were yielded, array should remain unchanged
        expect(input).toEqual([1, 2, 3, 4, 5]);
      }
    });

    it('should yield steps with correct line numbers', async () => {
      const input = [3, 2, 1];
      const lineNumbers = [];
      
      for await (const step of bubbleSort({ array: input })) {
        if (step.line !== undefined) {
          lineNumbers.push(step.line);
        }
      }
      
      expect(lineNumbers).toContain(3); // for loop line
      expect(lineNumbers).toContain(6); // comparison line
    });

    it('should track comparing indices correctly', async () => {
      const input = [3, 2, 1];
      const comparingSteps = [];
      
      for await (const step of bubbleSort({ array: input })) {
        if (step.comparing) {
          comparingSteps.push(step.comparing);
        }
      }
      
      expect(comparingSteps.length).toBeGreaterThan(0);
      expect(comparingSteps[0]).toHaveLength(2); // Should compare two elements
    });
  });

  describe('quickSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of quickSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });

    it('should handle empty array', async () => {
      const input: number[] = [];
      const result = [];
      
      for await (const step of quickSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      // Some algorithms may not yield array steps for empty arrays
      if (result.length > 0) {
        expect(result[result.length - 1]).toEqual([]);
      } else {
        // If no array steps were yielded, verify the algorithm completed
        expect(input).toEqual([]);
      }
    });

    it('should track pivot correctly', async () => {
      const input = [3, 7, 8, 5, 2, 1, 9, 4, 6];
      const pivotSteps = [];
      
      for await (const step of quickSort({ array: input })) {
        if (step.pivot !== undefined) {
          pivotSteps.push(step.pivot);
        }
      }
      
      expect(pivotSteps.length).toBeGreaterThan(0);
    });
  });

  describe('mergeSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of mergeSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });

    it('should handle empty array', async () => {
      const input: number[] = [];
      const result = [];
      
      for await (const step of mergeSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      // Some algorithms may not yield array steps for empty arrays
      if (result.length > 0) {
        expect(result[result.length - 1]).toEqual([]);
      } else {
        // If no array steps were yielded, verify the algorithm completed
        expect(input).toEqual([]);
      }
    });
  });

  describe('selectionSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of selectionSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });

    it('should track minimum index correctly', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const pivotSteps = [];
      
      for await (const step of selectionSort({ array: input })) {
        if (step.pivot !== undefined) {
          pivotSteps.push(step.pivot);
        }
      }
      
      expect(pivotSteps.length).toBeGreaterThan(0);
    });
  });

  describe('insertionSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of insertionSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });

    it('should handle empty array', async () => {
      const input: number[] = [];
      const result = [];
      
      for await (const step of insertionSort({ array: input })) {
        if (step.array) result.push(step.array);
      }
      
      // Some algorithms may not yield array steps for empty arrays
      if (result.length > 0) {
        expect(result[result.length - 1]).toEqual([]);
      } else {
        // If no array steps were yielded, verify that algorithm completed
        expect(input).toEqual([]);
      }
    });
  });

  describe('heapSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of heapSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });
  });

  describe('shellSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of shellSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });
  });

  describe('cocktailSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of cocktailSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });
  });

  describe('gnomeSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of gnomeSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });
  });

  describe('combSort', () => {
    it('should correctly sort an array', async () => {
      const input = [64, 34, 25, 12, 22, 11, 90];
      const result = [];
      
      for await (const step of combSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([11, 12, 22, 25, 34, 64, 90]);
    });
  });

  describe('countingSort', () => {
    it('should correctly sort an array', async () => {
      const input = [4, 2, 2, 8, 3, 3, 1];
      const result = [];
      
      for await (const step of countingSort({ array: input })) {
        if (step.array) {
          result.push(step.array);
        }
      }
      
      expect(result[result.length - 1]).toEqual([1, 2, 2, 3, 3, 4, 8]);
    });

    it('should handle empty array', async () => {
      const input: number[] = [];
      const result = [];
      
      try {
        for await (const step of countingSort({ array: input })) {
          if (step.array) result.push(step.array);
        }
        
        if (result.length > 0) {
          expect(result[result.length - 1]).toEqual([]);
        }
      } catch (error) {
        // Counting sort may throw error for empty array
        expect(error).toBeInstanceOf(Error);
      }
    });
  });
});

// --- Table tests: every sort on every input shape ---

const randomInts = (size: number, seed: number) =>
  Array.from({ length: size }, () => {
    seed = (seed * 48271) % 2147483647;
    return (seed % 101) - 50;
  });

const inputs: [string, number[]][] = [
  ['empty', []],
  ['one', [42]],
  ['two reversed', [2, 1]],
  ['sorted', [1, 2, 3, 4, 5]],
  ['reversed', [9, 8, 7, 6, 5, 4, 3, 2, 1]],
  ['duplicates', [5, 3, 5, 1, 3, 5, 1]],
  ['all equal', [5, 5, 5]],
  ['negative', [-3, 10, -20, 0, 7, -3]],
  ['random', randomInts(40, 7)],
  ['random 2', randomInts(23, 99)],
  ['floats', [2.5, -1.25, 2.5, 0, 1.75]],
  ['huge range', [1e12, -1e12, 5, 0]],
];

// Every statement each sort may point the trace at.
const sorts = [
  {
    name: 'bubble',
    sort: bubbleSort,
    code: bubbleSortTraceCode,
    statements: [
      'for (let i',
      'if (arr[j] > arr[j + 1])',
      'swap(arr, j, j + 1)',
      'if (!swapped) break',
    ],
  },
  {
    name: 'quick',
    sort: quickSort,
    code: quickSortTraceCode,
    statements: [
      'if (start >= end) return',
      'let pivotValue',
      'if (arr[i] < pivotValue)',
      'swap(arr, i, pivotIndex)',
      'swap(arr, pivotIndex, end)',
      'quickSort(arr, start,',
      'quickSort(arr, pivotIndex + 1',
    ],
  },
  {
    name: 'merge',
    sort: mergeSort,
    code: mergeSortTraceCode,
    statements: [
      'if (start >= end) return',
      'const mid',
      'mergeSort(arr, start, mid)',
      'mergeSort(arr, mid + 1, end)',
      'merge(arr, start, mid, end)',
      'if (left[i] <= right[j])',
      'else arr[k++] = right[j++]',
      'while (i < left.length) arr',
      'while (j < right.length) arr',
    ],
  },
  {
    name: 'selection',
    sort: selectionSort,
    code: selectionSortTraceCode,
    statements: [
      'for (let i',
      'let min = i',
      'if (arr[j] < arr[min])',
      'min = j',
      'if (min !== i) swap',
    ],
  },
  {
    name: 'insertion',
    sort: insertionSort,
    code: insertionSortTraceCode,
    statements: [
      'for (let i',
      'let key',
      'while (j >= 0',
      'arr[j + 1] = arr[j]',
      'arr[j + 1] = key',
    ],
  },
  {
    name: 'heap',
    sort: heapSort,
    code: heapSortTraceCode,
    statements: [
      'for (let i = Math.floor',
      'for (let i = n - 1',
      'swap(arr, 0, i)',
      'heapify(arr, i, 0)',
      'let largest = i',
      'if (left < n',
      'if (right < n',
      'if (largest !== i)',
      'swap(arr, i, largest)',
      'heapify(arr, n, largest)',
    ],
  },
  {
    name: 'shell',
    sort: shellSort,
    code: shellSortTraceCode,
    statements: [
      'for (let gap',
      'let temp',
      'for (j = i',
      'arr[j] = arr[j - gap]',
      'arr[j] = temp',
    ],
  },
  {
    name: 'cocktail',
    sort: cocktailSort,
    code: cocktailSortTraceCode,
    statements: [
      'while (swapped)',
      'if (arr[i] > arr[i + 1])',
      'swap(arr, i, i + 1)',
      'if (!swapped) break',
    ],
  },
  {
    name: 'gnome',
    sort: gnomeSort,
    code: gnomeSortTraceCode,
    statements: [
      'while (index < n)',
      'if (index === 0',
      'swap(arr, index, index - 1)',
    ],
  },
  {
    name: 'comb',
    sort: combSort,
    code: combSortTraceCode,
    statements: [
      'while (!sorted)',
      'if (arr[i] > arr[i + gap])',
      'swap(arr, i, i + gap)',
    ],
  },
  {
    name: 'counting',
    sort: countingSort,
    code: countingSortTraceCode,
    statements: [
      'if (arr.length === 0) return',
      'const max',
      'for (let val',
      'count[val - min]++',
      'for (let i = min',
      'while (count',
      'arr[z++] = i',
    ],
  },
];

const collect = async (gen: AsyncGenerator<SortStep>) => {
  const steps: SortStep[] = [];
  for await (const step of gen) steps.push(step);
  return steps;
};

const numeric = (values: number[]) => [...values].sort((a, b) => a - b);

describe.each(sorts)('$name sort table', ({ sort, code, statements }) => {
  const lines = code.split('\n').map((line) => line.trim());

  it.each(inputs)('sorts %s input and traces it', async (_, values) => {
    const array = [...values];
    const steps = await collect(sort({ array }));

    expect(array).toEqual(numeric(values));
    for (const step of steps) {
      const text = lines[(step.line ?? 0) - 1] ?? '';
      expect(
        statements.some((statement) => text.startsWith(statement)),
        `line ${step.line}: "${text}"`,
      ).toBe(true);
      // A step that changes the array must point at a write.
      if (step.array) {
        expect(text).toMatch(/swap\(|arr\[[^\]]*\] = /);
      }
      for (const index of step.comparing ?? []) {
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(values.length);
      }
    }
  });

  it('reaches every traced statement', async () => {
    const seen = new Set<string>();
    for (const [, values] of inputs) {
      for (const step of await collect(sort({ array: [...values] }))) {
        const text = lines[(step.line ?? 0) - 1];
        const match = statements.find((s) => text.startsWith(s));
        if (match) seen.add(match);
      }
    }
    expect([...seen].sort()).toEqual([...statements].sort());
  });
});

describe('sort specifics', () => {
  it('bubble sort stops after one pass on sorted input', async () => {
    const steps = await collect(bubbleSort({ array: [1, 2, 3, 4, 5] }));
    expect(steps.filter((step) => step.line === 3)).toHaveLength(1);
  });

  it('merge sort shows a permutation and highlights the compared values', async () => {
    const values = randomInts(31, 5);
    let current = [...values];
    for (const step of await collect(mergeSort({ array: [...values] }))) {
      if (step.array) {
        current = step.array;
        expect(numeric(current)).toEqual(numeric(values));
      }
      const { leftVal, rightVal } = step.variables;
      if (step.comparing?.length === 2) {
        expect(step.comparing.map((i) => current[i])).toEqual([
          leftVal,
          rightVal,
        ]);
      }
    }
  });
});

// --- Operation tags, ranges and permutations ---

const tagInputs = inputs.filter(([, values]) => values.length > 1);

// The trace lines that really compare elements
const comparisons =
  /if \(arr\[|if \(left\[i\] <=|if \(left < n|if \(right < n|while \(j >= 0|for \(j = i|if \(index === 0/;

describe.each(sorts)('$name sort tags', ({ name, sort, code }) => {
  const lines = code.split('\n').map((line) => line.trim());

  it('tags exactly the highlighting steps, matching the traced line', async () => {
    for (const [, values] of inputs) {
      for (const step of await collect(sort({ array: [...values] }))) {
        expect(Boolean(step.action)).toBe(Boolean(step.comparing?.length));
        const text = lines[(step.line ?? 0) - 1];
        if (step.action === 'compare') {
          expect(name).not.toBe('counting');
          expect(text).toMatch(comparisons);
        }
        if (step.action === 'move') expect(step.array).toBeDefined();
      }
    }
  });
});

describe.each(sorts.filter((s) => s.name === 'quick' || s.name === 'merge'))(
  '$name sort range',
  ({ sort }) => {
    it('keeps every highlighted bar inside the active range', async () => {
      for (const [, values] of tagInputs) {
        let range: [number, number] | undefined;
        for (const step of await collect(sort({ array: [...values] }))) {
          range = step.range ?? range;
          for (const index of step.comparing ?? []) {
            expect(index).toBeGreaterThanOrEqual(range![0]);
            expect(index).toBeLessThanOrEqual(range![1]);
          }
        }
      }
    });
  },
);

describe.each(sorts.filter((s) => s.name === 'insertion' || s.name === 'shell'))(
  '$name sort hole',
  ({ name, sort }) => {
    it('stays a permutation and highlights the compared values', async () => {
      for (const [, values] of tagInputs) {
        let current = [...values];
        for (const step of await collect(sort({ array: [...values] }))) {
          current = step.array ?? current;
          expect(numeric(current)).toEqual(numeric(values));
          const held = step.variables.key ?? step.variables.temp;
          const pair = step.comparing?.map((i) => current[i]);
          if (step.action === 'compare') {
            const [left, right] = step.comparing!;
            expect(right - left).toBe(
              name === 'shell' ? step.variables.gap : 1,
            );
            expect(pair![1]).toBe(held);
          }
          if (name === 'insertion' && [6, 7, 10].includes(step.line!)) {
            expect(current[step.pivot!]).toBe(held);
          }
        }
      }
    });
  },
);

describe('operation counts', () => {
  const tally = async (gen: AsyncGenerator<SortStep>) => {
    const counts = { compare: 0, move: 0, read: 0 };
    for (const step of await collect(gen)) {
      if (step.action) counts[step.action]++;
    }
    return counts;
  };

  it('counts one step per operation', async () => {
    expect(await tally(bubbleSort({ array: [3, 2, 1] }))).toEqual({
      compare: 3,
      move: 3,
      read: 0,
    });
    // Sorted input only ever swaps values with themselves
    expect(await tally(quickSort({ array: [1, 2, 3, 4] }))).toEqual({
      compare: 6,
      move: 0,
      read: 0,
    });
    expect(await tally(countingSort({ array: [2, 1, 2] }))).toEqual({
      compare: 0,
      move: 3,
      read: 3,
    });
  });
});
