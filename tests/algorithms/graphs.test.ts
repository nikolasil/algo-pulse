import { describe, expect, it } from 'vitest';
import type {
  GraphData,
  GraphEdge,
  GraphNode,
  GraphStep,
} from '@/hooks/algorithms/general';
import { describeRun } from '@/hooks/useGraphLogic';
import {
  kruskal,
  kruskalTraceCode,
  prim,
  primTraceCode,
  topologicalSort,
  topologicalTraceCode,
} from '@/structures/graphAlgorithms';
import {
  addNode,
  connect,
  distanceToSegment,
  freeSpot,
  MAX_GRAPH_NODES,
  randomGraph,
  removeNode,
  segmentsCross,
} from '@/structures/graphData';

type Displayed<T> = (
  nodes: GraphNode[],
  edges: GraphEdge[],
  start?: number,
) => T;

const load = <T>(code: string, name: string) =>
  new Function(`${code}\nreturn ${name};`)() as Displayed<T>;

const shownPrim = load<GraphEdge[]>(primTraceCode, 'prim');
const shownKruskal = load<GraphEdge[]>(kruskalTraceCode, 'kruskal');
const shownTopological = load<number[] | null>(
  topologicalTraceCode,
  'topologicalSort',
);

/** A small seeded generator, so that failures can be repeated. */
const seeded = (seed: number) => () => {
  seed = (seed * 48271) % 2147483647;
  return (seed - 1) / 2147483646;
};

const collect = async (run: AsyncGenerator<GraphStep>, code: string) => {
  const lines = code.split('\n');
  const steps: GraphStep[] = [];
  const copies: string[] = [];
  for await (const step of run) {
    expect(lines[step.line - 1]?.trim()).toBeTruthy();
    steps.push(step);
    copies.push(JSON.stringify(step));
  }
  // No step is changed after it was yielded
  expect(steps.map((s) => JSON.stringify(s))).toEqual(copies);
  return steps;
};

const idsIn = (step: GraphStep, state: string) =>
  Object.entries(step.graph!.edges)
    .filter(([, s]) => s === state)
    .map(([id]) => Number(id))
    .sort((a, b) => a - b);

const sortedIds = (edges: GraphEdge[]) =>
  edges.map((e) => e.id).sort((a, b) => a - b);

const weightOf = (graph: GraphData, ids: number[]) =>
  ids.reduce((sum, id) => sum + graph.edges.find((e) => e.id === id)!.weight, 0);

/** Node sets joined by the edges, ignoring direction. */
const components = (graph: GraphData, edges = graph.edges) => {
  const group = new Map(graph.nodes.map((n) => [n.id, new Set([n.id])]));
  for (const e of edges) {
    const a = group.get(e.from)!;
    const b = group.get(e.to)!;
    if (a === b) continue;
    for (const id of b) {
      a.add(id);
      group.set(id, a);
    }
  }
  return new Set(group.values());
};

/** The lightest spanning forest, by trying every set of edges. */
const bruteForce = (graph: GraphData) => {
  const count = components(graph).size;
  const size = graph.nodes.length - count;
  let best = Infinity;
  const choose = (from: number, chosen: GraphEdge[]) => {
    if (chosen.length === size) {
      if (components(graph, chosen).size === count) {
        best = Math.min(
          best,
          chosen.reduce((sum, e) => sum + e.weight, 0),
        );
      }
      return;
    }
    for (let i = from; i < graph.edges.length; i++) {
      choose(i + 1, [...chosen, graph.edges[i]]);
    }
  };
  choose(0, []);
  return best;
};

/** A random graph with some edges dropped, so often disconnected. */
const thinned = (seed: number) => {
  const random = seeded(seed);
  const graph = randomGraph(4 + Math.floor(random() * 4), false, random);
  return { ...graph, edges: graph.edges.filter(() => random() > 0.25) };
};

const graphOf = (
  count: number,
  pairs: [number, number, number?][],
  directed = false,
): GraphData => ({
  nodes: Array.from({ length: count }, (_, id) => ({
    id,
    label: 'ABCDEFGHIJKL'[id],
    x: id * 9,
    y: (id % 3) * 40,
  })),
  edges: pairs.map(([from, to, weight = 1], id) => ({ id, from, to, weight })),
  directed,
});

