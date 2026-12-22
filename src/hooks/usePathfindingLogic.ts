'use client';

import { useState, useCallback, useEffect } from 'react';
import {
  dijkstra,
  aStar,
  greedyBestFirst,
  dijkstraTraceCode,
  aStarTraceCode,
  greedyTraceCode,
  bfs,
  bfsTraceCode,
  createPathfindingNode,
  PathfindingNode,
  dfs,
  dfsTraceCode,
  PathfindingHeuristicType,
  PathfindingAlgorithmType,
  PathfindingComplexities,
  PathfindingInput,
  PathfindingStep,
  PathfindingOptions,
  pathfindingAlgorithms,
  pathfindingHeuristics,
} from '@/hooks/algorithms/pathfindingAlgorithms';
import { RawBenchmarkData } from '@/components/BenchmarkModal';
import { LogItem } from '@/components/TelemetryLog';
import { Complexity } from './algorithms/general';

export function usePathfindingLogic() {
  const [algorithm, setAlgorithm] =
    useState<PathfindingAlgorithmType>('Dijkstra');
  const [heuristic, setHeuristic] =
    useState<PathfindingHeuristicType>('Manhattan');
  const [brush, setBrush] = useState<'Wall' | 'Mud'>('Wall');
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [history, setHistory] = useState<LogItem[]>([]);
  const [benchmarkResults, setBenchmarkResults] = useState<RawBenchmarkData[]>(
    [],
  );

  // The choice is kept in the URL, so it survives a reload and can be shared
  useEffect(() => {
    // Deferred: the server render cannot know the URL
    queueMicrotask(() => {
      const params = new URLSearchParams(window.location.search);
      const savedAlgo = pathfindingAlgorithms.find(
        (a) => a === params.get('algo'),
      );
      const savedHeuristic = pathfindingHeuristics.find(
        (h) => h === params.get('h'),
      );
      if (savedAlgo) setAlgorithm(savedAlgo);
      if (savedHeuristic) setHeuristic(savedHeuristic);
    });
  }, []);

  const writeParam = useCallback((key: 'algo' | 'h', value: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(key, value);
    window.history.replaceState(null, '', url);
  }, []);

  // Choices made by the user. Benchmarks use the plain setters.
  const selectAlgorithm = useCallback(
    (next: PathfindingAlgorithmType) => {
      setAlgorithm(next);
      writeParam('algo', next);
    },
    [writeParam],
  );
  const selectHeuristic = useCallback(
    (next: PathfindingHeuristicType) => {
      setHeuristic(next);
      writeParam('h', next);
    },
    [writeParam],
  );

  const getAlgoData = useCallback((type: PathfindingAlgorithmType) => {
    return createAlgoData(type);
  }, []);

  return {
    algorithm,
    setAlgorithm,
    selectAlgorithm,
    heuristic,
    setHeuristic,
    selectHeuristic,
    brush,
    setBrush,
    isBenchmarking,
    setIsBenchmarking,
    benchmarkResults,
    setBenchmarkResults,
    history,
    setHistory,
    getAlgoData,
  };
}

export type PathfindingAlgoData<
  T extends PathfindingOptions = PathfindingOptions,
> = {
  gen: (input: PathfindingInput<T>) => AsyncGenerator<PathfindingStep>;
  algorithmTraceCode: string;
  complexity: Complexity;
};

export function createAlgoData(
  type: PathfindingAlgorithmType,
):
  | PathfindingAlgoData<{ heuristic: PathfindingHeuristicType }>
  | PathfindingAlgoData<PathfindingOptions> {
  switch (type) {
    case 'A*':
      return {
        gen: aStar,
        algorithmTraceCode: aStarTraceCode,
        complexity: PathfindingComplexities['A*'],
      };
    case 'Greedy':
      return {
        gen: greedyBestFirst,
        algorithmTraceCode: greedyTraceCode,
        complexity: PathfindingComplexities.Greedy,
      };
    case 'BFS':
      return {
        gen: bfs,
        algorithmTraceCode: bfsTraceCode,
        complexity: PathfindingComplexities.BFS,
      };
    case 'DFS':
      return {
        gen: dfs,
        algorithmTraceCode: dfsTraceCode,
        complexity: PathfindingComplexities.DFS,
      };
    default:
      return {
        gen: dijkstra,
        algorithmTraceCode: dijkstraTraceCode,
        complexity: PathfindingComplexities.Dijkstra,
      };
  }
}

export interface GridSize {
  rows: number;
  cols: number;
}

export const getEndpoints = ({ rows, cols }: GridSize) => ({
  startPos: { row: 1, col: 1 },
  endPos: { row: rows - 2, col: cols - 2 },
});

export const createGrid = ({ rows, cols }: GridSize) =>
  Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => createPathfindingNode(r, c)),
  );

/** A copy with the walls and mud kept and all search state cleared. */
export const resetGrid = (grid: PathfindingNode[][]) =>
  grid.map((row) =>
    row.map((node) => ({
      ...createPathfindingNode(node.row, node.col),
      isWall: node.isWall,
      isMud: node.isMud,
    })),
  );

/**
 * Depth-first maze carved in steps of two from (1,1). Both sizes must be odd,
 * otherwise the end cell lies on the closed lattice and cannot be reached.
 */
export const createMaze = (size: GridSize) => {
  const { rows, cols } = size;
  const grid = createGrid(size);
  grid.flat().forEach((node) => (node.isWall = true));

  const stack: [number, number][] = [[1, 1]];
  grid[1][1].isWall = false;

  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const neighbors = [
      [0, 2],
      [0, -2],
      [2, 0],
      [-2, 0],
    ]
      .map(([dr, dc]) => [r + dr, c + dc])
      .filter(
        ([nr, nc]) =>
          nr > 0 &&
          nr < rows - 1 &&
          nc > 0 &&
          nc < cols - 1 &&
          grid[nr][nc].isWall,
      );

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const [nr, nc] = neighbors[Math.floor(Math.random() * neighbors.length)];
    grid[nr][nc].isWall = false;
    grid[(r + nr) / 2][(c + nc) / 2].isWall = false;
    stack.push([nr, nc]);
  }

  return grid;
};

/** A generator over its own clean copy of `grid`. */
export const createSearchRun = (
  algorithm: PathfindingAlgorithmType,
  heuristic: PathfindingHeuristicType,
  grid: PathfindingNode[][],
) => {
  const copy = resetGrid(grid);
  const { startPos, endPos } = getEndpoints({
    rows: copy.length,
    cols: copy[0].length,
  });
  const data = createAlgoData(algorithm) as PathfindingAlgoData<{
    heuristic: PathfindingHeuristicType;
  }>;

  return data.gen({
    grid: copy,
    startNode: copy[startPos.row][startPos.col],
    endNode: copy[endPos.row][endPos.col],
    options: { heuristic },
  });
};
