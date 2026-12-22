import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import GraphTheoryPage from '@/app/structures/graphs/page';

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const setSpeed = (ms: number) =>
  fireEvent.change(screen.getByRole('slider', { name: /delay|speed/i }), {
    target: { value: String(ms) },
  });

const drawing = () => screen.getByRole('group', { name: /graph/i });
const nodes = () => screen.queryAllByTestId('graph-node');
const edges = () => screen.queryAllByTestId('graph-edge');
const accepted = () =>
  edges().filter((e) => e.getAttribute('data-state') === 'accepted');

const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

const LONG = { timeout: 15000 };

describe('Graphs page', () => {
  it('starts with a connected graph of 7 nodes', () => {
    render(<GraphTheoryPage />);
    expect(nodes()).toHaveLength(7);
    expect(edges().length).toBeGreaterThanOrEqual(6);
    expect(screen.getByLabelText('Legend')).toBeInTheDocument();
  });

  it.each(["Prim's", 'Kruskal'])(
    'runs %s to a spanning tree and logs it',
    async (operation) => {
      render(<GraphTheoryPage />);
      setSpeed(1);
      click(operation);
      click('Start');
      expect(await screen.findByText('TREE', {}, LONG)).toBeInTheDocument();
      expect(accepted()).toHaveLength(6);
      expect(screen.getByText(/Run complete. Minimum/)).toBeInTheDocument();
    },
    20000,
  );

  it('orders the directed graph and keeps each graph when switching', async () => {
    render(<GraphTheoryPage />);
    const before = drawing().getAttribute('aria-label');
    click('Delete');
    click('Delete Node G');
    click('Topological Sort');
    expect(nodes()).toHaveLength(7);
    expect(drawing()).toHaveAccessibleName(/^Directed graph/);
    setSpeed(1);
    click('Start');
    expect(await screen.findByText('ORDERED', {}, LONG)).toBeInTheDocument();
    click("Prim's");
    expect(nodes()).toHaveLength(6);
    expect(drawing().getAttribute('aria-label')).not.toBe(before);
  }, 20000);

  it('reports a directed cycle made by the user', async () => {
    render(<GraphTheoryPage />);
    click('Topological Sort');
    const first = drawing()
      .querySelector('[data-testid="graph-edge"] path')!
      .getAttribute('d');
    expect(first).toBeTruthy();
    // Join every node to and from the others until there is a cycle
    click('Connect');
    for (const from of 'ABCDEFG') {
      for (const to of 'ABCDEFG') {
        if (from === to) continue;
        click(`Node ${from}`);
        click(`Node ${to}`);
      }
    }
    expect(edges()).toHaveLength(42);
    setSpeed(1);
    click('Step');
    for (let i = 0; i < 80; i++) {
      await flush();
      const next = screen.getByRole('button', { name: 'Next step' });
      if (!next.hasAttribute('disabled')) fireEvent.click(next);
    }
    expect(
      screen.getAllByText(/No topological order exists/).length,
    ).toBeGreaterThan(0);
  }, 20000);

  it('locks editing during a run, steps back and clears on Stop', async () => {
    render(<GraphTheoryPage />);
    click('Kruskal');
    click('Step');
    await flush();
    expect(screen.getByRole('button', { name: 'Connect' })).toBeDisabled();
    for (let i = 0; i < 3; i++) {
      click('Next step');
      await flush();
    }
    expect(drawing()).toHaveAccessibleName(/Considering/);
    click('Previous step');
    click('Stop');
    expect(drawing()).not.toHaveAccessibleName(/Considering/);
    expect(screen.getByText('Run stopped.')).toHaveAttribute('role', 'status');
    expect(screen.getByRole('button', { name: 'Connect' })).toBeEnabled();
  });

  it('clears a finished run when the graph is edited', async () => {
    render(<GraphTheoryPage />);
    setSpeed(1);
    click('Start');
    await screen.findByText('TREE', {}, LONG);
    expect(accepted().length).toBeGreaterThan(0);
    fireEvent.keyDown(screen.getByRole('button', { name: /^Node A/ }), {
      key: 'ArrowRight',
    });
    expect(accepted()).toHaveLength(0);
    expect(screen.queryByText(/Run complete/)).not.toBeInTheDocument();
  }, 20000);

  it('does not start a run with Space on a node', () => {
    render(<GraphTheoryPage />);
    const node = screen.getByRole('button', { name: 'Node A' });
    node.focus();
    fireEvent.keyDown(node, { key: ' ' });
    expect(screen.queryByRole('button', { name: /pause|resume/i })).toBeNull();
  });

  it("starts Prim's from the chosen node", async () => {
    render(<GraphTheoryPage />);
    fireEvent.change(screen.getByLabelText('Start node'), {
      target: { value: '3' },
    });
    click('Step');
    await flush();
    expect(drawing()).toHaveAccessibleName(/Current node: D/);
    expect(screen.getByLabelText('Start node')).toBeDisabled();
    click('Stop');
    click('Kruskal');
    expect(screen.queryByLabelText('Start node')).toBeNull();
  });

  it('shows the note under the graph, not with the variables', async () => {
    render(<GraphTheoryPage />);
    setSpeed(1);
    click('Start');
    await screen.findByText('TREE', {}, LONG);
    // Once under the graph and once in the announcement
    expect(screen.getAllByText(/Minimum spanning tree/i)).toHaveLength(2);
    expect(screen.queryAllByText(/^note:?$/)).toHaveLength(0);
  }, 20000);

  it('changes size, and refuses to run on an empty graph', () => {
    render(<GraphTheoryPage />);
    click(/^data/i);
    fireEvent.change(screen.getByLabelText('Graph Size'), {
      target: { value: '12' },
    });
    expect(nodes()).toHaveLength(12);
    click('Delete');
    for (const label of 'ABCDEFGHIJKL') click(`Delete Node ${label}`);
    click('Start');
    expect(screen.getByText(/graph is empty. Add/)).toBeInTheDocument();
  });
});
