'use client';
import { useCallback, useEffect, useRef } from 'react';
import type { StepAction } from './algorithms/general';

const MIN_TOTAL_MS = 20;
const MAX_BATCH = 50_000; // bounds the memory held by the prepared inputs

export const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Average duration in ms of a headless pass. A single pass can be shorter than
 * the clock tick, so (after one warm-up) whole batches are timed, growing until
 * one is long enough to be stable. Resolves null when cancelled.
 */
export async function timeRun<T>(
  create: () => AsyncGenerator<T>,
  isCancelled: () => boolean,
  inspect?: (step: T) => void,
): Promise<number | null> {
  const drain = async (steps: AsyncGenerator<T>) => {
    for (let r = await steps.next(); !r.done; r = await steps.next()) {
      inspect?.(r.value);
    }
  };
  await drain(create()); // warm-up

  let size = 1;
  for (;;) {
    await wait(0); // lets the UI paint and Stop work
    if (isCancelled()) return null;

    // Input copies stay outside the measurement
    const batch = Array.from({ length: size }, create);
    const start = performance.now();
    for (const steps of batch) await drain(steps);
    const elapsed = performance.now() - start;

    if (isCancelled()) return null;
    if (elapsed >= MIN_TOTAL_MS || size >= MAX_BATCH) return elapsed / size;
    const next =
      elapsed < 1 ? size * 8 : Math.ceil((size * MIN_TOTAL_MS * 1.25) / elapsed);
    size = Math.min(next, MAX_BATCH);
  }
}

/** Number of operations (steps with an `action`) in one untimed pass. */
export async function countWork<T extends { action?: StepAction }>(
  create: () => AsyncGenerator<T>,
): Promise<number> {
  let work = 0;
  for await (const step of create()) if (step.action) work++;
  return work;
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
