import { describe, expect, it } from 'vitest';
import type { AllStepTypes } from '@/hooks/algorithms/general';
import { getQuestion } from '@/hooks/algorithms/quiz';
import type { Question } from '@/hooks/algorithms/quiz';
import { binarySearch } from '@/hooks/algorithms/searchingAlgorithms';
import {
  bubbleSort,
  insertionSort,
  quickSort,
} from '@/hooks/algorithms/sortingAlgorithms';
import { makeInput } from '@/hooks/measure';

type Name = Parameters<typeof getQuestion>[0];

/** Each question's answer, with the line of the step that follows it. */
const quizRun = async (
  name: Name,
  steps: AsyncGenerator<AllStepTypes>,
  start: number[],
  target?: number,
) => {
  let array = start;
  const shown: {
    line: number;
    question: Question | null;
    isComparison: boolean;
  }[] = [];
  for await (const step of steps) {
    if ('array' in step && step.array) array = step.array;
    const { line = 0, variables } = step;
    const question = getQuestion(name, { line, variables, array, target });
    const isComparison = 'action' in step && step.action === 'compare';
    shown.push({ line, question, isComparison });
  }
  return shown.flatMap(({ question, isComparison }, i) => {
    // Every comparison is asked about, and nothing else
    expect(question !== null).toBe(isComparison);
    if (!question) return [];
    expect(question.text).not.toMatch(/undefined|NaN/);
    return [{ answer: question.answer, next: shown[i + 1].line }];
  });
};

const INPUTS = [
  makeInput(12, 'random'),
  makeInput(12, 'sorted'),
  makeInput(12, 'reversed'),
  [3, 1, 3, 2, 1],
];

describe('quiz answers match what the algorithm does next', () => {
  it.each([
    ['Bubble', bubbleSort, 'They swap'],
    ['Insertion', insertionSort, 'Yes, it moves'],
    ['Quick', quickSort, 'Left part'],
  ] as const)('%s', async (name, gen, change) => {
    for (const input of INPUTS) {
      const run = await quizRun(name, gen({ array: [...input] }), input);
      expect(run.length).toBeGreaterThan(0);
      // Line 7 is the change in all three
      for (const { answer, next } of run) {
        expect(answer === change).toBe(next === 7);
      }
    }
  });

  it('Binary', async () => {
    const array = makeInput(12, 'sorted');
    const lines = { 'Right here': 5, 'On the right': 6, 'On the left': 7 };
    for (let target = 0; target <= 13; target++) {
      const steps = binarySearch({ array, target });
      for (const { answer, next } of await quizRun('Binary', steps, array, target)) {
        expect(lines[answer as keyof typeof lines]).toBe(next);
      }
    }
  });
});
