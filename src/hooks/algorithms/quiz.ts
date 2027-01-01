import type { ShownStep } from './explain';
import type { SearchAlgorithmType } from './searchingAlgorithms';
import type { SortingAlgorithmType } from './sortingAlgorithms';

export interface Question {
  text: string;
  options: string[];
  /** One of `options`. */
  answer: string;
}

type AlgorithmName = SortingAlgorithmType | SearchAlgorithmType;

const ask = (text: string, options: string[], answer: number): Question => ({
  text,
  options,
  answer: options[answer],
});

/** What happens after a comparison. Null for every other step. */
const QUESTIONS: Partial<
  Record<AlgorithmName, (step: ShownStep) => Question | null>
> = {
  Bubble: ({ line, variables, array }) => {
    if (line !== 6) return null;
    const left = array[Number(variables.j)];
    const right = array[Number(variables.j) + 1];
    return ask(
      `What happens to ${left} and ${right}?`,
      ['They swap', 'They stay'],
      left > right ? 0 : 1,
    );
  },
  Insertion: ({ line, variables, array }) => {
    if (line !== 6) return null;
    const { key } = variables;
    const left = array[Number(variables.j)];
    return ask(
      `Does ${left} move right to make room for ${key}?`,
      ['Yes, it moves', 'No, it stays'],
      left > Number(key) ? 0 : 1,
    );
  },
  Quick: ({ line, variables, array }) => {
    if (line !== 6) return null;
    const value = array[Number(variables.i)];
    return ask(
      `The pivot is ${variables.pivotValue}. Which part does ${value} belong to?`,
      ['Left part', 'Right part'],
      value < Number(variables.pivotValue) ? 0 : 1,
    );
  },
  Binary: ({ line, variables, target }) => {
    if (line !== 5 || variables.found || target === undefined) return null;
    const value = Number(variables.val);
    return ask(
      `The middle value is ${value}. Where can ${target} be?`,
      ['On the left', 'Right here', 'On the right'],
      value === target ? 1 : value < target ? 2 : 0,
    );
  },
};

export const hasQuiz = (algorithm: AlgorithmName) =>
  QUESTIONS[algorithm] !== undefined;

export const getQuestion = (algorithm: AlgorithmName, step: ShownStep) =>
  QUESTIONS[algorithm]?.(step) ?? null;
