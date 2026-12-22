import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GraphVisualizer } from '@/components/vizualizer/GraphVisualizer';
import type { GraphData, GraphScene } from '@/hooks/algorithms/general';

const GRAPH: GraphData = {
  directed: false,
  nodes: [
    { id: 0, label: 'A', x: 0, y: 0 },
    { id: 1, label: 'B', x: 100, y: 0 },
    { id: 2, label: 'C', x: 50, y: 100 },
  ],
  edges: [{ id: 0, from: 0, to: 1, weight: 4 }],
};

const onNotice = vi.fn();
let latest = GRAPH;

const Harness = ({
  initial = GRAPH,
  editable = true,
  scene,
}: {
  initial?: GraphData;
  editable?: boolean;
  scene?: GraphScene;
}) => {
  const [graph, setGraph] = useState(initial);
  return (
    <GraphVisualizer
      graph={graph}
      scene={scene}
      operation={initial.directed ? 'Topological Sort' : 'Kruskal'}
      editable={editable}
      onChange={(next) => {
        latest = next;
        setGraph(next);
      }}
      onNotice={onNotice}
    />
  );
};

const button = (name: string | RegExp) =>
  screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const key = (name: string | RegExp, value: string) =>
  fireEvent.keyDown(button(name), { key: value });
const drawing = () => screen.getByRole('group', { name: /graph/i });
const edges = () => screen.queryAllByTestId('graph-edge');

/** Gives the drawing the size it assumes, so that pointers have positions. */
const measure = () => {
  drawing().getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 560, height: 400 }) as DOMRect;
};

describe('GraphVisualizer', () => {
  it('summarises the graph and the state of a run', () => {
    render(
      <Harness
        editable={false}
        scene={{
          visited: [0, 1],
          edges: { 0: 'accepted' },
          notes: { 0: 'set B', 1: 'set B' },
        }}
      />,
    );
    expect(drawing()).toHaveAccessibleName(
      /Undirected graph with 3 nodes and 1 edge.*Visited: A, B.*Accepted: A–B/,
    );
    expect(screen.getAllByText('set B')).toHaveLength(2);
    expect(edges()[0]).toHaveAttribute('data-state', 'accepted');
    // Locked: no node buttons, and the modes are disabled
    expect(screen.queryByRole('button', { name: /Node A/ })).toBeNull();
    expect(button('Delete')).toBeDisabled();
  });

  it('moves a node with the arrow keys', () => {
    render(<Harness />);
    key('Node A', 'ArrowRight');
    key('Node A', 'ArrowDown');
    expect(latest.nodes[0]).toMatchObject({ x: 4, y: 4 });
    key('Node A', 'ArrowUp');
    key('Node A', 'ArrowUp');
    expect(latest.nodes[0].y).toBe(0);
  });

  it('drags a node, holding the page still only while doing so', () => {
    render(<Harness />);
    measure();
    const swipe = () => {
      const event = new Event('touchmove', {
        bubbles: true,
        cancelable: true,
      });
      drawing().dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(swipe()).toBe(false);
    // Node A is drawn at (28, 36)
    fireEvent.pointerDown(button('Node A'), {
      clientX: 28,
      clientY: 36,
      pointerId: 1,
      button: 0,
    });
    expect(swipe()).toBe(true);
    fireEvent.pointerMove(drawing(), {
      clientX: 280,
      clientY: 200,
      pointerId: 1,
    });
    expect(latest.nodes[0].x).toBeCloseTo(50);
    expect(latest.nodes[0].y).toBeCloseTo(50);
    fireEvent.pointerUp(drawing(), { pointerId: 1 });
    expect(swipe()).toBe(false);
  });

  it('adds nodes by pointer and by keyboard', () => {
    render(<Harness />);
    click('Add node');
    measure();
    const space = button('Add a node in empty space');
    fireEvent.click(space, { detail: 1, clientX: 30, clientY: 40 });
    expect(onNotice).toHaveBeenLastCalledWith(
      expect.stringMatching(/Too close/),
    );
    fireEvent.click(space, { detail: 1, clientX: 280, clientY: 200 });
    expect(latest.nodes).toHaveLength(4);
    expect(latest.nodes[3]).toMatchObject({ label: 'D', x: 50, y: 50 });
    fireEvent.keyDown(space, { key: 'Enter' });
    expect(latest.nodes).toHaveLength(5);
  });

  it('connects two nodes with a typed weight and refuses bad edges', () => {
    render(<Harness />);
    click('Connect');
    click('Node A');
    click('Node B');
    expect(onNotice).toHaveBeenLastCalledWith('The edge A–B already exists.');
    click('Node C');
    click('Node C');
    expect(onNotice).toHaveBeenLastCalledWith(
      'An edge needs two different nodes.',
    );

    key('Node A', ' ');
    key('Node C', 'Enter');
    const input = screen.getByLabelText('Weight of A–C');
    fireEvent.change(input, { target: { value: '30' } });
    click('Add edge');
    expect(edges()).toHaveLength(1);
    fireEvent.change(input, { target: { value: '9' } });
    click('Add edge');
    expect(latest.edges[1]).toMatchObject({ from: 0, to: 2, weight: 9 });
    expect(button('Connect')).toHaveFocus();
  });

  it('cancels a half-made edge with Escape', () => {
    render(<Harness />);
    click('Connect');
    click('Node A');
    expect(button('Node A')).toHaveAttribute('aria-pressed', 'true');
    key('Node A', 'Escape');
    expect(button('Node A')).toHaveAttribute('aria-pressed', 'false');
  });

  it('allows a directed cycle without asking for weights', () => {
    render(<Harness initial={{ ...GRAPH, directed: true }} />);
    click('Connect');
    click('Node B');
    click('Node A');
    expect(latest.edges).toHaveLength(2);
    expect(screen.queryByRole('spinbutton')).toBeNull();
    expect(screen.queryAllByTestId('graph-weight')).toHaveLength(0);
  });

  it('deletes edges and nodes', () => {
    render(<Harness />);
    click('Delete');
    key('Delete edge A–B, weight 4', 'Enter');
    expect(edges()).toHaveLength(0);
    click('Delete Node A');
    expect(latest.nodes.map((n) => n.label)).toEqual(['B', 'C']);
    expect(button('Delete')).toHaveFocus();
  });
});
