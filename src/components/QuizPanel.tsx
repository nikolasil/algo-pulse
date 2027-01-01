'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Quiz } from '@/hooks/useQuiz';

interface Props {
  quiz: Quiz;
  /** Why the step happens. Hidden while its question is open. */
  explanation: string | null;
  onContinue: () => void;
}

const BUTTON =
  'rounded-lg px-4 text-sm font-bold touch-target transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400';

/** Keeps its height, so that the page does not jump between steps. */
export const QuizPanel = ({ quiz, explanation, onContinue }: Props) => {
  const { question, answer, asked, correct } = quiz;
  const buttonsRef = useRef<HTMLDivElement>(null);
  /** Set when the pressed button is about to be replaced. */
  const moveFocusRef = useRef(false);

  // The buttons replace each other, so focus is moved by hand
  useLayoutEffect(() => {
    if (!moveFocusRef.current) return;
    const next = buttonsRef.current?.querySelector('button');
    // None while the run moves on to its next question
    if (!next) return;
    moveFocusRef.current = false;
    next.focus({ preventScroll: true });
  }, [question?.text, answer]);

  // A run that stops at a question out of view would seem to hang
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (question?.text) panelRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [question?.text]);

  const text =
    question && !answer
      ? question.text
      : [
          answer &&
            (answer.correct
              ? 'Correct!'
              : `Not quite. The answer is "${question?.answer}".`),
          explanation,
        ]
          .filter(Boolean)
          .join(' ');

  return (
    <div
      ref={panelRef}
      // On small screens, keeps the chart in view and clears the run bar
      className="mt-3 flex min-h-36 scroll-mt-88 scroll-mb-24 flex-col items-center gap-2 text-center lg:scroll-my-4"
    >
      <p
        // The steps between two questions pass too fast to be read out
        aria-live={question ? 'polite' : 'off'}
        className="min-h-10 text-sm text-surface-200"
      >
        {text}
      </p>
      <div
        ref={buttonsRef}
        role="group"
        aria-label="Your answer"
        className="flex min-h-11 flex-wrap justify-center gap-2"
      >
        {question &&
          (answer ? (
            <button
              key="continue"
              type="button"
              onClick={() => {
                moveFocusRef.current = true;
                onContinue();
              }}
              className={`${BUTTON} bg-primary-500 text-surface-950 hover:bg-primary-400`}
            >
              Continue
            </button>
          ) : (
            question.options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  moveFocusRef.current = true;
                  quiz.choose(option);
                }}
                className={`${BUTTON} border border-surface-700 bg-surface-800 text-surface-200 hover:bg-surface-700`}
              >
                {option}
              </button>
            ))
          ))}
      </div>
      {asked > 0 && (
        <p className="text-xs text-surface-400">
          Score: {correct} of {asked}
        </p>
      )}
    </div>
  );
};
