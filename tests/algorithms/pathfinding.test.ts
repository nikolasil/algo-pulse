import { describe, it, expect } from 'vitest';
import { 
  dijkstra, aStar, bfs, dfs, greedyBestFirst, 
  createPathfindingNode, PathfindingNode,
  PathfindingStep, PathfindingHeuristicType,
  dijkstraTraceCode, aStarTraceCode, greedyTraceCode, bfsTraceCode, dfsTraceCode, PathfindingComplexities
} from '@/hooks/algorithms/pathfindingAlgorithms';

const marksPath = (step: PathfindingStep, row: number, col: number) =>
  step.cells?.some((c) => c.row === row && c.col === col && c.isPath) ?? false;

describe('Pathfinding Algorithms', () => {
  const createTestGrid = (width: number, height: number) => {
    const grid: PathfindingNode[][] = [];
    for (let i = 0; i < height; i++) {
      const row: PathfindingNode[] = [];
      for (let j = 0; j < width; j++) {
        row.push(createPathfindingNode(i, j));
      }
      grid.push(row);
    }
    return grid;
  };

  describe('dijkstra', () => {
    it('should find shortest path in simple grid', async () => {
      const grid = createTestGrid(5, 5);
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      let pathFound = false;
      
      for await (const step of dijkstra({ grid, startNode, endNode, options: {} })) {
        if (marksPath(step, 4, 4)) {
          pathFound = true;
          break;
        }
      }
      
      expect(pathFound).toBe(true);
    });

    it('should handle walls correctly', async () => {
      const grid = createTestGrid(5, 5);
      // Create a wall barrier
      for (let j = 0; j < 5; j++) {
        grid[2][j].isWall = true;
      }
      
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      let pathFound = false;
      
      for await (const step of dijkstra({ grid, startNode, endNode, options: {} })) {
        if (marksPath(step, 4, 4)) {
          pathFound = true;
          break;
        }
      }
      
      expect(pathFound).toBe(false); // Path should be blocked
    });

    it('should handle mud terrain correctly', async () => {
      const grid = createTestGrid(5, 5);
      // Create mud in the path
      grid[1][1].isMud = true;
      grid[2][2].isMud = true;
      
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      const variables = [];
      
      for await (const step of dijkstra({ grid, startNode, endNode, options: {} })) {
        if (step.variables) {
          variables.push(step.variables);
        }
      }
      
      expect(variables.length).toBeGreaterThan(0);
    });
  });

  describe('aStar', () => {
    it('should find shortest path with Manhattan heuristic', async () => {
      const grid = createTestGrid(5, 5);
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      let pathFound = false;
      
      for await (const step of aStar({ 
        grid, 
        startNode, 
        endNode, 
        options: { heuristic: 'Manhattan' } 
      })) {
        if (marksPath(step, 4, 4)) {
          pathFound = true;
          break;
        }
      }
      
      expect(pathFound).toBe(true);
    });

    it('should handle Euclidean heuristic', async () => {
      const grid = createTestGrid(5, 5);
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      let pathFound = false;
      
      for await (const step of aStar({ 
        grid, 
        startNode, 
        endNode, 
        options: { heuristic: 'Euclidean' } 
      })) {
        if (marksPath(step, 4, 4)) {
          pathFound = true;
          break;
        }
      }
      
      expect(pathFound).toBe(true);
    });
  });

  describe('bfs', () => {
    it('should find path in simple grid', async () => {
      const grid = createTestGrid(5, 5);
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      let pathFound = false;
      
      for await (const step of bfs({ grid, startNode, endNode, options: {} })) {
        if (marksPath(step, 4, 4)) {
          pathFound = true;
          break;
        }
      }
      
      expect(pathFound).toBe(true);
    });

    it('should respect BFS queue behavior', async () => {
      const grid = createTestGrid(3, 3);
      const startNode = grid[0][0];
      const endNode = grid[2][2];
      
      const variables = [];
      
      for await (const step of bfs({ grid, startNode, endNode, options: {} })) {
        if (step.variables) {
          variables.push(step.variables);
        }
      }
      
      // Should track queue size
      const hasQueueSize = variables.some(v => 'queueSize' in v);
      expect(hasQueueSize).toBe(true);
    });
  });

  describe('dfs', () => {
    it('should explore grid deeply', async () => {
      const grid = createTestGrid(5, 5);
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      const variables = [];
      
      for await (const step of dfs({ grid, startNode, endNode, options: {} })) {
        if (step.variables) {
          variables.push(step.variables);
        }
      }
      
      // Should track stack size
      const hasStackSize = variables.some(v => 'stackSize' in v);
      expect(hasStackSize).toBe(true);
    });
  });

  describe('greedyBestFirst', () => {
    it('should find path using heuristic', async () => {
      const grid = createTestGrid(5, 5);
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      let pathFound = false;
      
      for await (const step of greedyBestFirst({ 
        grid, 
        startNode, 
        endNode, 
        options: { heuristic: 'Manhattan' } 
      })) {
        if (marksPath(step, 4, 4)) {
          pathFound = true;
          break;
        }
      }
      
      expect(pathFound).toBe(true);
    });

    it('should track heuristic scores', async () => {
      const grid = createTestGrid(5, 5);
      const startNode = grid[0][0];
      const endNode = grid[4][4];
      
      const variables = [];
      
      for await (const step of greedyBestFirst({ 
        grid, 
        startNode, 
        endNode, 
        options: { heuristic: 'Manhattan' } 
      })) {
        if (step.variables) {
          variables.push(step.variables);
        }
      }
      
      // Should track hScore
      const hasHScore = variables.some(v => 'hScore' in v);
      expect(hasHScore).toBe(true);
    });
  });
});

