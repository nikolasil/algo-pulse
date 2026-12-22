import { fireEvent, render, screen } from '@testing-library/react';
import Highlighter from 'react-syntax-highlighter/dist/esm/prism-light';
import { describe, expect, it, vi } from 'vitest';
import { CodeViewer } from '@/components/CodeViewer';
import type { SortingAlgoData } from '@/hooks/useSortingLogic';

const data = (code: string) =>
  ({ algorithmTraceCode: code }) as SortingAlgoData;

const active = () =>
  Array.from(document.querySelectorAll('.trace-active'), (line) =>
    line.textContent?.trim(),
  );

describe('CodeViewer', () => {
  const view = (code: string, activeLine: number) => (
    <CodeViewer data={data(code)} activeLine={activeLine} variables={{}} />
  );

  it('highlights only the active line', () => {
    const { rerender } = render(view('one\ntwo\nthree', 2));
    expect(active()).toEqual(['two']);

    rerender(view('one\ntwo\nthree', 3));
    expect(active()).toEqual(['three']);

    rerender(view('one\ntwo\nthree', 0));
    expect(active()).toEqual([]);
  });

  it('does not re-tokenize the source on a new step', () => {
    const { rerender } = render(view('one\ntwo', 1));
    vi.mocked(Highlighter).mockClear();

    rerender(view('one\ntwo', 2));

    expect(Highlighter).not.toHaveBeenCalled();
  });

  it('re-applies the highlight to new code and a reopened section', () => {
    const { rerender } = render(view('one\ntwo', 2));
    rerender(view('uno\ndos', 2));
    expect(active()).toEqual(['dos']);

    const header = screen.getByRole('button', { name: /source trace/i });
    fireEvent.click(header);
    fireEvent.click(header);
    expect(active()).toEqual(['dos']);
  });
});
