import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WorkspacePanels } from '@/components/WorkspacePanels';

describe('WorkspacePanels run bar', () => {
  const run = {
    active: true,
    isPaused: true,
    canPause: true,
    onTogglePause: vi.fn(),
    onStop: vi.fn(),
    onStepBack: vi.fn(),
    onStepForward: vi.fn(),
  };
  const view = (canStep: boolean) => (
    <WorkspacePanels
      controls={null}
      code={null}
      stats={null}
      history={null}
      run={{ ...run, canStep }}
    >
      chart
    </WorkspacePanels>
  );

  const idle = () => (
    <WorkspacePanels
      controls={null}
      code={null}
      stats={null}
      history={null}
      run={{ ...run, active: false }}
    >
      chart
    </WorkspacePanels>
  );

  it('offers the step buttons only when stepping is possible', () => {
    // The bar is shown away from the controls tab
    const { rerender } = render(view(false));
    fireEvent.click(screen.getByRole('tab', { name: /code/i }));
    expect(screen.queryByRole('button', { name: /step/i })).toBeNull();

    rerender(view(true));
    fireEvent.click(screen.getByRole('button', { name: 'Previous step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(run.onStepBack).toHaveBeenCalledTimes(1);
    expect(run.onStepForward).toHaveBeenCalledTimes(1);
  });

  it('moves focus to the open tab when the bar disappears', () => {
    const { rerender } = render(view(false));
    const tab = screen.getByRole('tab', { name: /code/i });
    fireEvent.click(tab);
    screen.getByRole('button', { name: 'Stop' }).focus();

    rerender(idle());
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    expect(tab).toHaveFocus();
  });

  it('leaves focus alone when it was not in the bar', () => {
    const { rerender } = render(view(false));
    const tab = screen.getByRole('tab', { name: /stats/i });
    fireEvent.click(screen.getByRole('tab', { name: /code/i }));
    tab.focus();

    rerender(idle());
    expect(tab).toHaveFocus();
  });
});
