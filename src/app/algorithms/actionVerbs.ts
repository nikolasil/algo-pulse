import type { StepAction } from '@/hooks/algorithms/general';

/** How a chart caption names the step's operation. */
export const ACTION_VERBS: Record<StepAction, string> = {
  compare: 'Comparing',
  move: 'Moving',
  read: 'Reading',
};
