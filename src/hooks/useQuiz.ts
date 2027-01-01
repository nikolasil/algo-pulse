'use client';

import { useState } from 'react';
import type { ShownStep } from './algorithms/explain';
import { getQuestion, hasQuiz } from './algorithms/quiz';
import type { SearchAlgorithmType } from './algorithms/searchingAlgorithms';
import type { SortingAlgorithmType } from './algorithms/sortingAlgorithms';

interface Answer {
  choice: string;
  correct: boolean;
}

/** Asks what happens next at every comparison of a paused run. */
export const useQuiz = (
  algorithm: SortingAlgorithmType | SearchAlgorithmType,
  step: ShownStep,
  { isPaused, isBenchmarking }: { isPaused: boolean; isBenchmarking: boolean },
) => {
  const [isOn, setIsOn] = useState(false);
  // Keyed by the step's `variables`: that object is the same one when the
  // step is shown again, so going back shows the answer that was given
  const [answers, setAnswers] = useState<ReadonlyMap<object, Answer>>(
    new Map(),
  );

  const isAvailable = hasQuiz(algorithm);
  const isActive = isOn && isAvailable && !isBenchmarking;
  const question =
    isActive && isPaused ? getQuestion(algorithm, step) : null;
  const given = [...answers.values()];

  return {
    isAvailable,
    isOn,
    isActive,
    question,
    answer: question ? answers.get(step.variables) : undefined,
    asked: given.length,
    correct: given.filter((a) => a.correct).length,
    toggle: () => {
      setIsOn(!isOn);
      setAnswers(new Map());
    },
    reset: () => setAnswers(new Map()),
    /** Only the first answer to a question counts. */
    choose: (choice: string) => {
      if (!question || answers.has(step.variables)) return;
      setAnswers(
        new Map(answers).set(step.variables, {
          choice,
          correct: choice === question.answer,
        }),
      );
    },
    /** For `runSimulation`: a run stops at each question. */
    pauseAt: isActive
      ? (next: Pick<ShownStep, 'line' | 'variables'> & { array?: number[] }) =>
          getQuestion(algorithm, {
            ...next,
            array: next.array ?? [],
            target: step.target,
          }) !== null
      : undefined,
  };
};

export type Quiz = ReturnType<typeof useQuiz>;
