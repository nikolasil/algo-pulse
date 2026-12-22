import type {
  Complexity,
  EdgeState,
  GraphData,
  GraphEdge,
  GraphScene,
  GraphStep,
  StepAction,
} from '@/hooks/algorithms/general';
import { edgeName, labelOf } from '@/structures/graphData';

export type GraphOperation = "Prim's" | 'Kruskal' | 'Topological Sort';

export const GRAPH_OPERATIONS: GraphOperation[] = [
  "Prim's",
  'Kruskal',
  'Topological Sort',
];

export const needsDirected = (operation: GraphOperation) =>
  operation === 'Topological Sort';

type Variables = GraphStep['variables'];

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

const names = (graph: GraphData, ids: number[]) =>
  ids.map((id) => labelOf(graph, id)).join(', ') || '—';

const weighted = (graph: GraphData, edges: GraphEdge[]) =>
  edges.map((e) => `${edgeName(graph, e)} ${e.weight}`).join(', ') || '—';

const states = (edges: Iterable<GraphEdge>, state: EdgeState) =>
  Object.fromEntries([...edges].map((e) => [e.id, state]));

const totalWeight = (edges: GraphEdge[]) =>
  edges.reduce((sum, e) => sum + e.weight, 0);

// --- PRIM ---
export const primTraceCode = `function prim(nodes, edges, start) {
  const inTree = new Set([start]);
  const tree = [];
  let frontier = edges.filter((e) => e.from === start || e.to === start);
  while (frontier.length > 0) {
    let best = frontier[0];
    for (const e of frontier) if (e.weight < best.weight) best = e;
    const node = inTree.has(best.from) ? best.to : best.from;
    inTree.add(node);
    tree.push(best);
    // Drop the chosen edge and any that would now close a cycle
    frontier = frontier.filter((e) => !inTree.has(e.from) || !inTree.has(e.to));
    for (const e of edges) {
      if (e.from !== node && e.to !== node) continue;
      if (!inTree.has(e.from) || !inTree.has(e.to)) frontier.push(e);
    }
  }
  return tree; // spans only what can be reached from start
}`;

export async function* prim(
  graph: GraphData,
  start: number,
): AsyncGenerator<GraphStep> {
  const { nodes, edges } = graph;
  const inTree = new Set([start]);
  const tree: GraphEdge[] = [];
  const rejected: GraphEdge[] = [];
  let frontier: GraphEdge[] = [];

  const step = (
    line: number,
    considering: GraphEdge[],
    variables: Variables = {},
    current: number | null = null,
    action?: StepAction,
  ): GraphStep => ({
    line,
    action,
    graph: {
      current,
      visited: [...inTree],
      edges: {
        ...states(considering, 'considering'),
        ...states(tree, 'accepted'),
        ...states(rejected, 'rejected'),
      },
    },
    variables: {
      frontier: weighted(graph, frontier),
      total: totalWeight(tree),
      ...variables,
    },
  });

  yield step(2, [], { start: labelOf(graph, start) }, start);
  frontier = edges.filter((e) => e.from === start || e.to === start);
  yield step(4, frontier, {}, start, 'read');

  while (frontier.length > 0) {
    let best = frontier[0];
    for (const e of frontier) if (e.weight < best.weight) best = e;
    const node = inTree.has(best.from) ? best.to : best.from;
    const picked = { best: `${edgeName(graph, best)} ${best.weight}` };
    yield step(7, [best], picked, null, 'compare');

    inTree.add(node);
    tree.push(best);
    yield step(
      10,
      frontier,
      { ...picked, node: labelOf(graph, node) },
      node,
      'move',
    );

    const closing = frontier.filter(
      (e) => e !== best && inTree.has(e.from) && inTree.has(e.to),
    );
    frontier = frontier.filter(
      (e) => !inTree.has(e.from) || !inTree.has(e.to),
    );
    rejected.push(...closing);
    yield step(
      12,
      frontier,
      {
        node: labelOf(graph, node),
        rejected: weighted(graph, closing),
      },
      node,
    );

    for (const e of edges) {
      if (e.from !== node && e.to !== node) continue;
      if (!inTree.has(e.from) || !inTree.has(e.to)) frontier.push(e);
    }
    yield step(15, frontier, { node: labelOf(graph, node) }, node, 'read');
  }

  const all = inTree.size === nodes.length;
  const total = totalWeight(tree);
  yield step(18, [], {
    status: all
      ? `spanning tree, weight ${total}`
      : `reached ${inTree.size} of ${nodes.length} nodes`,
    note: all
      ? `Minimum spanning tree found, with total weight ${total}.`
      : `The graph is disconnected: Prim's reached only ${inTree.size} of ${nodes.length} nodes from ${labelOf(graph, start)}. The tree spans that part, with weight ${total}.`,
  });
}