describe('Pathfinding step contract', () => {
  type Grid = PathfindingNode[][];

  const makeGrid = (size: number): Grid =>
    Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => createPathfindingNode(r, c)),
    );

  const runners = [
    { name: 'Dijkstra', gen: dijkstra, code: dijkstraTraceCode },
    { name: 'A*', gen: aStar, code: aStarTraceCode },
    { name: 'Greedy', gen: greedyBestFirst, code: greedyTraceCode },
    { name: 'BFS', gen: bfs, code: bfsTraceCode },
    { name: 'DFS', gen: dfs, code: dfsTraceCode },
  ] as const;

  const run = async (
    gen: (typeof runners)[number]['gen'],
    grid: Grid,
    heuristic: PathfindingHeuristicType = 'Manhattan',
  ) => {
    const steps: PathfindingStep[] = [];
    const size = grid.length;
    for await (const step of gen({
      grid,
      startNode: grid[0][0],
      endNode: grid[size - 1][size - 1],
      options: { heuristic },
    })) {
      steps.push(step);
    }
    return steps;
  };

  const enclosedStart = () => {
    const grid = makeGrid(10);
    grid[0][1].isWall = true;
    grid[1][0].isWall = true;
    return grid;
  };

  // Expected trace-code text for each kind of step, keyed by a variable it carries
  const expectedSource: Record<string, [string, RegExp][]> = {
    Dijkstra: [
      ['sorting', /sortNodesByDistance/],
      ['dist', /unvisited\.shift/],
      ['status', /isVisited = true/],
      ['updated', /updateNeighbors/],
      ['pathLength', /return getPath/],
    ],
    'A*': [
      ['fScore', /getLowestTotalCost/],
      ['gScore', /isVisited = true/],
      ['neighborsAdded', /updateAStarNeighbors/],
      ['pathLength', /return getPath/],
    ],
    Greedy: [
      ['hScore', /getLowestHeuristic/],
      ['status', /isVisited = true/],
      ['neighborsAdded', /updateGreedyNeighbors/],
      ['pathLength', /return getPath/],
    ],
    BFS: [
      ['queueSize', /queue\.shift/],
      ['status', /curr\.visited = true/],
      ['neighborsEnqueued', /for \(const neighbor/],
      ['pathLength', /return backtrace/],
    ],
    DFS: [
      ['status', /visited = true/],
      ['stackSize', /stack\.(pop|push)/],
      ['pathLength', /return backtrace/],
    ],
  };

  describe.each(runners)('$name', ({ name, gen, code }) => {
    const lines = code.split('\n');

    it('highlights the matching source line for every step', async () => {
      const steps = await run(gen, makeGrid(5));
      for (const [key, pattern] of expectedSource[name]) {
        const matching = steps.filter((s) => key in s.variables);
        expect(matching.length).toBeGreaterThan(0);
        for (const step of matching) {
          expect(lines[step.line - 1]).toMatch(pattern);
        }
      }
    });

    it('ends with "Path found" and the mud-aware path cost', async () => {
      const grid = makeGrid(5);
      grid.flat().forEach((node) => (node.isMud = true));
      const last = (await run(gen, grid)).at(-1)!;
      expect(last.variables.result).toBe('Path found');
      const pathLength = last.variables.pathLength as number;
      expect(last.variables.totalDistance).toBe((pathLength - 1) * 5);
    });

    it('ends quickly with "No path" when the start is enclosed', async () => {
      const steps = await run(gen, enclosedStart());
      const last = steps.at(-1)!;
      expect(last.variables.result).toBe('No path');
      expect(lines[last.line - 1]).toContain('return null');
      expect(steps.length).toBeLessThan(10);
    });
  });

  it.each(runners)('$name yields only changed cells', async ({ gen }) => {
    const steps = await run(gen, makeGrid(5));
    for (const step of steps) {
      expect(step).not.toHaveProperty('grid');
      expect(step.cells?.length ?? 1).toBe(1);
    }
  });

  it('BFS counts a cell as visited when it is dequeued', async () => {
    const steps = await run(bfs, makeGrid(5));
    const visited = steps.flatMap((s) => s.cells ?? []).filter((c) => c.isVisited);
    const dequeued = steps.filter((s) => 'queueSize' in s.variables);
    expect(visited[0]).toEqual({ row: 0, col: 0, isVisited: true });
    // Every dequeued cell but the end one
    expect(visited).toHaveLength(dequeued.length - 1);
  });

  it.each(['Manhattan', 'Euclidean'] as const)(
    'A* (%s) matches Dijkstra path cost on random grids',
    async (heuristic) => {
      let seed = 7;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

      for (let trial = 0; trial < 40; trial++) {
        const layout = Array.from({ length: 8 * 8 }, () => random());
        const build = () => {
          const grid = makeGrid(8);
          grid.flat().forEach((node, i) => {
            const corner = i === 0 || i === layout.length - 1;
            node.isWall = !corner && layout[i] < 0.2;
            node.isMud = !corner && layout[i] >= 0.2 && layout[i] < 0.5;
          });
          return grid;
        };

        const best = (await run(dijkstra, build())).at(-1)!.variables;
        const star = (await run(aStar, build(), heuristic)).at(-1)!.variables;
        expect(star.result).toBe(best.result);
        expect(star.totalDistance).toBe(best.totalDistance);
      }
    },
  );
});

describe.each([
  ['A*', aStar],
  ['Greedy', greedyBestFirst],
] as const)('%s open set reporting', (_, search) => {
  it('counts only the neighbours it actually added', async () => {
    const grid = Array.from({ length: 4 }, (_, row) =>
      Array.from({ length: 4 }, (_, col) => createPathfindingNode(row, col)),
    );
    let size = 1; // the start
    for await (const step of search({
      grid,
      startNode: grid[0][0],
      endNode: grid[3][3],
      options: { heuristic: 'Manhattan' },
    })) {
      const variables: PathfindingStep['variables'] = step.variables;
      const { neighborsAdded, currentOpenSet } = variables;
      if (neighborsAdded === undefined) continue;
      // One cell left the open set before these were added
      expect(currentOpenSet).toBe(size - 1 + Number(neighborsAdded));
      size = Number(currentOpenSet);
    }
  });
});

it('gives the three priority searches the same complexity', () => {
  for (const name of ['Dijkstra', 'A*', 'Greedy'] as const) {
    expect(PathfindingComplexities[name].average).toBe('O((V + E) log V)');
    expect(PathfindingComplexities[name].worst).toBe('O((V + E) log V)');
  }
});
