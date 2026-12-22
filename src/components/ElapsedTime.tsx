'use client';

import { useSyncExternalStore } from 'react';
import type { Stopwatch } from '@/hooks/useStopwatch';

export const ElapsedTime = ({ stopwatch }: { stopwatch: Stopwatch }) => {
  const elapsed = useSyncExternalStore(
    stopwatch.subscribe,
    stopwatch.getSnapshot,
    stopwatch.getSnapshot,
  );
  return <>{(elapsed / 1000).toFixed(2)}s</>;
};
