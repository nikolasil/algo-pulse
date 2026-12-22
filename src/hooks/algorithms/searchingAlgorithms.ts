import type { Complexity, StepAction } from './general';

// Update the list of algorithms
export const searchAlgorithms: SearchAlgorithmType[] = [
  'Linear',
  'Binary',
  'Jump',
  'Interpolation',
  'Exponential',
];

// Update the Type Definition
export type SearchAlgorithmType =
  | 'Linear'
  | 'Binary'
  | 'Jump'
  | 'Interpolation'
  | 'Exponential';

// Update Complexities
export const searchComplexities: Record<SearchAlgorithmType, Complexity> = {
  Linear: { best: 'O(1)', average: 'O(n)', worst: 'O(n)', space: 'O(1)' },
  Binary: {
    best: 'O(1)',
    average: 'O(log n)',
    worst: 'O(log n)',
    space: 'O(1)',
  },
  Jump: { best: 'O(1)', average: 'O(√n)', worst: 'O(√n)', space: 'O(1)' },
  Interpolation: {
    best: 'O(1)',
    average: 'O(log(log n))',
    worst: 'O(n)',
    space: 'O(1)',
  },
  Exponential: {
    best: 'O(1)',
    average: 'O(log i)',
    worst: 'O(log i)',
    space: 'O(1)',
  },
};

// ... keep SearchInput and SearchStep interfaces as they are ...
export interface SearchInput {
  array: number[];
  target: number;
}

export interface SearchStep {
  line: number;
  comparing?: number[];
  action?: StepAction;
  range?: [number, number];
  found?: number;
  variables: Record<string, number | string | boolean | undefined>;
}

// --- LINEAR SEARCH ---
export const linearSearchTraceCode = `function linearSearch(arr, target) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === target) return i;
  }
  return -1;
}`;

export async function* linearSearch(
  input: SearchInput,
): AsyncGenerator<SearchStep> {
  const { array, target } = input;
  for (let i = 0; i < array.length; i++) {
    yield {
      line: 3,
      comparing: [i],
      action: 'compare',
      variables: { i, current: array[i], target },
    };
    if (array[i] === target) {
      yield { line: 3, found: i, variables: { i, found: true } };
      return;
    }
  }
  yield { line: 5, variables: { found: false } };
}

// --- BINARY SEARCH ---
export const binarySearchTraceCode = `function binarySearch(arr, target) {
  let low = 0, high = arr.length - 1;
  while (low <= high) {
    let mid = Math.floor((low + high) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}`;

export async function* binarySearch(
  input: SearchInput,
): AsyncGenerator<SearchStep> {
  const { array, target } = input;
  let low = 0,
    high = array.length - 1;
  yield { line: 2, variables: { low, high } };

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    yield { line: 4, range: [low, high], variables: { low, high, mid } };
    yield {
      line: 5,
      comparing: [mid],
      action: 'compare',
      variables: { low, high, mid, val: array[mid] },
    };

    if (array[mid] === target) {
      yield { line: 5, found: mid, variables: { mid, found: true } };
      return;
    }

    if (array[mid] < target) {
      low = mid + 1;
      yield { line: 6, variables: { low, high, mid, action: 'Move Low' } };
    } else {
      high = mid - 1;
      yield { line: 7, variables: { low, high, mid, action: 'Move High' } };
    }
  }
  yield { line: 9, variables: { found: false } };
}

// --- JUMP SEARCH ---
export const jumpSearchTraceCode = `function jumpSearch(arr, target) {
  let n = arr.length;
  let step = Math.floor(Math.sqrt(n));
  let prev = 0;
  while (arr[Math.min(step, n)-1] < target) {
    prev = step;
    step += Math.floor(Math.sqrt(n));
    if (prev >= n) return -1;
  }
  while (arr[prev] < target) {
    prev++;
    if (prev == Math.min(step, n)) return -1;
  }
  if (arr[prev] == target) return prev;
  return -1;
}`;

export async function* jumpSearch(
  input: SearchInput,
): AsyncGenerator<SearchStep> {
  const { array, target } = input;
  const n = array.length;
  const jumpSize = Math.floor(Math.sqrt(n));
  let step = jumpSize;
  let prev = 0;

  yield { line: 2, variables: { n } };
  yield { line: 3, variables: { jumpSize, step } };
  yield { line: 4, variables: { prev } };

  // Each check is yielded before it is made, so the failing one counts too
  while (n > 0) {
    const checkIdx = Math.min(step, n) - 1;
    yield {
      line: 5,
      comparing: [checkIdx],
      action: 'compare',
      variables: { prev, step, checkIdx, val: array[checkIdx] },
    };
    if (!(array[checkIdx] < target)) break;
    prev = step;
    yield { line: 6, variables: { prev, step } };
    step += jumpSize;
    yield { line: 7, variables: { prev, step } };
    if (prev >= n) {
      yield { line: 8, variables: { prev, status: 'Out of bounds' } };
      return;
    }
  }

  yield {
    line: 10,
    range: [prev, Math.min(step, n) - 1],
    variables: { prev, step, phase: 'Linear' },
  };
  while (prev < n) {
    yield {
      line: 10,
      comparing: [prev],
      action: 'compare',
      variables: { prev, val: array[prev] },
    };
    if (!(array[prev] < target)) break;
    prev++;
    if (prev === Math.min(step, n)) {
      yield { line: 12, variables: { prev, status: 'Not in block' } };
      return;
    }
  }

  yield {
    line: 14,
    comparing: [prev],
    action: 'compare',
    variables: { prev, finalVal: array[prev] },
  };
  if (array[prev] === target) {
    yield { line: 14, found: prev, variables: { prev, found: true } };
  } else {
    yield { line: 15, variables: { found: false } };
  }
}

