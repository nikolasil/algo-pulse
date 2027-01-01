import { describe, expect, it } from 'vitest';
import { explainStep } from '@/hooks/algorithms/explain';
import type { AllStepTypes } from '@/hooks/algorithms/general';
import {
  binarySearch,
  linearSearch,
} from '@/hooks/algorithms/searchingAlgorithms';
import {
  bubbleSort,
  insertionSort,
  quickSort,
} from '@/hooks/algorithms/sortingAlgorithms';
import { makeInput } from '@/hooks/measure';

type Name = Parameters<typeof explainStep>[0];

/** Every step's explanation, with the values shown at that step. */
const explainRun = async (
  name: Name,
  steps: AsyncGenerator<AllStepTypes>,
  start: number[],
  target?: number,
) => {
  let array = start;
  const texts: { line: number; text: string | null }[] = [];
  for await (const step of steps) {
    if ('array' in step && step.array) array = step.array;
    const { line = 0, variables } = step;
    const action = 'action' in step ? step.action : undefined;
    const text = explainStep(name, { line, action, variables, array, target });
    texts.push({ line, text });
  }
  return texts;
};

const SORTS = {
  Bubble: bubbleSort,
  Insertion: insertionSort,
  Quick: quickSort,
};
const INPUTS = [
  makeInput(12, 'random'),
  makeInput(12, 'sorted'),
  makeInput(12, 'reversed'),
  [3, 1, 3, 2, 1],
  [5, 5],
];

describe('explanations', () => {
  it.each(Object.entries(SORTS))(
    'explains every step of %s with real values',
    async (name, gen) => {
      for (const input of INPUTS) {
        const start = [...input];
        const run = await explainRun(
          name as Name,
          gen({ array: [...input] }),
          start,
        );
        for (const { text } of run) {
          expect(text).toBeTruthy();
          expect(text).not.toMatch(/undefined|NaN/);
        }
      }
    },
  );

  it.each([
    ['Bubble', bubbleSort, 6, 7, /so they swap/],
    ['Insertion', insertionSort, 6, 7, /make room/],
    ['Quick', quickSort, 6, 7, /goes to the left part/],
  ] as const)(
    'announces a change in %s exactly when one follows',
    async (name, gen, compareLine, changeLine, promise) => {
      for (const input of INPUTS) {
        const run = await explainRun(name, gen({ array: [...input] }), input);
        run.forEach(({ line, text }, i) => {
          if (line !== compareLine) return;
          expect(promise.test(text!)).toBe(run[i + 1].line === changeLine);
        });
      }
    },
  );

  it.each([
    ['Linear', linearSearch],
    ['Binary', binarySearch],
  ] as const)('explains every step of %s', async (name, gen) => {
    const array = makeInput(12, 'sorted');
    for (const target of [0, 1, 6, 12, 13]) {
      const run = await explainRun(name, gen({ array, target }), array, target);
      for (const { text } of run) {
        expect(text).toBeTruthy();
        expect(text).not.toMatch(/undefined|NaN/);
      }
      const last = run[run.length - 1].text;
      if (array.includes(target)) expect(last).toMatch(/is the target/);
      else expect(last).toMatch(/not in the list/);
    }
  });

  it('points to the half that is kept', async () => {
    const array = makeInput(7, 'sorted');
    const run = await explainRun(
      'Binary',
      binarySearch({ array, target: 6 }),
      array,
      6,
    );
    expect(run.map(({ text }) => text)).toContain(
      '4 is smaller than 6, so the target can only be on the right.',
    );
    expect(run.map(({ text }) => text)).toContain(
      '4 is too small, so it and everything on its left are dropped.',
    );
  });

  it('says nothing when idle or for other algorithms', () => {
    const idle = { line: 0, variables: {}, array: [1, 2] };
    expect(explainStep('Bubble', idle)).toBeNull();
    expect(explainStep('Heap', { ...idle, line: 3 })).toBeNull();
  });
});
