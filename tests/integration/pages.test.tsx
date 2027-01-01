import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import PathfindingPage from '@/app/algorithms/pathfinding/page';
import SearchingPage from '@/app/algorithms/searching/page';
import SortingPage from '@/app/algorithms/sorting/page';

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

/** The sidebar's; small screens show a second one with the controls. */
const picker = () => screen.getAllByRole('combobox')[0];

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

const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));

const stat = (label: string) =>
  screen.getAllByText(label)[0].parentElement!.parentElement!;

/** Presses Next step until the run is over. */
const stepToEnd = async () => {
  for (let i = 0; i < 100; i++) {
    await pause(0);
    const next = screen.getByRole('button', { name: 'Next step' });
    if (next.hasAttribute('disabled')) return;
    fireEvent.click(next);
  }
  throw new Error('The run did not end');
};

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

  it('gives the next run the original data, not the sorted result', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    const original = heights();
    setSpeed(1);
    click('Start');
    await screen.findByText('SORTED', {}, LONG);
    expect(heights()).not.toEqual(original);

    fireEvent.change(picker(), { target: { value: 'Quick' } });
    expect(heights()).toEqual(original);

    click('Start');
    await waitFor(
      () => expect(screen.getAllByText('SORTED')).toHaveLength(2),
      LONG,
    );
    click('Step');
    expect(heights()).toEqual(original);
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
    expect(picker()).toHaveValue('Bubble');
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
    expect(picker()).toHaveValue('Bubble');
    expect(heights()).toEqual(before);
    expect(screen.getByRole('status')).toHaveTextContent('Comparison stopped');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the chosen algorithm in the URL', async () => {
    window.history.replaceState(null, '', '/?algo=Quick');
    render(<SortingPage />);
    await act(async () => {});
    expect(picker()).toHaveValue('Quick');

    fireEvent.change(picker(), {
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

    fireEvent.change(picker(), {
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
    expect(picker()).toHaveValue('Linear');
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
    expect(picker()).toHaveValue('Dijkstra');
  }, 20000);
});

describe('Sorting page captions and run bar', () => {
  const stepUntil = async (text: RegExp) => {
    for (let i = 0; i < 30 && !screen.queryByText(text); i++) {
      click('Next step');
      await pause(0);
    }
    expect(screen.getByText(text)).toBeInTheDocument();
  };

  it('names the operation and what the marked bar is', async () => {
    render(<SortingPage />);
    fireEvent.change(picker(), {
      target: { value: 'Insertion' },
    });
    setValues('[30, 10, 20]');
    click('Step');

    await stepUntil(/^Reading 10 · /);
    expect(chart()).toHaveAccessibleName(/key at index 1/);
    await stepUntil(/^Comparing 30 and 10 · /);
    await stepUntil(/^Moving 10 and 30 · /);
    expect(chart()).toHaveAccessibleName(/moving index 0/);
  });

  it('calls the Selection sort marker the current position', async () => {
    render(<SortingPage />);
    fireEvent.change(picker(), {
      target: { value: 'Selection' },
    });
    setValues('[30, 10, 20]');
    click('Step');
    await pause(0);
    click('Next step');
    await pause(0);
    expect(chart()).toHaveAccessibleName(/current position at index 0/);
  });

  it('ranks a comparison by the number of operations', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    click(/compare algorithms/i);
    click(/quick comparison/i);

    const dialog = await screen.findByRole('dialog', {}, LONG);
    expect(within(dialog).getAllByText(/^\d+ operations$/)).toHaveLength(11);
  }, 20000);

  it('restores the delay when a visual comparison is stopped', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    setSpeed(80);
    const slider = screen.getByRole('slider', { name: /delay/i });
    click(/compare algorithms/i);
    click(/visual comparison/i);
    expect(slider).toHaveValue('1');

    click('Stop');

    expect(slider).toHaveValue('80');
  });

  it('does not advance a paused visual comparison', async () => {
    render(<SortingPage />);
    setValues(JSON.stringify(Array.from({ length: 60 }, (_, i) => 100 - i)));
    const before = heights();
    click(/compare algorithms/i);
    click(/visual comparison/i);
    await waitFor(() => expect(heights()).not.toEqual(before), LONG);
    click('Pause');
    await pause(100);
    const held = heights();

    await pause(1000);

    expect(heights()).toEqual(held);
    expect(picker()).toHaveValue('Bubble');
    click('Stop');
  }, 20000);

  it('logs both runs stepped to the end during a long delay', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    setSpeed(1000);
    const runAndStep = async () => {
      click('Start');
      await pause(100);
      expect(stat('Time')).not.toHaveTextContent('0.00s');
      click('Pause');
      await stepToEnd();
      await pause(0);
    };

    await runAndStep();
    await runAndStep();

    expect(screen.getAllByText(/ms animated/)).toHaveLength(2);
  }, 20000);
});

