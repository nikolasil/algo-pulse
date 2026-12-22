import { describe, it, expect } from 'vitest';
import { 
  linearSearch, binarySearch, jumpSearch, 
  interpolationSearch, exponentialSearch,
  linearSearchTraceCode, binarySearchTraceCode, jumpSearchTraceCode, interpolationSearchTraceCode, exponentialSearchTraceCode,
  type SearchStep,
} from '@/hooks/algorithms/searchingAlgorithms';

describe('Searching Algorithms', () => {
  const sortedArray = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25];
  const unsortedArray = [64, 34, 25, 12, 22, 11, 90, 88, 76, 50, 42];

  describe('linearSearch', () => {
    it('should find element in unsorted array', async () => {
      const target = 22;
      let foundIndex = -1;
      
      for await (const step of linearSearch({ array: unsortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(4); // 22 is at index 4
    });

    it('should return -1 for element not found', async () => {
      const target = 99;
      let foundIndex = -1;
      
      for await (const step of linearSearch({ array: unsortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });

    it('should handle empty array', async () => {
      const target = 5;
      let foundIndex = -1;
      
      for await (const step of linearSearch({ array: [], target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });

    it('should track comparing indices correctly', async () => {
      const target = 22;
      const comparingSteps = [];
      
      for await (const step of linearSearch({ array: unsortedArray, target })) {
        if (step.comparing) {
          comparingSteps.push(step.comparing);
        }
      }
      
      expect(comparingSteps.length).toBeGreaterThan(0);
      expect(comparingSteps[0]).toHaveLength(1); // Linear search compares one element at a time
    });
  });

  describe('binarySearch', () => {
    it('should find element in sorted array', async () => {
      const target = 13;
      let foundIndex = -1;
      
      for await (const step of binarySearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(6); // 13 is at index 6
    });

    it('should return -1 for element not found', async () => {
      const target = 8;
      let foundIndex = -1;
      
      for await (const step of binarySearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });

    it('should handle empty array', async () => {
      const target = 5;
      let foundIndex = -1;
      
      for await (const step of binarySearch({ array: [], target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });

    it('should track range correctly', async () => {
      const target = 13;
      const rangeSteps = [];
      
      for await (const step of binarySearch({ array: sortedArray, target })) {
        if (step.range) {
          rangeSteps.push(step.range);
        }
      }
      
      expect(rangeSteps.length).toBeGreaterThan(0);
      expect(rangeSteps[0]).toHaveLength(2); // Should have start and end indices
    });
  });

  describe('jumpSearch', () => {
    it('should find element in sorted array', async () => {
      const target = 17;
      let foundIndex = -1;
      
      for await (const step of jumpSearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(8); // 17 is at index 8
    });

    it('should return -1 for element not found', async () => {
      const target = 8;
      let foundIndex = -1;
      
      for await (const step of jumpSearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });

    it('should handle empty array', async () => {
      const target = 5;
      let foundIndex = -1;
      
      for await (const step of jumpSearch({ array: [], target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });
  });

  describe('interpolationSearch', () => {
    it('should find element in sorted array', async () => {
      const target = 15;
      let foundIndex = -1;
      
      for await (const step of interpolationSearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(7); // 15 is at index 7
    });

    it('should return -1 for element not found', async () => {
      const target = 8;
      let foundIndex = -1;
      
      for await (const step of interpolationSearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });

    it('should handle empty array', async () => {
      const target = 5;
      let foundIndex = -1;
      
      for await (const step of interpolationSearch({ array: [], target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });
  });

  describe('exponentialSearch', () => {
    it('should find element in sorted array', async () => {
      const target = 19;
      let foundIndex = -1;
      
      for await (const step of exponentialSearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(9); // 19 is at index 9
    });

    it('should return -1 for element not found', async () => {
      const target = 8;
      let foundIndex = -1;
      
      for await (const step of exponentialSearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });

    it('should handle empty array', async () => {
      const target = 5;
      let foundIndex = -1;
      
      for await (const step of exponentialSearch({ array: [], target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(-1);
    });

    it('should find first element', async () => {
      const target = 1;
      let foundIndex = -1;
      
      for await (const step of exponentialSearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(0);
    });

    it('should find last element', async () => {
      const target = 25;
      let foundIndex = -1;
      
      for await (const step of exponentialSearch({ array: sortedArray, target })) {
        if (step.found !== undefined) {
          foundIndex = step.found;
          break;
        }
      }
      
      expect(foundIndex).toBe(12); // 25 is at index 12
    });
  });
});

// --- Table tests: every search against duplicates and edge inputs ---

const searchInputs: [string, number[]][] = [
  ['empty', []],
  ['one', [5]],
  ['two', [1, 5]],
  ['all duplicates', [5, 5, 5]],
  ['duplicate runs', [1, 1, 3, 3, 3, 5, 5, 9, 9, 9, 9]],
  ['negative', [-20, -7, -7, -1, 0, 4]],
  ['long', Array.from({ length: 64 }, (_, i) => i * i)],
];

// Every statement each search may point the trace at.
const searches = [
  {
    name: 'linear',
    search: linearSearch,
    code: linearSearchTraceCode,
    statements: ['if (arr[i] === target)', 'return -1'],
  },
  {
    name: 'binary',
    search: binarySearch,
    code: binarySearchTraceCode,
    statements: [
      'let low',
      'let mid',
      'if (arr[mid] === target)',
      'if (arr[mid] < target)',
      'else high',
      'return -1',
    ],
  },
  {
    name: 'jump',
    search: jumpSearch,
    code: jumpSearchTraceCode,
    statements: [
      'let n',
      'let step',
      'let prev',
      'while (arr[Math.min',
      'prev = step',
      'step +=',
      'if (prev >= n) return',
      'while (arr[prev] < target)',
      'if (prev == Math.min',
      'if (arr[prev] == target)',
      'return -1',
    ],
  },
  {
    name: 'interpolation',
    search: interpolationSearch,
    code: interpolationSearchTraceCode,
    statements: [
      'let low',
      'while (low <= high',
      'if (arr[low] === arr[high])',
      'if (arr[low] === target) return low',
      'return -1',
      'let pos',
      'if (arr[pos] === target)',
      'if (arr[pos] < target)',
      'else high',
    ],
  },
  {
    name: 'exponential',
    search: exponentialSearch,
    code: exponentialSearchTraceCode,
    statements: [
      'if (arr[0] === target)',
      'let i = 1',
      'while (i < arr.length',
      'i = i * 2',
      'let low',
      'while (low <= high)',
      'let mid',
      'if (arr[mid] === target)',
      'if (arr[mid] < target)',
      'else high',
      'return -1',
    ],
  },
];

const targetsFor = (values: number[]) => [
  ...new Set([...values.flatMap((v) => [v, v + 0.5, v - 0.5]), 5, -100, 1e9]),
];

const run = async (gen: AsyncGenerator<SearchStep>) => {
  const steps: SearchStep[] = [];
  for await (const step of gen) steps.push(step);
  return steps;
};

describe.each(searches)(
  '$name search table',
  ({ search, code, statements }) => {
    const lines = code.split('\n').map((line) => line.trim());

    it.each(searchInputs)(
      'finds every value in %s input and traces it',
      async (_, array) => {
        for (const target of targetsFor(array)) {
          const steps = await run(search({ array, target }));
          const hit = steps.find((step) => step.found !== undefined);

          if (array.includes(target)) {
            expect(array[hit?.found ?? -1], `target ${target}`).toBe(target);
          } else {
            expect(hit, `target ${target}`).toBeUndefined();
          }
          for (const step of steps) {
            const text = lines[step.line - 1] ?? '';
            expect(
              statements.some((statement) => text.startsWith(statement)),
              `line ${step.line}: "${text}"`,
            ).toBe(true);
            if (step.found !== undefined) expect(text).toContain('return');
          }
        }
      },
    );
  },
);

describe.each(searches)('$name search tags', ({ search, code }) => {
  const lines = code.split('\n').map((line) => line.trim());

  it('tags exactly the highlighting steps as comparisons', async () => {
    for (const [, array] of searchInputs) {
      for (const target of targetsFor(array)) {
        for (const step of await run(search({ array, target }))) {
          expect(Boolean(step.action)).toBe(Boolean(step.comparing?.length));
          if (step.action) {
            expect(step.action).toBe('compare');
            expect(lines[step.line - 1]).toMatch(/if \(|while \(/);
          }
        }
      }
    }
  });
});

describe('search comparison counts', () => {
  const count = async (gen: AsyncGenerator<SearchStep>) =>
    (await run(gen)).filter((step) => step.action).length;

  it('counts the check that ends a loop', async () => {
    const array = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    // Jumps: 3 < 5, then 6 is not. Scan: 4 < 5, then 5 is not. Then equality.
    expect(await count(jumpSearch({ array, target: 5 }))).toBe(5);
    // arr[0], then 2 <= 3, then 5 > 3; binary part: two probes
    expect(
      await count(exponentialSearch({ array: [1, 3, 5, 7], target: 3 })),
    ).toBeGreaterThanOrEqual(3);
    // An out-of-range target still costs one bounds check
    expect(await count(interpolationSearch({ array, target: 99 }))).toBe(1);
  });
});
