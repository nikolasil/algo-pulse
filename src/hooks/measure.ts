import type { StepAction } from './algorithms/general';
import { countWork, wait } from './benchmark';

export type InputOrder = 'random' | 'sorted' | 'reversed';

export interface MeasuredPoint {
  n: number;
  /** Operations: steps with an `action`. Averaged for random inputs. */
  work: number;
}

/** The last one is twice the one marked by `DOUBLING_FROM`. */
export const SIZES = [10, 25, 50, 75, 100, 150, 200];
export const DOUBLING_FROM = 100;

const RANDOM_TRIALS = 5;

/** A small seeded generator, so that every algorithm gets the same inputs. */
const createRandom = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/** The values 1 to `size`, each once. */
export const makeInput = (size: number, order: InputOrder, trial = 0) => {
  const values = Array.from({ length: size }, (_, i) => i + 1);
  if (order === 'reversed') return values.reverse();
  if (order === 'random') {
    const random = createRandom(size * 1000 + trial + 1);
    for (let i = size - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
  }
  return values;
};

/** Counts an algorithm's operations at every size. Null when cancelled. */
export async function measureGrowth(
  gen: (input: { array: number[] }) => AsyncGenerator<{ action?: StepAction }>,
  order: InputOrder,
  isCancelled: () => boolean,
  sizes = SIZES,
): Promise<MeasuredPoint[] | null> {
  const trials = order === 'random' ? RANDOM_TRIALS : 1;
  const points: MeasuredPoint[] = [];
  for (const n of sizes) {
    let total = 0;
    for (let trial = 0; trial < trials; trial++) {
      await wait(0); // lets the UI paint
      if (isCancelled()) return null;
      total += await countWork(() =>
        gen({ array: makeInput(n, order, trial) }),
      );
    }
    points.push({ n, work: Math.round(total / trials) });
  }
  return isCancelled() ? null : points;
}

/** How many times more work twice the input takes. */
export const getDoublingFactor = (points: MeasuredPoint[]) => {
  const at = (n: number) => points.find((point) => point.n === n)?.work;
  const from = at(DOUBLING_FROM);
  const to = at(DOUBLING_FROM * 2);
  return from && to ? to / from : null;
};
