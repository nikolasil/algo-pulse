'use client';
import { useCallback, useRef, useState } from 'react';
import { wait } from '@/hooks/benchmark';

const POLL_MS = 100;

/**
 * Pause for a whole visual comparison. Each run resets the pause of
 * `useAlgorithm`, so the choice is kept here and awaited before the next one.
 */
export function useBenchmarkPause() {
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  /** A quick comparison has nothing to pause. */
  const [canPause, setCanPause] = useState(false);

  const begin = useCallback((isVisual: boolean) => {
    pausedRef.current = false;
    setPaused(false);
    setCanPause(isVisual);
  }, []);

  /** Returns the new state. */
  const toggle = useCallback(() => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    return pausedRef.current;
  }, []);

  const waitWhilePaused = useCallback(async (isCancelled: () => boolean) => {
    while (pausedRef.current && !isCancelled()) await wait(POLL_MS);
  }, []);

  return { paused, canPause, begin, toggle, waitWhilePaused };
}
