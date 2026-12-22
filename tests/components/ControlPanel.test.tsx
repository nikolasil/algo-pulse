import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { ControlPanel } from '@/components/ControlPanel';

// Mock props
const mockProps = {
  size: 50,
  maxSize: 100,
  sizeShower: true,
  speed: 50,
  isPaused: true,
  isBenchmarking: false,
  hasGenerator: true,
  currentArray: [1, 2, 3],
  isSearch: false,
  onSizeChange: vi.fn(),
  onSpeedChange: vi.fn(),
  onStepBack: vi.fn(),
  onStepForward: vi.fn(),
  onShuffle: vi.fn(),
  onGenerate: vi.fn(),
  onGeneratePattern: vi.fn(),
  onManualUpdate: vi.fn(),
  onQuickBenchmark: vi.fn(),
  onVisualRun: vi.fn(),
  onExecute: vi.fn(),
  onStop: vi.fn(),
  onTogglePause: vi.fn(),
  onStartStepByStep: vi.fn(),
  targetValue: 42,
  viewMode: undefined,
  brush: 'Wall' as const,
  onBrushChange: vi.fn(),
  onGenerateMaze: vi.fn(),
  onTargetChange: vi.fn(),
};

const openAdvanced = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: /advanced/i }));

describe('ControlPanel', () => {
  it('should render all control buttons', () => {
    render(<ControlPanel {...mockProps} />);
    
    expect(screen.getByRole('button', { name: /resume/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /stop/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /prev/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument();
  });

  it('should handle resume button click', async () => {
    const user = userEvent.setup();
    render(<ControlPanel {...mockProps} />);
    
    const resumeButton = screen.getByRole('button', { name: /resume/i });
    await user.click(resumeButton);
    
    expect(mockProps.onTogglePause).toHaveBeenCalled();
  });

  it('should handle stop button click', async () => {
    const user = userEvent.setup();
    render(<ControlPanel {...mockProps} />);
    
    const stopButton = screen.getByRole('button', { name: /stop/i });
    await user.click(stopButton);
    
    expect(mockProps.onStop).toHaveBeenCalled();
  });

  it('should handle step forward button click', async () => {
    const user = userEvent.setup();
    render(<ControlPanel {...mockProps} />);
    
    const forwardButton = screen.getByRole('button', { name: /next/i });
    await user.click(forwardButton);
    
    expect(mockProps.onStepForward).toHaveBeenCalled();
  });

  it('should handle step backward button click', async () => {
    const user = userEvent.setup();
    render(<ControlPanel {...mockProps} />);
    
    const backwardButton = screen.getByRole('button', { name: /prev/i });
    await user.click(backwardButton);
    
    expect(mockProps.onStepBack).toHaveBeenCalled();
  });

  it('should handle delay slider changes', () => {
    render(<ControlPanel {...mockProps} />);
    
    const speedSlider = screen.getByRole('slider', { name: /delay/i });
    // Use fireEvent to change the slider value
    fireEvent.change(speedSlider, { target: { value: '75' } });
    
    expect(mockProps.onSpeedChange).toHaveBeenCalledWith(75);
  });

  it('should toggle the data section', async () => {
    const user = userEvent.setup();
    render(<ControlPanel {...mockProps} hasGenerator={false} />);

    const header = screen.getByRole('button', { name: /^data/i });
    expect(header).toHaveAttribute('aria-expanded', 'false');
    await user.click(header);

    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('button', { name: /shuffle/i }),
    ).toBeInTheDocument();
  });

  it('should run a quick benchmark from the compare menu', async () => {
    const user = userEvent.setup();
    render(<ControlPanel {...mockProps} hasGenerator={false} />);

    await openAdvanced(user);
    await user.click(screen.getByRole('button', { name: /compare/i }));
    await user.click(screen.getByRole('button', { name: /quick comparison/i }));

    expect(mockProps.onQuickBenchmark).toHaveBeenCalled();
  });

  it('should close the compare menu on Escape', async () => {
    const user = userEvent.setup();
    render(<ControlPanel {...mockProps} hasGenerator={false} />);

    await openAdvanced(user);
    const compare = screen.getByRole('button', { name: /compare/i });
    await user.click(compare);
    expect(compare).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');

    expect(compare).toHaveAttribute('aria-expanded', 'false');
    expect(compare).toHaveFocus();
  });

  it('should resync manual input when the data changes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ControlPanel {...mockProps} hasGenerator={false} currentArray={[]} />,
    );
    await openAdvanced(user);
    rerender(
      <ControlPanel
        {...mockProps}
        hasGenerator={false}
        currentArray={[4, 2]}
      />,
    );

    expect(screen.getByLabelText(/manual input/i)).toHaveValue('[4,2]');
  });

  it('should submit valid manual input', async () => {
    const user = userEvent.setup();
    render(<ControlPanel {...mockProps} hasGenerator={false} />);
    await openAdvanced(user);

    const input = screen.getByLabelText(/manual input/i);
    await user.clear(input);
    await user.type(input, '[[9,0,999]');
    await user.click(screen.getByRole('button', { name: /^set$/i }));

    expect(mockProps.onManualUpdate).toHaveBeenCalledWith('[9,0,999]');
  });

  it.each(['[]', '[1.5]', '[-1]', '[1000]', '["1"]', 'nope'])(
    'should reject manual input %s',
    async (text) => {
      const user = userEvent.setup();
      const onManualUpdate = vi.fn();
      render(
        <ControlPanel
          {...mockProps}
          hasGenerator={false}
          onManualUpdate={onManualUpdate}
        />,
      );
      await openAdvanced(user);

      fireEvent.change(screen.getByLabelText(/manual input/i), {
        target: { value: text },
      });
      await user.click(screen.getByRole('button', { name: /^set$/i }));

      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(onManualUpdate).not.toHaveBeenCalled();
    },
  );

  it('should let the target field be cleared without sending 0', async () => {
    const user = userEvent.setup();
    const onTargetChange = vi.fn();
    render(
      <ControlPanel
        {...mockProps}
        hasGenerator={false}
        isSearch={true}
        onTargetChange={onTargetChange}
      />,
    );

    const target = screen.getByLabelText(/target/i);
    await user.clear(target);

    expect(target).toHaveValue(null);
    expect(onTargetChange).not.toHaveBeenCalled();
  });

  it('should disable prev/next buttons when no generator is present', () => {
    render(<ControlPanel {...mockProps} hasGenerator={false} />);
    
    expect(screen.getByRole('button', { name: /prev/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled();
  });

  it('should show correct button states based on pause status', () => {
    // When paused (isPaused=true), shows "Resume" button
    const { rerender } = render(<ControlPanel {...mockProps} isPaused={true} />);
    expect(screen.getByRole('button', { name: /resume/i })).toBeInTheDocument();
    
    // When not paused (isPaused=false), shows "Pause" button
    rerender(<ControlPanel {...mockProps} isPaused={false} />);
    expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();
  });

  it('should display current speed value', () => {
    render(<ControlPanel {...mockProps} speed={75} />);
    
    // Speed is displayed in a span next to the slider
    const speedDisplay = screen.getByText('75ms');
    expect(speedDisplay).toBeInTheDocument();
  });

  it('should display current size value when sizeShower is true', () => {
    render(<ControlPanel {...mockProps} size={25} />);

    expect(screen.getByText('25 items')).toBeInTheDocument();
  });

  it('should handle step by step mode', async () => {
    const user = userEvent.setup();
    // Step button only appears when hasGenerator is false
    render(<ControlPanel {...mockProps} hasGenerator={false} />);
    
    const stepByStepButton = screen.getByRole('button', { name: 'Step' });
    await user.click(stepByStepButton);
    
    expect(mockProps.onStartStepByStep).toHaveBeenCalled();
  });

  it('should hide the compare menu and the Few Unique pattern on request', async () => {
    const user = userEvent.setup();
    render(
      <ControlPanel
        {...mockProps}
        hasGenerator={false}
        hideBenchmark
        hideFewUnique
      />,
    );
    await openAdvanced(user);

    expect(screen.queryByRole('button', { name: /compare/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /few unique/i })).toBeNull();
    expect(
      screen.getByRole('button', { name: /reversed/i }),
    ).toBeInTheDocument();
  });

  it('should move focus between Start and Pause', () => {
    const { rerender } = render(
      <ControlPanel {...mockProps} hasGenerator={false} />,
    );
    screen.getByRole('button', { name: /start/i }).focus();

    rerender(<ControlPanel {...mockProps} isPaused={false} />);
    expect(screen.getByRole('button', { name: /pause/i })).toHaveFocus();

    rerender(<ControlPanel {...mockProps} hasGenerator={false} />);
    expect(screen.getByRole('button', { name: /start/i })).toHaveFocus();
  });

  it('should not offer Pause between comparison runs', () => {
    render(
      <ControlPanel
        {...mockProps}
        hasGenerator={false}
        isBenchmarking
        isPaused={false}
      />,
    );

    expect(screen.getByRole('button', { name: /pause/i })).toBeDisabled();
  });

  it('should take Space and Escape from a focused slider', () => {
    const onTogglePause = vi.fn();
    const onStop = vi.fn();
    render(
      <ControlPanel
        {...mockProps}
        onTogglePause={onTogglePause}
        onStop={onStop}
      />,
    );
    const slider = screen.getByRole('slider', { name: /delay/i });

    fireEvent.keyDown(slider, { key: ' ' });
    fireEvent.keyDown(slider, { key: 'Escape' });

    expect(onTogglePause).toHaveBeenCalledTimes(1);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('should take custom size wording and hide Shuffle without a handler', async () => {
    const user = userEvent.setup();
    render(
      <ControlPanel
        {...mockProps}
        hasGenerator={false}
        onShuffle={undefined}
        itemUnit="nodes"
        sizeLabel="Tree Size"
      />,
    );
    await user.click(screen.getByRole('button', { name: /^data/i }));

    expect(screen.getByText('50 nodes')).toBeInTheDocument();
    expect(screen.getByLabelText('Tree Size')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /shuffle/i })).toBeNull();
  });

  it('should handle keyboard shortcuts but leave inputs alone', () => {
    const onStepForward = vi.fn();
    const onStop = vi.fn();
    render(
      <ControlPanel
        {...mockProps}
        onStepForward={onStepForward}
        onStop={onStop}
      />,
    );

    fireEvent.keyDown(screen.getByRole('slider', { name: /delay/i }), {
      key: 'ArrowRight',
    });
    expect(onStepForward).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onStepForward).toHaveBeenCalledTimes(1);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('should label the Random button as asked', async () => {
    const user = userEvent.setup();
    render(
      <ControlPanel
        {...mockProps}
        hasGenerator={false}
        randomLabel="Clear Grid"
      />,
    );
    await user.click(screen.getByRole('button', { name: /^data/i }));

    const button = screen.getByRole('button', { name: 'Clear Grid' });
    expect(button.querySelector('.lucide-eraser')).toBeInTheDocument();
  });

  it('should run with the typed target on Enter', () => {
    const run = vi.fn();
    const Harness = () => {
      const [target, setTarget] = useState(42);
      return (
        <ControlPanel
          {...mockProps}
          hasGenerator={false}
          isSearch
          targetValue={target}
          onTargetChange={setTarget}
          onExecute={() => run(target)}
        />
      );
    };
    render(<Harness />);
    const input = screen.getByLabelText(/target/i);

    fireEvent.change(input, { target: { value: '7' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(run).toHaveBeenCalledExactlyOnceWith(7);
  });

  it('should not run on Enter while locked', () => {
    const onExecute = vi.fn();
    render(<ControlPanel {...mockProps} isSearch onExecute={onExecute} />);

    fireEvent.keyDown(screen.getByLabelText(/target/i), { key: 'Enter' });

    expect(onExecute).not.toHaveBeenCalled();
  });

  it('should take a minimum size', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ControlPanel {...mockProps} hasGenerator={false} />,
    );
    await user.click(screen.getByRole('button', { name: /^data/i }));
    const slider = () => screen.getByRole('slider', { name: /data size/i });
    expect(slider()).toHaveAttribute('min', '5');

    rerender(
      <ControlPanel {...mockProps} hasGenerator={false} minSize={2} />,
    );

    expect(slider()).toHaveAttribute('min', '2');
  });

  it('should hide the patterns and manual input separately', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ControlPanel {...mockProps} hasGenerator={false} hidePatterns />,
    );
    await openAdvanced(user);
    expect(screen.queryByRole('button', { name: /reversed/i })).toBeNull();
    expect(screen.getByLabelText(/manual input/i)).toBeInTheDocument();

    rerender(
      <ControlPanel {...mockProps} hasGenerator={false} hideManualInput />,
    );
    expect(screen.queryByLabelText(/manual input/i)).toBeNull();
    expect(
      screen.getByRole('button', { name: /reversed/i }),
    ).toBeInTheDocument();
  });

  it('should drop the Advanced section once nothing is left in it', () => {
    const advanced = () =>
      screen.queryByRole('button', { name: /advanced/i });
    const panel = (hideBenchmark: boolean) => (
      <ControlPanel
        {...mockProps}
        hideBenchmark={hideBenchmark}
        hidePatterns
        hideManualInput
      />
    );
    const { rerender } = render(panel(false));
    expect(advanced()).toBeInTheDocument();

    rerender(panel(true));
    expect(advanced()).toBeNull();
  });

  it('should hand focus to the run bar where its own Pause is hidden', () => {
    const style = document.createElement('style');
    style.textContent = '.hidden { display: none }';
    document.head.append(style);
    const view = (running: boolean) => (
      <>
        <ControlPanel
          {...mockProps}
          hasGenerator={running}
          isPaused={false}
        />
        {running && <button data-run-pause>Bar pause</button>}
      </>
    );
    const { rerender } = render(view(false));
    screen.getByRole('button', { name: /start/i }).focus();

    rerender(view(true));

    expect(screen.getByRole('button', { name: 'Bar pause' })).toHaveFocus();
    style.remove();
  });
});