describe('minimum spanning trees', () => {
  it('match the displayed code and brute force, step by step', async () => {
    for (let seed = 1; seed <= 150; seed++) {
      const graph = thinned(seed);
      const start = graph.nodes[seed % graph.nodes.length].id;

      const k = await collect(kruskal(graph), kruskalTraceCode);
      const accepted = idsIn(k.at(-1)!, 'accepted');
      expect(accepted).toEqual(
        sortedIds(shownKruskal(graph.nodes, graph.edges)),
      );
      expect(weightOf(graph, accepted)).toBe(bruteForce(graph));
      // Every edge ends up accepted or rejected
      expect(accepted.length + idsIn(k.at(-1)!, 'rejected').length).toBe(
        graph.edges.length,
      );

      const p = await collect(prim(graph, start), primTraceCode);
      const tree = idsIn(p.at(-1)!, 'accepted');
      expect(tree).toEqual(
        sortedIds(shownPrim(graph.nodes, graph.edges, start)),
      );
      const part = [...components(graph)].find((c) => c.has(start))!;
      expect(new Set(p.at(-1)!.graph!.visited)).toEqual(part);
      if (part.size === graph.nodes.length) {
        expect(weightOf(graph, tree)).toBe(weightOf(graph, accepted));
      }

      for (const step of p) {
        const inTree = step.graph!.visited;
        const ends = (id: number) => {
          const e = graph.edges.find((x) => x.id === id)!;
          return [e.from, e.to].filter((n) => inTree.includes(n)).length;
        };
        expect(idsIn(step, 'rejected').every((id) => ends(id) === 2)).toBe(true);
        expect(idsIn(step, 'accepted').every((id) => ends(id) === 2)).toBe(true);
        // A candidate always touches the tree
        expect(idsIn(step, 'considering').every((id) => ends(id) >= 1)).toBe(
          true,
        );
        expect(step.variables.total).toBe(
          weightOf(graph, idsIn(step, 'accepted')),
        );
      }

      for (const step of k) {
        const taken = idsIn(step, 'accepted').map(
          (id) => graph.edges.find((e) => e.id === id)!,
        );
        const sets = components(graph, taken);
        expect(taken.length).toBe(graph.nodes.length - sets.size);
        // The set names say exactly what the accepted edges have joined,
        // except in the moment between the union and the push
        if (step.line !== 16) {
          expect(new Set(Object.values(step.graph!.notes!)).size).toBe(
            sets.size,
          );
        }
        for (const id of idsIn(step, 'rejected')) {
          const e = graph.edges.find((x) => x.id === id)!;
          expect(step.graph!.notes![e.from]).toBe(step.graph!.notes![e.to]);
        }
      }
    }
  });

  it('reports a forest and a partial tree on a disconnected graph', async () => {
    const graph = graphOf(4, [
      [0, 1, 3],
      [2, 3, 5],
    ]);
    const k = await collect(kruskal(graph), kruskalTraceCode);
    expect(k.at(-1)!.variables.status).toBe('forest of 2 trees, weight 8');
    const p = await collect(prim(graph, 2), primTraceCode);
    expect(p.at(-1)!.variables.status).toBe('reached 2 of 4 nodes');
    expect(idsIn(p.at(-1)!, 'accepted')).toEqual([1]);
    expect(describeRun('Kruskal', graph, 0).label).toBe('FOREST');
    expect(describeRun("Prim's", graph, 0).label).toBe('PARTIAL');
  });

  it('handles a single edge and a node with no edges', async () => {
    const graph = graphOf(2, [[0, 1, 7]]);
    const p = await collect(prim(graph, 1), primTraceCode);
    expect(p.at(-1)!.variables.status).toBe('spanning tree, weight 7');
    const k = await collect(kruskal(graph), kruskalTraceCode);
    expect(k.at(-1)!.variables.status).toBe('spanning tree, weight 7');
    const lone = await collect(prim(graphOf(1, []), 0), primTraceCode);
    expect(lone.at(-1)!.variables.status).toBe('spanning tree, weight 0');
  });
});