// --- KRUSKAL ---
export const kruskalTraceCode = `function kruskal(nodes, edges) {
  const parent = new Map(nodes.map((n) => [n.id, n.id]));
  const find = (x) => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x))); // shorten the path
      x = parent.get(x);
    }
    return x;
  };
  const sorted = [...edges].sort((a, b) => a.weight - b.weight);
  const tree = [];
  for (const edge of sorted) {
    const a = find(edge.from);
    const b = find(edge.to);
    if (a === b) continue; // same set: it would close a cycle
    parent.set(a, b);
    tree.push(edge);
  }
  return tree; // a spanning forest if the graph is disconnected
}`;

export async function* kruskal(graph: GraphData): AsyncGenerator<GraphStep> {
  const { nodes, edges } = graph;
  const parent = new Map(nodes.map((n) => [n.id, n.id]));
  const find = (id: number) => {
    let x = id;
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x) as number) as number);
      x = parent.get(x) as number;
    }
    return x;
  };
  const tree: GraphEdge[] = [];
  const rejected: GraphEdge[] = [];
  const touched = new Set<number>();

  /** Each node's set, named after its root. Reads without shortening paths. */
  const setNames = () =>
    Object.fromEntries(
      nodes.map((n) => {
        let x = n.id;
        while (parent.get(x) !== x) x = parent.get(x) as number;
        return [n.id, `set ${labelOf(graph, x)}`];
      }),
    );

  const step = (
    line: number,
    variables: Variables = {},
    considering?: GraphEdge,
    action?: StepAction,
  ): GraphStep => ({
    line,
    action,
    graph: {
      visited: [...touched],
      edges: {
        ...(considering && { [considering.id]: 'considering' as const }),
        ...states(tree, 'accepted'),
        ...states(rejected, 'rejected'),
      },
      notes: setNames(),
    },
    variables: { total: totalWeight(tree), ...variables },
  });

  yield step(2);
  const sorted = [...edges].sort((a, b) => a.weight - b.weight);
  yield step(10, { sorted: weighted(graph, sorted) });

  for (const edge of sorted) {
    const name = { edge: `${edgeName(graph, edge)} ${edge.weight}` };
    yield step(12, name, edge, 'read');
    const a = find(edge.from);
    const b = find(edge.to);
    const found = {
      ...name,
      a: `set ${labelOf(graph, a)}`,
      b: `set ${labelOf(graph, b)}`,
    };
    yield step(14, found, edge, 'read');
    yield step(15, found, edge, 'compare');
    if (a === b) {
      rejected.push(edge);
      yield step(15, { ...found, decision: 'rejected: same set' });
      continue;
    }
    parent.set(a, b);
    yield step(16, found, edge, 'move');
    tree.push(edge);
    touched.add(edge.from);
    touched.add(edge.to);
    yield step(17, { ...name, decision: 'accepted' });
  }

  const total = totalWeight(tree);
  const trees = nodes.length - tree.length;
  yield step(19, {
    status:
      trees <= 1
        ? `spanning tree, weight ${total}`
        : `forest of ${trees} trees, weight ${total}`,
    note:
      trees <= 1
        ? `Minimum spanning tree found, with total weight ${total}.`
        : `The graph is disconnected, so this is a minimum spanning forest of ${plural(trees, 'tree')}, with total weight ${total}.`,
  });
}

// --- TOPOLOGICAL SORT ---
export const topologicalTraceCode = `function topologicalSort(nodes, edges) {
  const inDegree = new Map(nodes.map((n) => [n.id, 0]));
  const out = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    out.get(e.from).push(e);
    inDegree.set(e.to, inDegree.get(e.to) + 1);
  }
  const queue = nodes.filter((n) => inDegree.get(n.id) === 0).map((n) => n.id);
  const order = [];
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    order.push(node);
    for (const e of out.get(node)) {
      inDegree.set(e.to, inDegree.get(e.to) - 1);
      if (inDegree.get(e.to) === 0) queue.push(e.to);
    }
  }
  return order.length === nodes.length ? order : null; // null: there is a cycle
}`;

