'use client';

import type { Quiz } from '@/hooks/useQuiz';

interface Props {
  quiz: Quiz;
  disabled: boolean;
  /** Longer lists ask many questions, which the hint warns about. */
  size: number;
}

const LONG_LIST = 12;

export const QuizToggle = ({ quiz, disabled, size }: Props) =>
  quiz.isAvailable && (
    <div className="mb-4">
      <label
        className={`flex items-center gap-3 touch-target text-sm font-bold text-surface-200 ${
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
        }`}
      >
        <input
          type="checkbox"
          checked={quiz.isOn}
          disabled={disabled}
          onChange={quiz.toggle}
          className="h-5 w-5 accent-primary-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
        />
        Predict the next step
      </label>
      <p className="text-xs text-surface-400">
        The run stops at each comparison and asks what happens next.
        {quiz.isOn && size > LONG_LIST && (
          <> A smaller data size makes a shorter quiz.</>
        )}
      </p>
    </div>
  );
