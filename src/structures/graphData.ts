import type { GraphData, GraphEdge, GraphNode } from '@/hooks/algorithms/general';

/** Generation and editing of the graphs. Nothing here mutates its input. */

export const MIN_GRAPH_NODES = 4;
export const MAX_GRAPH_NODES = 12;
export const DEFAULT_GRAPH_NODES = 7;
export const MIN_WEIGHT = 1;
export const MAX_WEIGHT = 20;

const LABELS = 'ABCDEFGHIJKL';
// Nodes sit in the cells of a 4 × 3 grid, so they can never overlap
const COLUMNS = 4;
const ROWS = 3;
/** Heights count for less, as the drawing is wider than it is tall. */
const Y_SCALE = 0.8;
/** No generated edge passes closer than this to a node it does not join. */
const NODE_CLEARANCE = 9;

export type Random = () => number;
export type EditResult =
  | { graph: GraphData; error?: undefined }
  | { graph?: undefined; error: string };

interface Point {
  x: number;
  y: number;
}

const shuffle = <T>(items: T[], random: Random) => {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
};

const scaled = (p: Point) => ({ x: p.x, y: p.y * Y_SCALE });

const distance = (a: Point, b: Point) => {
  const [p, q] = [scaled(a), scaled(b)];
  return Math.hypot(p.x - q.x, p.y - q.y);
};

export const distanceToSegment = (p: Point, a: Point, b: Point) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length
    ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length))
    : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};

const side = (a: Point, b: Point, c: Point) =>
  Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

/** True when the segments cross away from their ends. */
export const segmentsCross = (a: Point, b: Point, c: Point, d: Point) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

const placeNodes = (count: number, random: Random): GraphNode[] => {
  const cells = Array.from({ length: COLUMNS * ROWS }, (_, i) => i);
  const order = shuffle(cells, random);
  // One cell of every row first, so the graph uses the whole height
  const first = Array.from({ length: ROWS }, (_, row) =>
    order.find((cell) => Math.floor(cell / COLUMNS) === row),
  ) as number[];
  const chosen = [
    ...first,
    ...order.filter((cell) => !first.includes(cell)),
  ].slice(0, count);

  const points = chosen.map((cell) => ({
    x: (cell % COLUMNS) * (100 / (COLUMNS - 1)) + (random() - 0.5) * 12,
    y: Math.floor(cell / COLUMNS) * (100 / (ROWS - 1)) + (random() - 0.5) * 18,
  }));
  const stretch = (values: number[]) => {
    const low = Math.min(...values);
    const span = Math.max(...values) - low || 1;
    return values.map((v) => Math.round((2 + ((v - low) / span) * 96) * 10) / 10);
  };
  const xs = stretch(points.map((p) => p.x));
  const ys = stretch(points.map((p) => p.y));
  // Labels run in reading order
  return xs
    .map((x, i) => ({ x, y: ys[i], row: Math.floor(chosen[i] / COLUMNS) }))
    .sort((a, b) => a.row - b.row || a.x - b.x)
    .map(({ x, y }, id) => ({ id, label: LABELS[id], x, y }));
};

/** Pairs of node ids: a spanning tree, then short edges that cross nothing. */
const connectNodes = (nodes: GraphNode[], random: Random) => {
  const pairs = nodes
    .flatMap((a) =>
      nodes
        .filter((b) => b.id > a.id)
        .map((b) => ({ a, b, length: distance(a, b) })),
    )
    .sort((p, q) => p.length - q.length);

  const chosen: [GraphNode, GraphNode][] = [];
  const group = nodes.map((n) => n.id);
  const join = (a: GraphNode, b: GraphNode) => {
    const from = group[a.id];
    group.forEach((g, i) => {
      if (g === from) group[i] = group[b.id];
    });
    chosen.push([a, b]);
  };
  const isClear = (a: GraphNode, b: GraphNode) =>
    nodes.every(
      (n) =>
        n === a ||
        n === b ||
        distanceToSegment(scaled(n), scaled(a), scaled(b)) >= NODE_CLEARANCE,
    ) && chosen.every(([c, d]) => !segmentsCross(a, b, c, d));

  for (const { a, b } of pairs) {
    if (group[a.id] !== group[b.id] && isClear(a, b)) join(a, b);
  }
  // Connectivity matters more than looks, should clearance have split it
  for (const { a, b } of pairs) {
    if (group[a.id] !== group[b.id]) join(a, b);
  }

  const target = Math.round(nodes.length * (1.3 + random() * 0.2));
  const extras = pairs
    .map((pair) => ({ ...pair, rank: pair.length * (0.8 + random() * 0.6) }))
    .sort((p, q) => p.rank - q.rank);
  for (const { a, b, length } of extras) {
    if (chosen.length >= target) break;
    const joined = chosen.some(
      ([c, d]) => (c === a && d === b) || (c === b && d === a),
    );
    if (!joined && length <= 80 && isClear(a, b)) chosen.push([a, b]);
  }
  return chosen;
};