export async function* topologicalSort(
  graph: GraphData,
): AsyncGenerator<GraphStep> {
  const { nodes, edges } = graph;
  const inDegree = new Map(nodes.map((n) => [n.id, 0]));
  const out = new Map(nodes.map((n) => [n.id, [] as GraphEdge[]]));
  const counted: GraphEdge[] = [];
  const order: number[] = [];
  const queue: number[] = [];
  /** How many nodes have left the front of the queue. */
  let taken = 0;

  const step = (
    line: number,
    variables: Variables = {},
    current: number | null = null,
    considering?: GraphEdge,
    action?: StepAction,
  ): GraphStep => {
    const scene: GraphScene = {
      current,
      visited: [...order],
      edges: {
        ...states(counted, 'accepted'),
        ...(considering && { [considering.id]: 'considering' as const }),
      },
      notes: Object.fromEntries(
        nodes.map((n) => [n.id, `in ${inDegree.get(n.id)}`]),
      ),
    };
    return {
      line,
      action,
      graph: scene,
      variables: {
        queue: names(graph, queue.slice(taken)),
        order: names(graph, order),
        ...variables,
      },
    };
  };

  yield step(2);
  for (const e of edges) {
    out.get(e.from)?.push(e);
    inDegree.set(e.to, (inDegree.get(e.to) as number) + 1);
    yield step(6, { edge: edgeName(graph, e) }, null, e, 'read');
  }
  queue.push(
    ...nodes.filter((n) => inDegree.get(n.id) === 0).map((n) => n.id),
  );
  yield step(8);

  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    const label = { node: labelOf(graph, node) };
    taken = head + 1;
    yield step(11, label, node, undefined, 'read');
    order.push(node);
    yield step(12, label, node, undefined, 'move');
    for (const e of out.get(node) as GraphEdge[]) {
      const edge = { ...label, edge: edgeName(graph, e) };
      inDegree.set(e.to, (inDegree.get(e.to) as number) - 1);
      counted.push(e);
      yield step(14, edge, node, e, 'move');
      if (inDegree.get(e.to) === 0) {
        queue.push(e.to);
        yield step(15, edge, node, e, 'move');
      }
    }
  }

  const stuck = nodes.filter((n) => !order.includes(n.id)).map((n) => n.id);
  yield step(18, {
    status: stuck.length ? 'cycle: no order exists' : 'order complete',
    note: stuck.length
      ? `No topological order exists: the graph has a directed cycle. ${names(graph, stuck)} never reached in-degree 0 (each is on a cycle or comes after one).`
      : `Topological order: ${names(graph, order)}.`,
  });
}

export const graphAlgorithms: Record<
  GraphOperation,
  {
    gen: (graph: GraphData, start: number) => AsyncGenerator<GraphStep>;
    algorithmTraceCode: string;
    complexity: Complexity;
    /** What a faster version than the displayed code would cost. */
    remark: string;
  }
> = {
  "Prim's": {
    gen: prim,
    algorithmTraceCode: primTraceCode,
    complexity: {
      best: 'O(V·E)',
      average: 'O(V·E)',
      worst: 'O(V·E)',
      space: 'O(V + E)',
    },
    remark:
      'This code scans a plain list for the lightest edge. With a binary heap, Prim’s takes O(E log V).',
  },
  Kruskal: {
    gen: (graph) => kruskal(graph),
    algorithmTraceCode: kruskalTraceCode,
    complexity: {
      best: 'O(E log E)',
      average: 'O(E log E)',
      worst: 'O(E log E)',
      space: 'O(V + E)',
    },
    remark: 'Sorting the edges is the largest cost.',
  },
  'Topological Sort': {
    gen: (graph) => topologicalSort(graph),
    algorithmTraceCode: topologicalTraceCode,
    complexity: {
      best: 'O(V + E)',
      average: 'O(V + E)',
      worst: 'O(V + E)',
      space: 'O(V + E)',
    },
    remark: 'Each node and each edge is handled once.',
  },
};
