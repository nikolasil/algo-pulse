import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TreeTraversalPage from '@/app/structures/trees/page';

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const setSpeed = (ms: number) =>
  fireEvent.change(screen.getByRole('slider', { name: /delay|speed/i }), {
    target: { value: String(ms) },
  });

const setTree = (values: string) => {
  click(/advanced/i);
  const input = screen.getByLabelText('Manual Input');
  fireEvent.change(input, { target: { value: values } });
  fireEvent.submit(input.closest('form')!);
};

const setTarget = (value: number) =>
  fireEvent.change(screen.getByLabelText('Target:'), {
    target: { value: String(value) },
  });

const tree = () => screen.getByRole('img', { name: /binary search tree/i });

const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

const LONG = { timeout: 10000 };

describe('Trees page', () => {
  it('starts with a random tree of 15 nodes', () => {
    render(<TreeTraversalPage />);
    expect(screen.getAllByTestId('tree-node')).toHaveLength(15);
  });

  it('dedupes manual input and lists it in preorder', () => {
    render(<TreeTraversalPage />);
    setTree('[2, 3, 1, 2]');
    expect(tree()).toHaveAccessibleName(/3 nodes.*Preorder: 2, 1, 3/);
    expect(screen.getByLabelText('Manual Input')).toHaveValue('[2,1,3]');
  });

  it('inserts, logs the run and then deletes down to an empty tree', async () => {
    render(<TreeTraversalPage />);
    setTree('[5]');
    setSpeed(1);
    setTarget(8);
    click('Start');
    expect(await screen.findByText('INSERTED', {}, LONG)).toBeInTheDocument();
    expect(tree()).toHaveAccessibleName(/Preorder: 5, 8/);

    click('Delete');
    setTarget(5);
    click('Start');
    expect(await screen.findByText('DELETED', {}, LONG)).toBeInTheDocument();

    setTarget(8);
    click('Start');
    await screen.findByRole('img', { name: /empty/i }, LONG);
  }, 20000);

  it('says so when the inserted value is already in the tree', async () => {
    render(<TreeTraversalPage />);
    setTree('[5]');
    setSpeed(1);
    setTarget(5);
    click('Start');
    expect(
      await screen.findByText('Result: 5 is already in the tree', {}, LONG),
    ).toBeInTheDocument();
    expect(screen.getByText('Already in the tree')).toBeInTheDocument();
    expect(screen.queryByText('Inserted')).not.toBeInTheDocument();
  });

  it('prints a traversal', async () => {
    render(<TreeTraversalPage />);
    setTree('[2, 3, 1]');
    setSpeed(1);
    click('Post-order');
    click('Start');
    expect(
      await screen.findByText('Output: 1, 3, 2', {}, LONG),
    ).toBeInTheDocument();
    expect(await screen.findByText('TRAVERSED', {}, LONG)).toBeInTheDocument();
  });

  it('steps back and restores the starting tree on Stop', async () => {
    render(<TreeTraversalPage />);
    setTree('[5]');
    setTarget(8);
    click('Step');
    for (let i = 0; i < 3; i++) {
      await flush();
      click('Next step');
    }
    await flush();
    expect(tree()).toHaveAccessibleName(/2 nodes/);

    click('Previous step');
    expect(tree()).toHaveAccessibleName(/1 node,/);
    click('Next step');
    await flush();
    click('Stop');

    expect(tree()).toHaveAccessibleName(/1 node,/);
    expect(screen.queryByText('INSERTED')).not.toBeInTheDocument();
  });

  it('picks a new target after a run finished by stepping', async () => {
    render(<TreeTraversalPage />);
    setTree('[5]');
    setTarget(8);
    click('Step');
    for (let i = 0; i < 10; i++) {
      await flush();
      const next = screen.getByRole('button', { name: 'Next step' });
      if (!next.hasAttribute('disabled')) fireEvent.click(next);
    }
    expect(tree()).toHaveAccessibleName(/Preorder: 5, 8/);
    expect(screen.getByText(/Run complete. inserted 8/)).toBeInTheDocument();
    // The browser blurs the input when a button is clicked
    fireEvent.blur(screen.getByLabelText('Target:'));
    expect(screen.getByLabelText('Target:')).not.toHaveValue(8);
  });

  it('announces a stopped run', async () => {
    render(<TreeTraversalPage />);
    setTree('[5]');
    click('Step');
    await flush();
    click('Stop');
    expect(screen.getByText('Run stopped.')).toHaveAttribute('role', 'status');
  });

  it('refuses to grow past 31 nodes', () => {
    render(<TreeTraversalPage />);
    setTree(JSON.stringify(Array.from({ length: 40 }, (_, i) => i)));
    expect(screen.getAllByTestId('tree-node')).toHaveLength(31);
    setTarget(500);
    click('Start');
    expect(screen.getByText(/tree is full/)).toBeInTheDocument();
  });

  it('names the legend after the operation', () => {
    render(<TreeTraversalPage />);
    expect(screen.getByText('Inserted')).toBeInTheDocument();
    expect(screen.getByText('Comparing')).toBeInTheDocument();
    click('In-order');
    expect(screen.getByText('Current')).toBeInTheDocument();
    expect(screen.getByText('Found')).toBeInTheDocument();
    expect(screen.queryByText('Comparing')).not.toBeInTheDocument();
  });

  it('picks a new target after stepping from the small screen run bar', async () => {
    render(<TreeTraversalPage />);
    setTree('[5]');
    setTarget(8);
    click('Step');
    await flush();
    fireEvent.click(screen.getByRole('tab', { name: /stats/i }));
    for (let i = 0; i < 10; i++) {
      await flush();
      // The run bar's button comes after the control panel's, and goes away
      const next = screen.getAllByRole('button', { name: 'Next step' });
      if (next.length === 2) fireEvent.click(next[1]);
    }
    expect(screen.getByText(/Run complete. inserted 8/)).toBeInTheDocument();
    fireEvent.blur(screen.getByLabelText('Target:'));
    expect(screen.getByLabelText('Target:')).not.toHaveValue(8);
  });
});
