'use client';
import { useEffect, useState } from 'react';

const TICK_MS = 10;

/**
 * An external store, so only the component showing the time re-renders on each
 * tick instead of the whole page.
 */
const createStopwatch = () => {
  const listeners = new Set<() => void>();
  let banked = 0;
  let startedAt: number | null = null;
  let interval: ReturnType<typeof setInterval> | undefined;
  let shown = 0;

  const read = () =>
    banked + (startedAt === null ? 0 : performance.now() - startedAt);

  const publish = () => {
    shown = read();
    listeners.forEach((listener) => listener());
  };

  /** Stops counting and returns the elapsed ms. */
  const pause = () => {
    banked = read();
    startedAt = null;
    clearInterval(interval);
    publish();
    return banked;
  };

  const resume = () => {
    if (startedAt !== null) return;
    startedAt = performance.now();
    interval = setInterval(publish, TICK_MS);
  };

  const reset = () => {
    pause();
    banked = 0;
    publish();
  };

  return {
    pause,
    resume,
    reset,
    start: () => {
      reset();
      resume();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => shown,
  };
};

export type Stopwatch = ReturnType<typeof createStopwatch>;

export function useStopwatch() {
  const [stopwatch] = useState(createStopwatch);
  useEffect(
    () => () => {
      stopwatch.pause();
    },
    [stopwatch],
  );
  return stopwatch;
}