describe('topological sort', () => {
  it('gives a valid order matching the displayed code', async () => {
    for (let seed = 1; seed <= 200; seed++) {
      const random = seeded(seed);
      const graph = randomGraph(4 + (seed % 9), true, random);
      // Some get a back edge, which makes a cycle
      if (seed % 3 === 0) {
        const e = graph.edges[seed % graph.edges.length];
        graph.edges.push({ id: 99, from: e.to, to: e.from, weight: 1 });
      }
      const steps = await collect(topologicalSort(graph), topologicalTraceCode);
      const order = steps.at(-1)!.graph!.visited;
      const shown = shownTopological(graph.nodes, graph.edges);
      if (seed % 3 === 0) {
        expect(shown).toBeNull();
        expect(order.length).toBeLessThan(graph.nodes.length);
        expect(steps.at(-1)!.variables.status).toBe('cycle: no order exists');
        expect(describeRun('Topological Sort', graph, 0).label).toBe('CYCLE');
      } else {
        expect(order).toEqual(shown);
        for (const e of graph.edges) {
          expect(order.indexOf(e.from)).toBeLessThan(order.indexOf(e.to));
        }
      }
      // Once built, in-degrees count the edges not yet counted off
      for (const step of steps.filter((s) => s.line >= 8 && s.line !== 14)) {
        const done = new Set(
          idsIn(step, 'accepted').concat(idsIn(step, 'considering')),
        );
        for (const n of graph.nodes) {
          const left = graph.edges.filter(
            (e) => e.to === n.id && !done.has(e.id),
          ).length;
          expect(step.graph!.notes![n.id]).toBe(`in ${left}`);
        }
      }
    }
  });
});

describe('graph data', () => {
  it('generates graphs that meet the guarantees', () => {
    let crossings = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const directed = seed % 2 === 0;
      const count = 4 + (seed % 9);
      const graph = randomGraph(count, directed, seeded(seed * 7919));
      expect(graph.nodes).toHaveLength(count);
      expect(components(graph).size).toBe(1);
      if (directed) {
        expect(shownTopological(graph.nodes, graph.edges)).not.toBeNull();
      }
      const pairs = graph.edges.map((e) => [e.from, e.to].sort().join());
      expect(new Set(pairs).size).toBe(pairs.length);
      expect(graph.edges.length).toBeLessThanOrEqual(Math.round(count * 1.5));
      for (const e of graph.edges) {
        expect(e.from).not.toBe(e.to);
        expect(Number.isInteger(e.weight)).toBe(true);
        expect(e.weight).toBeGreaterThanOrEqual(1);
        expect(e.weight).toBeLessThanOrEqual(20);
      }
      // As drawn in a 288 × 360 box, the narrowest layout
      const at = (n: GraphNode) => ({ x: n.x * 2.32, y: n.y * 2.88 });
      for (const a of graph.nodes) {
        for (const b of graph.nodes) {
          if (a.id >= b.id) continue;
          expect(
            Math.hypot(at(a).x - at(b).x, at(a).y - at(b).y),
          ).toBeGreaterThan(40);
        }
      }
      const node = (id: number) => at(graph.nodes[id]);
      for (const e of graph.edges) {
        for (const f of graph.edges) {
          if (e.id >= f.id) continue;
          if (
            segmentsCross(node(e.from), node(e.to), node(f.from), node(f.to))
          ) {
            crossings++;
          }
        }
        for (const n of graph.nodes) {
          if (n.id === e.from || n.id === e.to) continue;
          expect(
            distanceToSegment(at(n), node(e.from), node(e.to)),
          ).toBeGreaterThan(10);
        }
      }
    }
    expect(crossings).toBeLessThan(10);
  });

  it('refuses self loops, duplicates, bad weights and a 13th node', () => {
    const graph = graphOf(3, [[0, 1, 2]]);
    expect(connect(graph, 0, 0).error).toMatch(/different/);
    expect(connect(graph, 1, 0).error).toMatch(/already exists/);
    expect(connect(graph, 1, 2, 21).error).toMatch(/1 to 20/);
    expect(connect(graph, 1, 2, 2.5).error).toBeDefined();
    // Opposite directions are two edges
    const directed = { ...graph, directed: true };
    expect(connect(directed, 1, 0).graph!.edges).toHaveLength(2);
    expect(connect(directed, 0, 1).error).toMatch(/A→B already exists/);

    let full = graph;
    while (full.nodes.length < MAX_GRAPH_NODES) {
      const spot = freeSpot(full);
      full = addNode(full, spot.x, spot.y).graph!;
    }
    expect(new Set(full.nodes.map((n) => n.label)).size).toBe(12);
    expect(addNode(full, 1, 1).error).toMatch(/full/);
  });

  it('removes a node with its edges and reuses its label', () => {
    const next = removeNode(
      graphOf(3, [
        [0, 1],
        [1, 2],
        [0, 2],
      ]),
      1,
    );
    expect(next.edges.map((e) => e.id)).toEqual([2]);
    expect(addNode(next, 5, 5).graph!.nodes.at(-1)!.label).toBe('B');
  });
});
