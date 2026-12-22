'use client';

import { useState } from 'react';
import type { LogItem } from '@/components/TelemetryLog';
import type { GraphData } from '@/hooks/algorithms/general';
import { needsDirected } from '@/structures/graphAlgorithms';
import type { GraphOperation } from '@/structures/graphAlgorithms';
import { DEFAULT_GRAPH_NODES, randomGraph } from '@/structures/graphData';

const EMPTY = {
  undirected: { nodes: [], edges: [], directed: false } as GraphData,
  directed: { nodes: [], edges: [], directed: true } as GraphData,
};

export function useGraphLogic() {
  const [operation, setOperation] = useState<GraphOperation>("Prim's");
  const [history, setHistory] = useState<LogItem[]>([]);
  // One graph per kind, so that switching operations keeps the edits
  const [graphs, setGraphs] = useState(EMPTY);
  const [startId, setStartId] = useState(0);

  const kind = needsDirected(operation) ? 'directed' : 'undirected';
  const data = graphs[kind];
  // A deleted start node falls back to the first one left
  const start = data.nodes.some((n) => n.id === startId)
    ? startId
    : (data.nodes[0]?.id ?? 0);

  /** Replaces the graph of its own kind. */
  const setData = (next: GraphData) =>
    setGraphs((prev) => ({
      ...prev,
      [next.directed ? 'directed' : 'undirected']: next,
    }));

  /** New random graphs for both kinds, after the first render. */
  const initialize = () =>
    setGraphs({
      undirected: randomGraph(DEFAULT_GRAPH_NODES, false),
      directed: randomGraph(DEFAULT_GRAPH_NODES, true),
    });

  return {
    operation,
    setOperation,
    history,
    setHistory,
    data,
    setData,
    start,
    setStartId,
    initialize,
  };
}

/** Whether every node can be reached from `start` along undirected edges. */
const reachesAll = (graph: GraphData, start: number) => {
  const seen = new Set([start]);
  for (const id of seen) {
    for (const e of graph.edges) {
      if (e.from === id) seen.add(e.to);
      if (e.to === id) seen.add(e.from);
    }
  }
  return seen.size === graph.nodes.length;
};

const hasCycle = (graph: GraphData) => {
  const left = new Set(graph.nodes.map((n) => n.id));
  let removed = true;
  while (removed) {
    removed = false;
    for (const id of left) {
      if (!graph.edges.some((e) => e.to === id && left.has(e.from))) {
        left.delete(id);
        removed = true;
      }
    }
  }
  return left.size > 0;
};

/** The telemetry badge and outcome for a finished run. */
export const describeRun = (
  operation: GraphOperation,
  graph: GraphData,
  start: number,
): Pick<LogItem, 'label' | 'success'> => {
  if (operation === 'Topological Sort') {
    const cycle = hasCycle(graph);
    return { label: cycle ? 'CYCLE' : 'ORDERED', success: !cycle };
  }
  const first = operation === "Prim's" ? start : graph.nodes[0]?.id;
  const connected = reachesAll(graph, first);
  const partial = operation === "Prim's" ? 'PARTIAL' : 'FOREST';
  return { label: connected ? 'TREE' : partial, success: connected };
};
