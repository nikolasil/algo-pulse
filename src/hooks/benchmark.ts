'use client';
import { useCallback, useEffect, useRef } from 'react';

const MIN_TOTAL_MS = 20;
const MAX_RUNS = 200;
const YIELD_EVERY_MS = 30;

export const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Average duration in ms of a headless pass. Runs repeatedly (after one warm-up)
 * until the total is long enough to be stable. Resolves null when cancelled.
 */
export async function timeRun<T>(
  create: () => AsyncGenerator<T>,
  isCancelled: () => boolean,
  inspect?: (step: T) => void,
): Promise<number | null> {
  let total = 0;
  let runs = -1; // the first pass is the warm-up
  let lastYield = performance.now();

  while (runs < MAX_RUNS && total < MIN_TOTAL_MS) {
    const steps = create(); // input copies stay outside the measurement
    const start = performance.now();
    for (let r = await steps.next(); !r.done; r = await steps.next()) {
      inspect?.(r.value);
    }
    const end = performance.now();
    if (runs >= 0) total += end - start;
    runs++;

    if (end - lastYield > YIELD_EVERY_MS) {
      await wait(0);
      lastYield = performance.now();
    }
    if (isCancelled()) return null;
  }

  return total / runs;
}

export interface BenchmarkToken {
  cancelled: boolean;
  restore: () => void;
}

/** One cancellable benchmark at a time. */
export function useBenchmarkToken() {
  const tokenRef = useRef<BenchmarkToken | null>(null);

  const begin = useCallback((restore: () => void) => {
    const token: BenchmarkToken = { cancelled: false, restore };
    tokenRef.current = token;
    return token;
  }, []);

  /** Ends the active benchmark (finished or stopped) and restores the page. */
  const end = useCallback(() => {
    const token = tokenRef.current;
    if (!token) return false;
    tokenRef.current = null;
    token.cancelled = true;
    token.restore();
    return true;
  }, []);

  useEffect(
    () => () => {
      if (tokenRef.current) tokenRef.current.cancelled = true;
    },
    [],
  );

  return { begin, end };
}
