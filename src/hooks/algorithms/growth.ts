import type { Complexity } from './general';

/** Growth classes, from slowest to fastest growing. */
export type Growth =
  | 'constant'
  | 'logLog'
  | 'log'
  | 'sqrt'
  | 'linear'
  | 'nLogN'
  | 'nSqrtN'
  | 'quadratic';

interface GrowthInfo {
  label: string;
  /** Steps for input size n (n >= 1), ignoring constant factors. */
  steps: (n: number) => number;
  /** What happens to the work when the input doubles. */
  doubling: string;
}

export const GROWTHS: Record<Growth, GrowthInfo> = {
  constant: {
    label: '1',
    steps: () => 1,
    doubling: 'Double n: no extra work',
  },
  logLog: {
    label: 'log(log n)',
    steps: (n) => Math.log2(Math.max(1, Math.log2(n))),
    doubling: 'Double n: almost no extra work',
  },
  log: {
    label: 'log n',
    steps: (n) => Math.log2(n),
    doubling: 'Double n: one more step',
  },
  sqrt: {
    label: '√n',
    steps: (n) => Math.sqrt(n),
    doubling: 'Double n: about 1.4× the work',
  },
  linear: {
    label: 'n',
    steps: (n) => n,
    doubling: 'Double n: 2× the work',
  },
  nLogN: {
    label: 'n log n',
    steps: (n) => n * Math.log2(n),
    doubling: 'Double n: between 2× and 3× the work',
  },
  nSqrtN: {
    label: 'n¹·⁵',
    steps: (n) => n ** 1.5,
    doubling: 'Double n: about 2.8× the work',
  },
  quadratic: {
    label: 'n²',
    steps: (n) => n * n,
    doubling: 'Double n: 4× the work',
  },
};

const GRAPH_NOTE =
  'Here n is the number of nodes (V), and edges (E) are assumed to grow in step with it.';

// Keys have no spaces. Costs with several variables are reduced to n, and the
// note says how.
const NOTATIONS: Record<string, { growth: Growth; note?: string }> = {
  'O(1)': { growth: 'constant' },
  'O(log(logn))': { growth: 'logLog' },
  'O(logn)': { growth: 'log' },
  'O(logi)': {
    growth: 'log',
    note: 'Here i is the position of the target, shown for a target at the end (i = n).',
  },
  'O(√n)': { growth: 'sqrt' },
  'O(n)': { growth: 'linear' },
  'O(n+k)': {
    growth: 'linear',
    note: 'Here k is the range of the values. The curve assumes it grows no faster than n.',
  },
  'O(nlogn)': { growth: 'nLogN' },
  'O(n¹·⁵)': { growth: 'nSqrtN' },
  'O(n²)': { growth: 'quadratic' },
  'O(V+E)': { growth: 'linear', note: GRAPH_NOTE },
  'O((V+E)logV)': { growth: 'nLogN', note: GRAPH_NOTE },
  'O(ElogE)': { growth: 'nLogN', note: GRAPH_NOTE },
  'O(V)': { growth: 'linear' },
  // Only the pathfinders that keep a sorted list
  'O(V²)': {
    growth: 'quadratic',
    note: 'Here n is the number of cells (V). The code shown sorts a plain list again at every step; with a binary heap the cost is O((V + E) log V).',
  },
  'O(V·E)': { growth: 'quadratic', note: GRAPH_NOTE },
};

export const parseGrowth = (notation: string) =>
  NOTATIONS[notation.replace(/\s/g, '')];

export type ComplexityCase = 'best' | 'average' | 'worst';

export interface GrowthCurve {
  growth: Growth;
  /** The cases that share this curve. */
  cases: ComplexityCase[];
}

/** The distinct time curves of an algorithm, or null for an unknown notation. */
export const getGrowthCurves = (
  complexity: Complexity,
): { curves: GrowthCurve[]; notes: string[] } | null => {
  const curves: GrowthCurve[] = [];
  const notes = new Set<string>();
  for (const name of ['best', 'average', 'worst'] as const) {
    const parsed = parseGrowth(complexity[name]);
    if (!parsed) return null;
    if (parsed.note) notes.add(parsed.note);
    const shared = curves.find((curve) => curve.growth === parsed.growth);
    if (shared) shared.cases.push(name);
    else curves.push({ growth: parsed.growth, cases: [name] });
  }
  return { curves, notes: [...notes] };
};
