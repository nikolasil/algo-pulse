import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import PathfindingPage from '@/app/algorithms/pathfinding/page';
import SearchingPage from '@/app/algorithms/searching/page';
import SortingPage from '@/app/algorithms/sorting/page';

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const setSpeed = (ms: number) =>
  fireEvent.change(screen.getByRole('slider', { name: /delay/i }), {
    target: { value: String(ms) },
  });

const setValues = (values: string) => {
  click(/advanced/i);
  const input = screen.getByLabelText('Manual Input');
  fireEvent.change(input, { target: { value: values } });
  fireEvent.submit(input.closest('form')!);
};

const chart = () => screen.getByRole('img', { name: /bar chart/i });

const bars = () =>
  screen.getAllByTestId('visualizer-bar').map((bar) => bar.textContent);

const heights = () =>
  screen.getAllByTestId('visualizer-bar').map((bar) => bar.style.height);

const LONG = { timeout: 10000 };

beforeEach(() => window.history.replaceState(null, '', '/'));

describe('Sorting page', () => {
  it('sorts the array and logs the finished run once', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    setSpeed(1);
    click('Start');

    expect(await screen.findByText('SORTED', {}, LONG)).toBeInTheDocument();
    expect(screen.getAllByText('SORTED')).toHaveLength(1);
    const [a, b, c] = heights().map(parseFloat);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
  });

  it('resets the time when the data changes', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    setSpeed(20);
    click('Start');
    await screen.findByText('SORTED', {}, LONG);
    const time = () =>
      screen.getAllByText('Time')[0].parentElement!.parentElement!;
    expect(time()).not.toHaveTextContent('0.00s');

    click(/^data/i);
    click('Random');

    expect(time()).toHaveTextContent('0.00s');
  });

  it('restores the starting array on Stop and logs nothing', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    const before = heights();
    setSpeed(1000);
    click('Step');
    for (let i = 0; i < 3; i++) {
      await act(() => new Promise((r) => setTimeout(r, 0)));
      click('Next step');
    }
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(heights()).not.toEqual(before);

    click('Stop');

    expect(heights()).toEqual(before);
    expect(screen.queryByText('SORTED')).not.toBeInTheDocument();
  });

  it('benchmarks every algorithm and restores the selection', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    click(/compare algorithms/i);
    click(/quick comparison/i);

    const dialog = await screen.findByRole('dialog', {}, LONG);
    expect(within(dialog).getAllByText('Counting').length).toBeGreaterThan(0);
    expect(screen.getByRole('combobox')).toHaveValue('Bubble');
  }, 20000);

  it('pauses, resumes and runs to completion', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    setSpeed(50);
    click('Start');
    click('Pause');
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(screen.queryByText('SORTED')).not.toBeInTheDocument();

    setSpeed(1);
    click('Resume');

    expect(await screen.findByText('SORTED', {}, LONG)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Sorting complete');
  });

  it('stops a visual comparison and restores the page', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    const before = heights();
    click(/compare algorithms/i);
    click(/visual comparison/i);
    // Paused before the first run starts, which must not override it
    click('Pause');
    await act(() => new Promise((r) => setTimeout(r, 900)));
    expect(screen.getByRole('button', { name: 'Resume' })).toBeInTheDocument();
    expect(heights()).toEqual(before);

    click('Stop');

    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('Bubble');
    expect(heights()).toEqual(before);
    expect(screen.getByRole('status')).toHaveTextContent('Comparison stopped');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the chosen algorithm in the URL', async () => {
    window.history.replaceState(null, '', '/?algo=Quick');
    render(<SortingPage />);
    await act(async () => {});
    expect(screen.getByRole('combobox')).toHaveValue('Quick');

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'Heap' },
    });
    expect(window.location.search).toBe('?algo=Heap');
  });

  it('keeps the control panel mounted when another tab is shown', () => {
    render(<SortingPage />);
    click(/advanced/i);
    fireEvent.click(screen.getByRole('tab', { name: /stats/i }));

    expect(screen.getByLabelText('Manual Input')).toBeInTheDocument();
  });
});

describe('Searching page', () => {
  it('shows no result first, then searches sorted data', async () => {
    render(<SearchingPage />);
    setValues('[50, 10, 40, 20]');
    fireEvent.change(screen.getByLabelText('Target:'), {
      target: { value: '40' },
    });
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'Binary' },
    });
    expect(screen.getByText(/needs sorted data/i)).toBeInTheDocument();
    expect(chart()).toHaveAccessibleName(/4 values from 10 to 50/);
    setSpeed(1);
    click('Start');

    expect(await screen.findByText('FOUND', {}, LONG)).toBeInTheDocument();
    expect(screen.getAllByText('FOUND: 2').length).toBeGreaterThan(0);
    expect(bars()).toHaveLength(4);
  });
});

describe('Searching page comparison', () => {
  it('runs a quick comparison over every algorithm', async () => {
    render(<SearchingPage />);
    setValues('[50, 10, 40, 20]');
    fireEvent.change(screen.getByLabelText('Target:'), {
      target: { value: '40' },
    });
    click(/compare algorithms/i);
    click(/quick comparison/i);

    const dialog = await screen.findByRole('dialog', {}, LONG);
    expect(within(dialog).getAllByText('FOUND')).toHaveLength(5);
    expect(screen.getByRole('combobox')).toHaveValue('Linear');
  }, 20000);
});

describe('Pathfinding page', () => {
  const paint = (row: number, col: number) =>
    fireEvent.keyDown(
      screen.getByRole('gridcell', {
        name: new RegExp(`^Row ${row}, column ${col},`),
      }),
      { key: 'Enter' },
    );

  it('starts with an odd-sized grid', () => {
    render(<PathfindingPage />);
    expect(screen.getAllByRole('gridcell')).toHaveLength(11 * 21);
  });

  it('reports a walled-off end as No path', async () => {
    render(<PathfindingPage />);
    click(/^data/i);
    fireEvent.change(screen.getByLabelText('Grid width'), {
      target: { value: '5' },
    });
    expect(screen.getAllByRole('gridcell')).toHaveLength(3 * 5);
    [1, 2, 3].forEach((row) => paint(row, 3));
    setSpeed(1);
    click('Start');

    expect(await screen.findByText(/No path:/, {}, LONG)).toBeInTheDocument();
    expect(screen.getByText('MISS')).toBeInTheDocument();
  });

  it('finds a path through a generated maze in every algorithm', async () => {
    render(<PathfindingPage />);
    click(/^data/i);
    click('Maze');
    click(/advanced/i);
    click(/compare algorithms/i);
    click(/quick comparison/i);

    const dialog = await screen.findByRole('dialog', {}, LONG);
    expect(within(dialog).getAllByText('FOUND')).toHaveLength(7);
    expect(within(dialog).queryByText('MISS')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('Dijkstra');
  }, 20000);
});