/**
 * A random graph: connected when undirected, acyclic when directed (every edge
 * points to the right).
 */
export const randomGraph = (
  count: number,
  directed: boolean,
  random: Random = Math.random,
): GraphData => {
  const size = Math.min(
    MAX_GRAPH_NODES,
    Math.max(MIN_GRAPH_NODES, Math.round(count)),
  );
  const nodes = placeNodes(size, random);
  const edges = connectNodes(nodes, random).map(([a, b], id) => {
    const reverse = directed && (a.x > b.x || (a.x === b.x && a.id > b.id));
    return {
      id,
      from: reverse ? b.id : a.id,
      to: reverse ? a.id : b.id,
      weight: MIN_WEIGHT + Math.floor(random() * (MAX_WEIGHT - MIN_WEIGHT + 1)),
    };
  });
  return { nodes, edges, directed };
};

export const labelOf = (graph: GraphData, id: number) =>
  graph.nodes.find((n) => n.id === id)?.label ?? '?';

/** "A–B", or "A→B" in a directed graph. */
export const edgeName = (graph: GraphData, edge: GraphEdge) =>
  `${labelOf(graph, edge.from)}${graph.directed ? '→' : '–'}${labelOf(graph, edge.to)}`;

const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

export const moveNode = (
  graph: GraphData,
  id: number,
  x: number,
  y: number,
): GraphData => ({
  ...graph,
  nodes: graph.nodes.map((n) =>
    n.id === id ? { ...n, x: clampPercent(x), y: clampPercent(y) } : n,
  ),
});

/** The place farthest from every node, for adding one without a pointer. */
export const freeSpot = (graph: GraphData): Point => {
  let best = { x: 50, y: 50 };
  let bestGap = -1;
  for (let x = 10; x <= 90; x += 10) {
    for (let y = 10; y <= 90; y += 10) {
      const gap = Math.min(
        200,
        ...graph.nodes.map((n) => distance(n, { x, y })),
      );
      if (gap > bestGap) {
        best = { x, y };
        bestGap = gap;
      }
    }
  }
  return best;
};

export const addNode = (graph: GraphData, x: number, y: number): EditResult => {
  if (graph.nodes.length >= MAX_GRAPH_NODES) {
    return {
      error: `The graph is full (${MAX_GRAPH_NODES} nodes). Delete one.`,
    };
  }
  const label = [...LABELS].find(
    (l) => !graph.nodes.some((n) => n.label === l),
  ) as string;
  const id = Math.max(-1, ...graph.nodes.map((n) => n.id)) + 1;
  const node = { id, label, x: clampPercent(x), y: clampPercent(y) };
  return { graph: { ...graph, nodes: [...graph.nodes, node] } };
};

/** Why `from` and `to` cannot be joined, or null if they can. */
export const connectError = (graph: GraphData, from: number, to: number) => {
  if (from === to) return 'An edge needs two different nodes.';
  const exists = graph.edges.some(
    (e) =>
      (e.from === from && e.to === to) ||
      (!graph.directed && e.from === to && e.to === from),
  );
  if (!exists) return null;
  const name = edgeName(graph, { id: -1, from, to, weight: 0 });
  return `The edge ${name} already exists.`;
};

export const isValidWeight = (weight: number) =>
  Number.isInteger(weight) && weight >= MIN_WEIGHT && weight <= MAX_WEIGHT;

export const connect = (
  graph: GraphData,
  from: number,
  to: number,
  weight = MIN_WEIGHT,
): EditResult => {
  const error = connectError(graph, from, to);
  if (error) return { error };
  if (!isValidWeight(weight)) {
    return {
      error: `Enter a whole number from ${MIN_WEIGHT} to ${MAX_WEIGHT}.`,
    };
  }
  const id = Math.max(-1, ...graph.edges.map((e) => e.id)) + 1;
  return {
    graph: { ...graph, edges: [...graph.edges, { id, from, to, weight }] },
  };
};

export const removeNode = (graph: GraphData, id: number): GraphData => ({
  ...graph,
  nodes: graph.nodes.filter((n) => n.id !== id),
  edges: graph.edges.filter((e) => e.from !== id && e.to !== id),
});

export const removeEdge = (graph: GraphData, id: number): GraphData => ({
  ...graph,
  edges: graph.edges.filter((e) => e.id !== id),
});