// --- INTERPOLATION SEARCH ---
export const interpolationSearchTraceCode = `function interpolationSearch(arr, target) {
  let low = 0, high = arr.length - 1;
  while (low <= high && target >= arr[low] && target <= arr[high]) {
    if (arr[low] === arr[high]) {
      if (arr[low] === target) return low;
      return -1;
    }
    let pos = low + Math.floor(
      ((target - arr[low]) * (high - low)) / (arr[high] - arr[low])
    );
    if (arr[pos] === target) return pos;
    if (arr[pos] < target) low = pos + 1;
    else high = pos - 1;
  }
  return -1;
}`;

export async function* interpolationSearch(
  input: SearchInput,
): AsyncGenerator<SearchStep> {
  const { array, target } = input;
  let low = 0;
  let high = array.length - 1;

  yield { line: 2, variables: { low, high } };

  while (low <= high) {
    // Yielded before the bounds are checked, so a failing check counts too
    yield {
      line: 3,
      range: [low, high],
      comparing: [low, high],
      action: 'compare',
      variables: { low, high, target },
    };
    if (!(target >= array[low] && target <= array[high])) break;

    // Equal ends (one element or all duplicates) would divide 0 / 0 below.
    if (array[low] === array[high]) {
      yield {
        line: 4,
        comparing: [low, high],
        action: 'compare',
        variables: { low, high, flat: true },
      };
      if (array[low] === target) {
        yield { line: 5, found: low, variables: { low, found: true } };
        return;
      }
      yield { line: 6, variables: { found: false } };
      return;
    }

    const pos =
      low +
      Math.floor(
        ((target - array[low]) * (high - low)) / (array[high] - array[low]),
      );

    yield { line: 8, variables: { low, high, pos } };
    yield {
      line: 11,
      comparing: [pos],
      action: 'compare',
      variables: { low, high, pos, val: array[pos] },
    };

    if (array[pos] === target) {
      yield { line: 11, found: pos, variables: { pos, found: true } };
      return;
    }

    if (array[pos] < target) {
      low = pos + 1;
      yield { line: 12, variables: { low, high, pos, action: 'Move Low' } };
    } else {
      high = pos - 1;
      yield { line: 13, variables: { low, high, pos, action: 'Move High' } };
    }
  }
  yield { line: 15, variables: { found: false } };
}

// --- EXPONENTIAL SEARCH ---
export const exponentialSearchTraceCode = `function exponentialSearch(arr, target) {
  if (arr[0] === target) return 0;
  let i = 1;
  while (i < arr.length && arr[i] <= target) {
    i = i * 2;
  }
  let low = Math.floor(i / 2), high = Math.min(i, arr.length - 1);
  while (low <= high) {
    let mid = Math.floor((low + high) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}`;

export async function* exponentialSearch(
  input: SearchInput,
): AsyncGenerator<SearchStep> {
  const { array, target } = input;
  const n = array.length;

  yield {
    line: 2,
    comparing: [0],
    action: 'compare',
    variables: { i: 0, val: array[0], target },
  };
  if (array[0] === target) {
    yield { line: 2, found: 0, variables: { found: true } };
    return;
  }

  let i = 1;
  yield { line: 3, variables: { i } };

  while (i < n) {
    yield {
      line: 4,
      comparing: [i],
      action: 'compare',
      variables: { i, val: array[i], status: 'Doubling' },
    };
    if (!(array[i] <= target)) break;
    i = i * 2;
    yield { line: 5, variables: { i } };
  }

  let low = Math.floor(i / 2);
  let high = Math.min(i, n - 1);
  yield {
    line: 7,
    range: [low, high],
    variables: { low, high, i, phase: 'Binary Search' },
  };

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    yield { line: 9, range: [low, high], variables: { low, high, mid } };
    yield {
      line: 10,
      comparing: [mid],
      action: 'compare',
      variables: { mid, val: array[mid] },
    };

    if (array[mid] === target) {
      yield { line: 10, found: mid, variables: { mid, found: true } };
      return;
    }

    if (array[mid] < target) {
      low = mid + 1;
      yield { line: 11, variables: { low, high, mid } };
    } else {
      high = mid - 1;
      yield { line: 12, variables: { low, high, mid } };
    }
  }
  yield { line: 14, variables: { found: false } };
}
