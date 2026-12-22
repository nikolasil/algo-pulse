'use client';

import { useState } from 'react';
import type { LogItem } from '@/components/TelemetryLog';
import type { TreeOperation } from '@/structures/treeAlgorithms';

export function useTreeLogic() {
  const [operation, setOperation] = useState<TreeOperation>('Insert');
  const [history, setHistory] = useState<LogItem[]>([]);

  return { operation, setOperation, history, setHistory };
}

/** The telemetry badge and outcome for a finished run over `values`. */
export const describeRun = (
  operation: TreeOperation,
  values: number[],
  value: number,
): Pick<LogItem, 'label' | 'success'> => {
  const exists = values.includes(value);
  switch (operation) {
    case 'Insert':
      return { label: exists ? 'EXISTS' : 'INSERTED', success: !exists };
    case 'Delete':
      return { label: exists ? 'DELETED' : 'MISSING', success: exists };
    case 'Search':
      return { label: exists ? 'FOUND' : 'MISS', success: exists };
    default:
      return { label: 'TRAVERSED' };
  }
};