describe('Small screen run bar', () => {
  it.each([
    ['Sorting', SortingPage],
    ['Searching', SearchingPage],
    ['Pathfinding', PathfindingPage],
  ])('steps through a paused %s run', async (_, Page) => {
    render(<Page />);
    click('Step');
    await pause(0);
    fireEvent.click(screen.getByRole('tab', { name: /stats/i }));

    const next = screen.getAllByRole('button', { name: 'Next step' });
    const previous = screen.getAllByRole('button', { name: 'Previous step' });
    expect(next).toHaveLength(2);
    expect(previous).toHaveLength(2);
    const view = () => document.body.innerHTML;
    const before = view();
    fireEvent.click(next[1]);
    await pause(0);
    const after = view();
    expect(after).not.toEqual(before);
    fireEvent.click(previous[1]);
    expect(view()).not.toEqual(after);
  });
});

describe('Pathfinding page grid and costs', () => {
  const cells = (state: RegExp) =>
    screen.queryAllByRole('gridcell', { name: state });
  const cell = (row: number, col: number) =>
    screen.getByRole('gridcell', {
      name: new RegExp(`^Row ${row}, column ${col},`),
    });
  const paint = (row: number, col: number) =>
    fireEvent.keyDown(cell(row, col), { key: 'Enter' });
  const resize = (cols: number) =>
    fireEvent.change(screen.getByLabelText('Grid width'), {
      target: { value: String(cols) },
    });
  /** A 5 x 9 grid with mud across the straight route. */
  const muddyGrid = () => {
    click(/^data/i);
    resize(9);
    click(/advanced/i);
    click('Mud');
    [1, 2, 3].forEach((row) => paint(row, 5));
    paint(4, 6);
  };
  const finish = () =>
    screen.findByText(/Run complete/, {}, LONG).then(() => undefined);

  it('clears a maze instead of randomizing it', () => {
    render(<PathfindingPage />);
    click(/^data/i);
    click('Maze');
    expect(cells(/wall/).length).toBeGreaterThan(0);

    click('Clear');

    expect(cells(/wall/)).toHaveLength(0);
  });

  it('leaves no search marks after Stop', async () => {
    render(<PathfindingPage />);
    setSpeed(1);
    click('Start');
    await waitFor(
      () => expect(cells(/visited/).length).toBeGreaterThan(0),
      LONG,
    );

    click('Stop');

    expect(cells(/visited|path/)).toHaveLength(0);
  });

  it('drops the marks and the time when a finished grid is painted', async () => {
    render(<PathfindingPage />);
    click(/^data/i);
    resize(5);
    setSpeed(20);
    click('Start');
    await finish();
    expect(cells(/path/).length).toBeGreaterThan(0);
    expect(stat('Time')).not.toHaveTextContent('0.00s');

    paint(1, 3);

    expect(cells(/visited|path/)).toHaveLength(0);
    expect(stat('Time')).toHaveTextContent('0.00s');
    expect(stat('Cost')).toHaveTextContent('—');
  }, 20000);

  it.each(['Dijkstra', 'A*', 'Greedy', 'BFS', 'DFS'])(
    'shows the true cost of the %s path',
    async (algorithm) => {
      render(<PathfindingPage />);
      fireEvent.change(picker(), {
        target: { value: algorithm },
      });
      muddyGrid();
      setSpeed(1);
      click('Start');
      await finish();

      const entered = cells(/path/).filter(
        (c) => !/start/.test(c.getAttribute('aria-label')!),
      );
      const cost = entered.reduce(
        (sum, c) => sum + (/mud/.test(c.getAttribute('aria-label')!) ? 5 : 1),
        0,
      );
      expect(entered.length).toBeGreaterThan(0);
      expect(stat('Cost')).toHaveTextContent(new RegExp(`Cost${cost}$`));
      expect(
        screen.getByText(new RegExp(`Cost: ${cost}$`)),
      ).toBeInTheDocument();
    },
    20000,
  );

  it('gives Dijkstra the lowest cost in a comparison on mud', async () => {
    render(<PathfindingPage />);
    muddyGrid();
    click(/compare algorithms/i);
    click(/quick comparison/i);

    const dialog = await screen.findByRole('dialog', {}, LONG);
    expect(within(dialog).getAllByText(/^\d+ cells visited$/)).toHaveLength(7);
    const costs = within(dialog)
      .getAllByText(/Cost: \d+/)
      .map((e) => Number(/Cost: (\d+)/.exec(e.textContent!)![1]));
    expect(costs).toHaveLength(7);
    const dijkstra = within(dialog).getByRole('heading', { name: 'Dijkstra' });
    const cheapest = Math.min(...costs);
    expect(dijkstra.parentElement).toHaveTextContent(`Cost: ${cheapest}`);
    expect(dijkstra.parentElement).toHaveTextContent('LOWEST COST');
    expect(Math.max(...costs)).toBeGreaterThan(cheapest);
    // The log keeps the costs too
    expect(screen.getAllByText(/· Cost: \d+/).length).toBeGreaterThan(7);
  }, 20000);
});

