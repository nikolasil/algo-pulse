interface Props {
  text: string | null;
  /** Read out by screen readers. Only while stepping: a run is too fast. */
  announce: boolean;
}

/** Keeps its height, so that the page does not jump between steps. */
export const StepExplanation = ({ text, announce }: Props) => (
  <p
    aria-live={announce ? 'polite' : 'off'}
    className="mt-3 min-h-10 text-center text-sm text-surface-200"
  >
    {text}
  </p>
);
