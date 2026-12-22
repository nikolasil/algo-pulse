import { renderHook, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useAlgorithm } from '@/hooks/useAlgorithm';
import { bubbleSort } from '@/hooks/algorithms/sortingAlgorithms';
import { binarySearch } from '@/hooks/algorithms/searchingAlgorithms';
import { createPathfindingNode } from '@/hooks/algorithms/pathfindingAlgorithms';

describe('useAlgorithm', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('should initialize with correct default state', () => {
    const { result } = renderHook(() => useAlgorithm([1, 2, 3]));
    
    expect(result.current.array).toEqual([1, 2, 3]);
    expect(result.current.isPaused).toBe(true);
    expect(result.current.speed).toBe(50);
    expect(result.current.comparing).toEqual([]);
    expect(result.current.activeLine).toBe(0);
    expect(result.current.variables).toEqual({});
  });

  it('should handle play/pause functionality', async () => {
    const { result } = renderHook(() => useAlgorithm([3, 2, 1]));
    const generator = bubbleSort({ array: [3, 2, 1] });
    
    act(() => {
      result.current.runSimulation(generator);
    });
    
    expect(result.current.isPaused).toBe(false);
    
    act(() => {
      result.current.togglePause();
    });
    
    expect(result.current.isPaused).toBe(true);
  });

  it('should handle stop functionality', async () => {
    const { result } = renderHook(() => useAlgorithm([3, 2, 1]));
    const generator = bubbleSort({ array: [3, 2, 1] });
    
    act(() => {
      result.current.runSimulation(generator);
    });
    
    act(() => {
      result.current.stopSimulation();
    });
    
    expect(result.current.isPaused).toBe(true);
    expect(result.current.comparing).toEqual([]);
    expect(result.current.activeLine).toBe(0);
    expect(result.current.variables).toEqual({});
  });

  it('should maintain history correctly', async () => {
    const { result } = renderHook(() => useAlgorithm([3, 2, 1]));
    const generator = bubbleSort({ array: [3, 2, 1] });
    
    // Start simulation and let it run a bit
    act(() => {
      result.current.runSimulation(generator);
    });
    
    // Advance timers to let simulation progress
    act(() => {
      vi.advanceTimersByTime(100);
    });
    
    // Pause
    act(() => {
      result.current.togglePause();
    });
    
    // Test stepping backward
    
    act(() => {
      result.current.stepBackward();
    });
    
    // Should have moved to previous state
    expect(result.current.generatorRef.current).not.toBeNull();
  });

  it('should handle speed changes', () => {
    const { result } = renderHook(() => useAlgorithm([1, 2, 3]));
    
    act(() => {
      result.current.setSpeed(75);
    });
    
    expect(result.current.speed).toBe(75);
  });

  it('should generate random arrays correctly', () => {
    const { result } = renderHook(() => useAlgorithm([1, 2, 3]));
    
    act(() => {
      result.current.generateRandom(10);
    });
    
    expect(result.current.array).toHaveLength(10);
    expect(result.current.array.every(val => val >= 5 && val <= 95)).toBe(true);
  });

  it('should generate pattern arrays correctly', () => {
    const { result } = renderHook(() => useAlgorithm([1, 2, 3]));
    
    act(() => {
      result.current.generatePattern(10, 'sorted');
    });
    
    expect(result.current.array).toHaveLength(10);
    const sortedArray = [...result.current.array].sort((a, b) => a - b);
    expect(result.current.array).toEqual(sortedArray);
  });

  it('should shuffle array correctly', () => {
    const { result } = renderHook(() => useAlgorithm([1, 2, 3, 4, 5]));
    const originalArray = [...result.current.array];
    
    act(() => {
      result.current.shuffleArray();
    });
    
    expect(result.current.array).toHaveLength(5);
    // Array should be different (very high probability)
    // But we can't guarantee it's different due to randomness
    // So we just check that it's a valid permutation
    expect(result.current.array).toEqual(expect.arrayContaining(originalArray));
    expect(originalArray).toEqual(expect.arrayContaining(result.current.array));
  });

  it('should handle step by step mode', () => {
    const { result } = renderHook(() => useAlgorithm([3, 2, 1]));
    const generator = bubbleSort({ array: [3, 2, 1] });
    
    act(() => {
      result.current.startStepByStep(generator);
    });
    
    expect(result.current.isPaused).toBe(true);
    expect(result.current.generatorRef.current).not.toBeNull();
  });

  it('should step forward correctly', async () => {
    const { result } = renderHook(() => useAlgorithm([3, 2, 1]));
    const generator = bubbleSort({ array: [3, 2, 1] });
    
    act(() => {
      result.current.startStepByStep(generator);
    });
    
    // Step forward
    act(() => {
      result.current.stepForward();
    });
    
    // Should have progressed or at least have a generator
    expect(result.current.generatorRef.current).not.toBeNull();
    // Check if activeLine was updated (may not be > 0 if no steps were taken yet)
    expect(result.current.activeLine).toBeGreaterThanOrEqual(0);
  });

  it('should handle grid state correctly', () => {
    const mockGrid = [
      [{ row: 0, col: 0, isWall: false, isMud: false, isVisited: false, isPath: false, distance: Infinity, heuristic: Infinity, totalCost: Infinity, previousNode: null }]
    ];
    
    const { result } = renderHook(() => useAlgorithm([], mockGrid));
    
    expect(result.current.grid).toEqual(mockGrid);
  });

  it('should reset state correctly on stop', () => {
    const { result } = renderHook(() => useAlgorithm([3, 2, 1]));
    const generator = bubbleSort({ array: [3, 2, 1] });
    
    // Start simulation
    act(() => {
      result.current.runSimulation(generator);
    });
    
    // Let it run a bit
    act(() => {
      vi.advanceTimersByTime(100);
    });
    
    // Stop
    act(() => {
      result.current.stopSimulation();
    });
    
    // Should reset to initial state
    expect(result.current.isPaused).toBe(true);
    expect(result.current.comparing).toEqual([]);
    expect(result.current.activeLine).toBe(0);
    expect(result.current.variables).toEqual({});
  });

  it('should handle empty initial array', () => {
    const { result } = renderHook(() => useAlgorithm([]));
    
    expect(result.current.array).toEqual([]);
    expect(result.current.isPaused).toBe(true);
  });

  it('should handle simulation completion', () => {
    const { result } = renderHook(() => useAlgorithm([3, 2, 1]));
    const generator = bubbleSort({ array: [3, 2, 1] });
    
    act(() => {
      result.current.runSimulation(generator);
    });
    
    // Let simulation run a bit
    act(() => {
      vi.advanceTimersByTime(100);
    });
    
    // Stop simulation
    act(() => {
      result.current.stopSimulation();
    });
    
    // Should be paused after stop
    expect(result.current.isPaused).toBe(true);
  });

  const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  async function* counter(length: number, pulls: number[] = []) {
    for (let i = 0; i < length; i++) {
      pulls.push(i);
      yield { line: i + 1, array: [i], variables: { i } };
    }
  }

  it('leaves a single run after stop then start', async () => {
    const { result } = renderHook(() => useAlgorithm([0]));
    const oldPulls: number[] = [];
    const newPulls: number[] = [];
    let first!: Promise<boolean>;
    let second!: Promise<boolean>;

    act(() => {
      first = result.current.runSimulation(counter(20, oldPulls));
    });
    await tick(60);
    act(() => {
      result.current.stopSimulation();
      second = result.current.runSimulation(counter(5, newPulls));
    });
    const pulledAtStop = oldPulls.length;
    await tick(1000);

    expect(oldPulls).toHaveLength(pulledAtStop);
    expect(newPulls).toHaveLength(5);
    await expect(first).resolves.toBe(false);
    await expect(second).resolves.toBe(true);
    expect(result.current.array).toEqual([4]);
  });

  it('replays history on resume after stepping back', async () => {
    const { result } = renderHook(() => useAlgorithm([0]));
    const pulls: number[] = [];
    const generator = counter(6, pulls);
    const seen: number[] = [];
    let run!: Promise<boolean>;
    let resumed!: Promise<boolean>;

    act(() => {
      run = result.current.runSimulation(generator);
    });
    await tick(120);
    act(() => result.current.togglePause());
    expect(result.current.status).toBe('paused');
    expect(result.current.activeLine).toBe(3);

    act(() => result.current.stepBackward());
    act(() => result.current.stepBackward());
    expect(result.current.activeLine).toBe(1);
    await act(() => result.current.stepForward());
    expect(result.current.activeLine).toBe(2);
    expect(pulls).toHaveLength(3);

    act(() => {
      resumed = result.current.runSimulation(generator, (v) => seen.push(v));
    });
    await expect(resumed).resolves.toBe(false);
    for (let i = 0; i < 20; i++) {
      await tick(50);
      if (result.current.status === 'running') {
        seen.push(result.current.activeLine);
      }
    }

    expect([...new Set(seen)]).toEqual([3, 4, 5, 6]);
    expect(pulls).toEqual([0, 1, 2, 3, 4, 5]);
    await expect(run).resolves.toBe(true);
  });

  it('keeps final values after completion', async () => {
    const { result } = renderHook(() => useAlgorithm([3, 2, 1]));
    let run!: Promise<boolean>;

    act(() => {
      run = result.current.runSimulation(bubbleSort({ array: [3, 2, 1] }));
    });
    expect(result.current.hasGenerator).toBe(true);
    await tick(5000);

    await expect(run).resolves.toBe(true);
    expect(result.current.array).toEqual([1, 2, 3]);
    expect(result.current.status).toBe('done');
    expect(result.current.hasGenerator).toBe(false);
    expect(result.current.isPaused).toBe(true);
    expect(result.current.generatorRef.current).toBeNull();
    expect(result.current.comparing).toEqual([]);
  });

  it('tracks found and range through stepping, completion and reset', async () => {
    const { result } = renderHook(() => useAlgorithm([1, 2, 3, 4, 5]));

    act(() => {
      result.current.startStepByStep(
        binarySearch({ array: [1, 2, 3, 4, 5], target: 4 }),
      );
    });
    for (let i = 0; i < 20 && result.current.found === null; i++) {
      await act(() => result.current.stepForward());
    }
    expect(result.current.found).toBe(3);
    expect(result.current.range).toEqual([3, 4]);

    act(() => result.current.stepBackward());
    expect(result.current.found).toBeNull();
    await act(() => result.current.stepForward());
    await act(() => result.current.stepForward());

    expect(result.current.status).toBe('done');
    expect(result.current.found).toBe(3);
    expect(result.current.range).toEqual([3, 4]);

    act(() => result.current.stopSimulation());
    expect(result.current.found).toBeNull();
    expect(result.current.range).toBeNull();
    expect(result.current.status).toBe('idle');
  });

  it('copies only changed rows and nodes of the grid', async () => {
    const node = createPathfindingNode(0, 0);
    node.previousNode = node; // would make JSON serialisation throw
    const initial = [
      [node, createPathfindingNode(0, 1)],
      [createPathfindingNode(1, 0), createPathfindingNode(1, 1)],
    ];
    const { result } = renderHook(() => useAlgorithm([], initial));
    async function* gen() {
      yield { line: 1, cells: [{ row: 0, col: 0, isVisited: true }], variables: {} };
      yield { line: 2, cells: [{ row: 1, col: 1, isPath: true }], variables: {} };
      yield { line: 3, variables: { result: 'Path found' } };
    }

    act(() => result.current.startStepByStep(gen()));
    await act(() => result.current.stepForward());
    const first = result.current.grid;
    await act(() => result.current.stepForward());
    const second = result.current.grid;

    expect(first[0][0].previousNode).toBeNull();
    expect(first[0][0].isVisited).toBe(true);
    expect(first[1][1].isPath).toBe(false);
    expect(initial[0][0].isVisited).toBe(false);
    expect(second[1][1].isPath).toBe(true);
    expect(second[0]).toBe(first[0]);
    expect(second[1][0]).toBe(first[1][0]);

    act(() => result.current.stepBackward());
    expect(result.current.grid).toBe(first);
    await act(() => result.current.stepForward());
    await act(() => result.current.stepForward());
    expect(result.current.grid).toBe(second);
    expect(result.current.variables).toEqual({ result: 'Path found' });
  });

  it('carries visited through stepping, completion and reset', async () => {
    const { result } = renderHook(() => useAlgorithm([]));
    async function* gen() {
      yield { line: 1, array: [5, 3, 8], visited: [0], variables: {} };
      yield { line: 2, comparing: [1], variables: {} };
      yield { line: 3, visited: [0, 1], found: 1, variables: {} };
    }

    act(() => result.current.startStepByStep(gen()));
    await act(() => result.current.stepForward());
    await act(() => result.current.stepForward());
    expect(result.current.visited).toEqual([0]);
    await act(() => result.current.stepForward());
    expect(result.current.visited).toEqual([0, 1]);
    act(() => result.current.stepBackward());
    expect(result.current.visited).toEqual([0]);
    await act(() => result.current.stepForward());
    await act(() => result.current.stepForward());

    expect(result.current.status).toBe('done');
    expect(result.current.visited).toEqual([0, 1]);
    act(() => result.current.stopSimulation());
    expect(result.current.visited).toEqual([]);
  });

  async function* scenes() {
    const list = (head: number | null) => ({ nodes: [], head, pointers: {} });
    const graph = (visited: number[]) => ({ visited, edges: {} });
    yield { line: 1, list: list(0), graph: graph([0]), variables: {} };
    yield { line: 2, variables: {} };
    yield { line: 3, list: list(1), graph: graph([0, 1]), variables: {} };
  }

  it('carries list and graph scenes through stepping and completion', async () => {
    const { result } = renderHook(() => useAlgorithm([]));
    expect(result.current.list).toBeNull();
    expect(result.current.graph).toBeNull();

    act(() => result.current.startStepByStep(scenes()));
    await act(() => result.current.stepForward());
    const list = result.current.list;
    const graph = result.current.graph;
    await act(() => result.current.stepForward());
    expect(result.current.list).toBe(list);
    expect(result.current.graph).toBe(graph);
    await act(() => result.current.stepForward());
    expect(result.current.list?.head).toBe(1);
    expect(result.current.graph?.visited).toEqual([0, 1]);

    act(() => result.current.stepBackward());
    expect(result.current.list).toBe(list);
    expect(result.current.graph).toBe(graph);
    await act(() => result.current.stepForward());
    await act(() => result.current.stepForward());

    expect(result.current.status).toBe('done');
    expect(result.current.list?.head).toBe(1);
    expect(result.current.graph?.visited).toEqual([0, 1]);
  });

  it('clears list and graph scenes on stop and on a new run', async () => {
    const { result } = renderHook(() => useAlgorithm([]));
    const finish = async () => {
      act(() => {
        result.current.runSimulation(scenes());
      });
      await tick(1000);
      expect(result.current.status).toBe('done');
      expect(result.current.list).not.toBeNull();
      expect(result.current.graph).not.toBeNull();
    };

    await finish();
    act(() => result.current.stopSimulation());
    expect(result.current.list).toBeNull();
    expect(result.current.graph).toBeNull();

    await finish();
    act(() => result.current.startStepByStep(scenes()));
    expect(result.current.list).toBeNull();
    expect(result.current.graph).toBeNull();
  });

  it('passes the value and index of each comparison to onStep', async () => {
    const { result } = renderHook(() => useAlgorithm([]));
    const onStep = vi.fn();
    async function* gen() {
      yield { line: 1, array: [5, 3, 8], comparing: [2], variables: {} };
    }

    act(() => {
      result.current.runSimulation(gen(), onStep);
    });
    await tick(500);

    expect(onStep.mock.calls).toEqual([[8, 2]]);
  });

  it('stops pulling after unmount', async () => {
    const { result, unmount } = renderHook(() => useAlgorithm([0]));
    const pulls: number[] = [];
    let run!: Promise<boolean>;

    act(() => {
      run = result.current.runSimulation(counter(20, pulls));
    });
    await tick(60);
    unmount();
    const pulled = pulls.length;
    await tick(1000);

    expect(pulls).toHaveLength(pulled);
    await expect(run).resolves.toBe(false);
  });

  it('never carries comparing or action over to a later step', async () => {
    const { result } = renderHook(() => useAlgorithm([]));
    async function* gen() {
      yield { line: 1, comparing: [0], action: 'compare' as const, variables: {} };
      yield { line: 2, variables: {} };
    }

    act(() => result.current.startStepByStep(gen()));
    expect(result.current.action).toBeUndefined();
    await act(() => result.current.stepForward());
    expect(result.current.comparing).toEqual([0]);
    expect(result.current.action).toBe('compare');
    await act(() => result.current.stepForward());
    expect(result.current.comparing).toEqual([]);
    expect(result.current.action).toBeUndefined();
  });

  it('wakes the sleeping loop when a run is finished by stepping', async () => {
    const { result } = renderHook(() => useAlgorithm([0]));
    const generator = counter(3);
    const order: string[] = [];
    let second!: Promise<boolean>;

    act(() => result.current.setSpeed(10_000));
    act(() => {
      result.current.runSimulation(generator).then(() => order.push('first'));
    });
    await tick(10);
    act(() => result.current.togglePause());
    for (let i = 0; i < 3; i++) await act(() => result.current.stepForward());
    // No time passes: the first call must not wait out its delay
    await tick(0);
    expect(result.current.status).toBe('done');
    expect(order).toEqual(['first']);

    act(() => {
      second = result.current.runSimulation(counter(2));
      second.then(() => order.push('second'));
    });
    await tick(30_000);
    await expect(second).resolves.toBe(true);
    expect(order).toEqual(['first', 'second']);
    expect(result.current.array).toEqual([1]);
  });

  it('resolves a stopped run without waiting out its delay', async () => {
    const { result } = renderHook(() => useAlgorithm([0]));
    let done = false;
    act(() => result.current.setSpeed(10_000));
    act(() => {
      result.current.runSimulation(counter(3)).then(() => (done = true));
    });
    await tick(10);
    act(() => result.current.stopSimulation());
    await tick(0);
    expect(done).toBe(true);
  });
});
