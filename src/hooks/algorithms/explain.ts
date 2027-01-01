import type { StepAction } from './general';
import type { SearchAlgorithmType } from './searchingAlgorithms';
import type { SortingAlgorithmType } from './sortingAlgorithms';

export interface ShownStep {
  /** The trace code line; 0 when nothing runs. */
  line: number;
  action?: StepAction;
  variables: Record<string, number | string | boolean | undefined>;
  /** The values on screen, so after the step's own change. */
  array: number[];
  /** Searches only. */
  target?: number;
}

type Explain = (step: ShownStep) => string | null;
/** One text per trace code line. Lines that explain themselves are left out. */
type Explanations = Record<number, Explain>;

const count = (n: number) => `${n} ${n === 1 ? 'value' : 'values'}`;

const bubble: Explanations = {
  3: ({ variables }) => {
    const pass = Number(variables.i);
    return pass === 0
      ? 'First pass: the biggest value will be carried to the end.'
      : `Pass ${pass + 1}: the last ${count(pass)} ${pass === 1 ? 'is' : 'are'} already in place.`;
  },
  6: ({ variables, array }) => {
    const left = array[Number(variables.j)];
    const right = array[Number(variables.j) + 1];
    if (left > right) return `${left} is bigger than ${right}, so they swap.`;
    return left === right
      ? `${left} and ${right} are equal, so they stay.`
      : `${left} is smaller than ${right}, so they stay.`;
  },
  7: ({ variables, array }) => {
    const j = Number(variables.j);
    return `${array[j + 1]} moved right, past ${array[j]}.`;
  },
  11: ({ variables }) => {
    if (!variables.swapped) {
      return 'Nothing was swapped in this pass, so the list is sorted.';
    }
    return Number(variables.i) === Number(variables.n) - 2
      ? 'Only the smallest value is left, so the list is sorted.'
      : 'Something was swapped, so another pass is needed.';
  },
};

const insertion: Explanations = {
  3: ({ variables }) =>
    `The first ${count(Number(variables.i))} ${variables.i === 1 ? 'is' : 'are'} sorted. Take the next one.`,
  4: ({ variables }) =>
    `Find the place for ${variables.key} among the sorted values on its left.`,
  6: ({ variables, array }) => {
    const { key } = variables;
    const left = array[Number(variables.j)];
    return left > Number(key)
      ? `${left} is bigger than ${key}, so it moves right to make room.`
      : `${left} is not bigger than ${key}, so ${key} belongs right after it.`;
  },
  7: ({ variables, array }) => {
    const j = Number(variables.j);
    return j === 0
      ? `${array[1]} moved right. ${variables.key} reached the start.`
      : `${array[j + 1]} moved right. Check the next value on the left.`;
  },
  10: ({ variables }) =>
    `${variables.key} is in place. The first ${Number(variables.i) + 1} values are sorted.`,
};

const quick: Explanations = {
  2: ({ variables }) => {
    const size = Number(variables.end) - Number(variables.start) + 1;
    if (size <= 0) return 'This side is empty, so there is nothing to sort.';
    return size === 1
      ? 'A single value is always sorted.'
      : `Sort this part of ${size} values.`;
  },
  3: ({ variables, array }) =>
    `Take the last value, ${array[Number(variables.end)]}, as the pivot.`,
  6: ({ variables, array }) => {
    const value = array[Number(variables.i)];
    const { pivotValue } = variables;
    return value < Number(pivotValue)
      ? `${value} is smaller than the pivot ${pivotValue}, so it goes to the left part.`
      : `${value} is not smaller than the pivot ${pivotValue}, so it stays on the right.`;
  },
  7: ({ action, variables, array }) => {
    const value = array[Number(variables.pivotIndex)];
    return action === 'move'
      ? `${value} moved to the left part.`
      : `${value} is already in the left part, so nothing moves.`;
  },
  11: ({ variables }) =>
    `The pivot ${variables.pivotValue} is in its final place: smaller values on its left, the rest on its right.`,
  12: () => 'Now sort the left part in the same way.',
  13: () => 'Now sort the right part in the same way.',
};

const linear: Explanations = {
  3: ({ variables }) => {
    if (variables.found) return 'This is the target.';
    const { current, target } = variables;
    return current === target
      ? `${current} is the target.`
      : `${current} is not ${target}, so keep looking.`;
  },
  5: () => 'Every value was checked, so the target is not in the list.',
};

const binary: Explanations = {
  2: ({ variables }) =>
    `The list is sorted. Start with all ${count(Number(variables.high) + 1)}.`,
  4: ({ variables }) => {
    const left = Number(variables.high) - Number(variables.low) + 1;
    return left === 1
      ? 'Only one value is left to check.'
      : `Check the middle of the ${left} values that are left.`;
  },
  5: ({ variables, target }) => {
    if (variables.found) return 'The middle value is the target.';
    const value = Number(variables.val);
    if (target === undefined) return null;
    if (value === target) return `${value} is the target.`;
    return value < target
      ? `${value} is smaller than ${target}, so the target can only be on the right.`
      : `${value} is bigger than ${target}, so the target can only be on the left.`;
  },
  6: ({ variables, array }) =>
    `${array[Number(variables.mid)]} is too small, so it and everything on its left are dropped.`,
  7: ({ variables, array }) =>
    `${array[Number(variables.mid)]} is too big, so it and everything on its right are dropped.`,
  9: () => 'Nothing is left to check, so the target is not in the list.',
};

const EXPLANATIONS: Partial<
  Record<SortingAlgorithmType | SearchAlgorithmType, Explanations>
> = {
  Bubble: bubble,
  Insertion: insertion,
  Quick: quick,
  Linear: linear,
  Binary: binary,
};

/** Whether the algorithm's steps are explained. */
export const hasExplanations = (
  algorithm: SortingAlgorithmType | SearchAlgorithmType,
) => EXPLANATIONS[algorithm] !== undefined;

/** Why the step happens, in plain words. */
export const explainStep = (
  algorithm: SortingAlgorithmType | SearchAlgorithmType,
  step: ShownStep,
): string | null => EXPLANATIONS[algorithm]?.[step.line]?.(step) ?? null;
