'use client';

import { useState } from 'react';
import type { LogItem } from '@/components/TelemetryLog';
import type { ListInput, ListOperation } from '@/structures/listAlgorithms';

export function useListLogic() {
  const [operation, setOperation] = useState<ListOperation>('Reversal');
  const [history, setHistory] = useState<LogItem[]>([]);

  return { operation, setOperation, history, setHistory };
}

/** The telemetry badge and outcome for a finished run. */
export const describeListRun = (
  operation: ListOperation,
  { values, value, cycleTo }: ListInput,
): Pick<LogItem, 'label' | 'success'> => {
  switch (operation) {
    case 'Reversal':
      return { label: 'REVERSED' };
    case 'Find Cycle':
      return cycleTo === null
        ? { label: 'NO CYCLE', success: false }
        : { label: 'CYCLE', success: true };
    case 'Insert':
      return { label: 'INSERTED', success: true };
    default: {
      const exists = values.includes(value);
      return { label: exists ? 'DELETED' : 'MISSING', success: exists };
    }
  }
};