describe('Example inputs and explanations', () => {
  it('loads a worst case for the chosen sort and explains its steps', async () => {
    render(<SortingPage />);
    fireEvent.change(picker(), { target: { value: 'Bubble' } });
    click('Worst case');
    const shown = heights().map(parseFloat);
    expect(shown).toEqual([...shown].sort((a, b) => b - a));

    click('Step');
    expect(await screen.findByText(/^First pass:/)).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(screen.getByRole('button', { name: 'Worst case' })).toBeDisabled();
    await pause(0);
    click('Next step');
    expect(
      await screen.findByText('30 is bigger than 29, so they swap.'),
    ).toBeInTheDocument();
  });

  it('says why a sort has no best or worst case', () => {
    render(<SortingPage />);
    fireEvent.change(picker(), { target: { value: 'Merge' } });
    expect(screen.queryByRole('button', { name: /case$/ })).toBeNull();
    expect(screen.getByText(/similar amount of work/)).toBeInTheDocument();
  });

  it('sets the target of a search case', () => {
    render(<SearchingPage />);
    fireEvent.change(picker(), { target: { value: 'Binary' } });
    click('Worst case');
    expect(screen.getByLabelText('Target:')).toHaveValue(30);
    click('Best case');
    expect(screen.getByLabelText('Target:')).toHaveValue(15);
  });
});

describe('Predict the next step', () => {
  const turnOn = () =>
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Predict the next step' }),
    );

  it('stops a run at each question, keeps score and logs no time', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    fireEvent.change(picker(), { target: { value: 'Bubble' } });
    setSpeed(1);
    turnOn();
    click('Start');

    expect(
      await screen.findByText('What happens to 30 and 10?', {}, LONG),
    ).toBeInTheDocument();
    // The answer is not given away
    expect(screen.queryByText(/so they swap/)).toBeNull();
    click('They swap');
    expect(
      screen.getByText('Correct! 30 is bigger than 10, so they swap.'),
    ).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Continue' });
    expect(next).toHaveFocus();
    fireEvent.click(next);

    await screen.findByText('What happens to 30 and 20?', {}, LONG);
    expect(screen.getByRole('button', { name: 'They swap' })).toHaveFocus();
    click('They stay');
    expect(screen.getByText(/^Not quite\./)).toBeInTheDocument();
    expect(screen.getByText('Score: 1 of 2')).toBeInTheDocument();
    click('Continue');

    await screen.findByText('What happens to 10 and 20?', {}, LONG);
    click('They stay');
    click('Continue');
    await waitFor(
      () => expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled(),
      LONG,
    );
    expect(screen.getByText('Score: 2 of 3')).toBeInTheDocument();
    expect(screen.queryByText('SORTED')).toBeNull();

    click('Start');
    await screen.findByText('What happens to 30 and 10?', {}, LONG);
    expect(screen.queryByText(/^Score/)).toBeNull();
  });

  it('shows the given answer again after stepping back', async () => {
    render(<SortingPage />);
    setValues('[30, 10, 20]');
    fireEvent.change(picker(), { target: { value: 'Bubble' } });
    turnOn();
    click('Step');
    await pause(0);
    click('Next step');
    await screen.findByText('What happens to 30 and 10?');
    click('They swap');
    click('Next step');
    await screen.findByText(/moved right/);
    click('Previous step');
    expect(screen.getByText(/^Correct!/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'They swap' })).toBeNull();
  });

  it('asks where the target can be in a binary search', async () => {
    render(<SearchingPage />);
    fireEvent.change(picker(), { target: { value: 'Binary' } });
    click('Worst case');
    setSpeed(1);
    turnOn();
    click('Start');
    await screen.findByText(
      'The middle value is 15. Where can 30 be?',
      {},
      LONG,
    );
    click('On the right');
    expect(screen.getByText(/^Correct!/)).toBeInTheDocument();
  });

  it('is offered only where there are questions', () => {
    render(<SortingPage />);
    fireEvent.change(picker(), { target: { value: 'Merge' } });
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('does not stop a visual comparison', async () => {
    render(<SortingPage />);
    setValues('[3, 1, 2]');
    fireEvent.change(picker(), { target: { value: 'Bubble' } });
    turnOn();
    click(/compare algorithms/i);
    click(/^visual/i);
    await pause(1500);
    expect(screen.queryByText(/^What happens to/)).toBeNull();
    expect(screen.queryByRole('button', { name: /resume/i })).toBeNull();
    click('Stop');
  });
});
