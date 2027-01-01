'use client';
import { useState, useRef, useCallback, useEffect } from 'react';
import type { SetStateAction } from 'react';
import type {
  AllStepTypes,
  GraphScene,
  GraphStep,
  ListScene,
  ListStep,
  StepAction,
  TreeStep,
  VisualState,
} from './algorithms/general';
import type { SortStep } from './algorithms/sortingAlgorithms';
import type {
  CellChange,
  PathfindingStep,
  PathfindingNode,
} from './algorithms/pathfindingAlgorithms';
import type { SearchStep } from './algorithms/searchingAlgorithms';

export type SimulationStatus = 'idle' | 'running' | 'paused' | 'done';

type Snapshot = VisualState;

/** One generator run. `history` + `cursor` is the source of truth. */
interface Session {
  generator: AsyncGenerator<AllStepTypes>;
  history: Snapshot[];
  cursor: number;
  base: Snapshot;
  pending: Promise<void> | null;
  exhausted: boolean;
  completed: boolean;
  stopped: boolean;
  looping: boolean;
  onStep?: OnStep;
  pauseAt?: PauseAt;
  /** Ends the run loop's current sleep early. */
  wake?: () => void;
}

/** Called for each comparison with the value at `index` of the step's array. */
type OnStep = (value: number, index: number) => void;

/** Called for each step shown by a run; true pauses the run there. */
type PauseAt = (state: Snapshot) => boolean;

const PAUSE_POLL_MS = 100;

/** A wait that ends early when the session is completed or discarded. */
const sleep = (session: Session, ms: number) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      resolve();
    }
    session.wake = done;
  });

// previousNode chains are recursive, so copying them would exhaust memory.
const snapshotGrid = (grid: PathfindingNode[][]) =>
  grid.map((row) => row.map((node) => ({ ...node, previousNode: null })));

/** Copies only the rows and nodes that change; the rest is shared. */
const applyCells = (grid: PathfindingNode[][], cells: CellChange[]) => {
  const next = [...grid];
  for (const { row, col, ...changes } of cells) {
    if (!next[row]?.[col]) continue;
    if (next[row] === grid[row]) next[row] = [...grid[row]];
    next[row][col] = { ...next[row][col], ...changes };
  }
  return next;
};

// Steps only carry what changed; everything else is shared with `prev`.
const toSnapshot = (step: AllStepTypes, prev: Snapshot): Snapshot => {
  const { array, comparing, pivot, range } = step as Partial<SortStep>;
  const { action } = step as Partial<
    SortStep | SearchStep | TreeStep | ListStep | GraphStep
  >;
  const { list } = step as Partial<ListStep>;
  const { graph } = step as Partial<GraphStep>;
  const { found } = step as Partial<SearchStep>;
  const { cells } = step as Partial<PathfindingStep>;
  const { visited } = step as Partial<TreeStep>;

  return {
    line: step.line ?? prev.line,
    array: array ? [...array] : prev.array,
    grid: cells ? applyCells(prev.grid ?? [], cells) : prev.grid,
    comparing: comparing ?? [],
    action,
    found: found ?? prev.found,
    visited: visited ? [...visited] : prev.visited,
    // Scenes are fresh objects in every step that has one, so no copy is needed
    list: list ?? prev.list,
    graph: graph ?? prev.graph,
    range: range ?? prev.range,
    // A new range starts a new partition, so the old pivot no longer applies.
    pivot: pivot ?? (range ? undefined : prev.pivot),
    variables: step.variables || {},
  };
};

/**
 * Stores the latest callbacks and claims the session's run loop. False if a loop
 * is already active. Lives outside the hook so that the React Compiler does not
 * treat the write as a mutation of the ref.
 */
function claimLoop(
  session: Session,
  onStep?: OnStep,
  pauseAt?: PauseAt,
): boolean {
  if (onStep) session.onStep = onStep;
  if (pauseAt) session.pauseAt = pauseAt;
  if (session.looping) return false;
  session.looping = true;
  return true;
}

/** Moves the history cursor and returns the snapshot it now points at. */
function moveCursor(session: Session, delta: 1 | -1) {
  session.cursor += delta;
  return session.history[session.cursor];
}

export const useAlgorithm = (
  initialArray: number[],
  initialGrid: PathfindingNode[][] = [],
) => {
  const [array, setArray] = useState<number[]>(initialArray);
  const [grid, setGrid] = useState<PathfindingNode[][]>(initialGrid);
  const [status, setStatus] = useState<SimulationStatus>('idle');
  const [isPaused, setIsPaused] = useState(true);
  const [hasGenerator, setHasGenerator] = useState(false);
  const [speed, setSpeed] = useState(50);
  const [comparing, setComparing] = useState<number[] | undefined>([]);
  const [action, setAction] = useState<StepAction | undefined>();
  const [activeLine, setActiveLine] = useState<number>(0);
  const [found, setFound] = useState<number | null>(null);
  const [range, setRange] = useState<[number, number] | null>(null);
  const [pivot, setPivot] = useState<number | null>(null);
  const [visited, setVisited] = useState<number[]>([]);
  const [list, setList] = useState<ListScene | null>(null);
  const [graph, setGraph] = useState<GraphScene | null>(null);
  const [variables, setVariables] = useState<
    Record<string, number | string | boolean | undefined>
  >({});

  const arrayRef = useRef(initialArray);
  const gridRef = useRef(initialGrid);
  const speedRef = useRef(speed);
  const pauseRef = useRef(true);
  const sessionRef = useRef<Session | null>(null);
  const generatorRef = useRef<AsyncGenerator<AllStepTypes> | null>(null);

  const clearHighlights = useCallback(() => {
    setFound(null);
    setRange(null);
    setPivot(null);
    setVisited([]);
  }, []);

  // Not part of clearHighlights: scenes last until the next run or a stop
  const clearScenes = useCallback(() => {
    setList(null);
    setGraph(null);
  }, []);

  const updateArray = useCallback(
    (newArray: number[]) => {
      arrayRef.current = [...newArray];
      setArray(arrayRef.current);
      clearHighlights();
    },
    [clearHighlights],
  );

  // The ref is updated at once, so several updater calls between two renders
  // (painting cells during a drag) all build on each other.
  const updateGrid = useCallback(
    (next: SetStateAction<PathfindingNode[][]>) => {
      gridRef.current =
        typeof next === 'function' ? next(gridRef.current) : next;
      setGrid(gridRef.current);
      clearHighlights();
    },
    [clearHighlights],
  );

  const handleSetSpeed = useCallback((val: number) => {
    setSpeed(val);
    speedRef.current = val;
  }, []);

  const setPaused = useCallback((paused: boolean) => {
    pauseRef.current = paused;
    setIsPaused(paused);
  }, []);

  /** Detach the current run so that it can never write state or pull again. */
  const discardSession = useCallback(() => {
    const session = sessionRef.current;
    if (session) {
      session.stopped = true;
      session.wake?.();
    }
    sessionRef.current = null;
    generatorRef.current = null;
  }, []);

  const stopSimulation = useCallback(() => {
    discardSession();
    setPaused(true);
    setStatus('idle');
    setHasGenerator(false);
    setComparing([]);
    setAction(undefined);
    setActiveLine(0);
    setVariables({});
    clearHighlights();
    clearScenes();
  }, [discardSession, setPaused, clearHighlights, clearScenes]);

  useEffect(() => discardSession, [discardSession]);

  // --- Data Generation ---
  const generateRandom = useCallback(
    (size: number) => {
      stopSimulation();
      const newArray = Array.from(
        { length: size },
        () => Math.floor(Math.random() * 90) + 5,
      );
      updateArray(newArray);
    },
    [updateArray, stopSimulation],
  );

  const generatePattern = useCallback(
    (
      size: number,
      pattern: 'nearly' | 'reversed' | 'sorted' | 'few-unique',
    ) => {
      stopSimulation();
      let newArr = Array.from(
        { length: size },
        (_, i) => Math.floor((i / size) * 90) + 5,
      );
      if (pattern === 'nearly') {
        for (let i = 0; i < newArr.length; i++) {
          if (Math.random() > 0.8) {
            const j = Math.floor(Math.random() * newArr.length);
            [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
          }
        }
      } else if (pattern === 'reversed') newArr.reverse();
      else if (pattern === 'sorted') newArr.sort((a, b) => a - b);
      else if (pattern === 'few-unique') {
        const values = [20, 40, 60, 80];
        newArr = Array.from(
          { length: size },
          () => values[Math.floor(Math.random() * values.length)],
        );
      }
      updateArray(newArr);
    },
    [updateArray, stopSimulation],
  );

  const shuffleArray = useCallback(() => {
    stopSimulation();
    const shuffled = [...arrayRef.current];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    updateArray(shuffled);
  }, [updateArray, stopSimulation]);

  // --- Stepping ---
  const createSession = useCallback(
    (generator: AsyncGenerator<AllStepTypes>, paused: boolean) => {
      discardSession();
      const session: Session = {
        generator,
        history: [],
        cursor: -1,
        base: {
          line: 0,
          array: [...arrayRef.current],
          grid: snapshotGrid(gridRef.current),
          comparing: [],
          variables: {},
        },
        pending: null,
        exhausted: false,
        completed: false,
        stopped: false,
        looping: false,
      };
      sessionRef.current = session;
      generatorRef.current = generator;
      setPaused(paused);
      setStatus(paused ? 'paused' : 'running');
      setHasGenerator(true);
      setComparing([]);
      setAction(undefined);
      setActiveLine(0);
      setVariables({});
      clearHighlights();
      clearScenes();
      return session;
    },
    [discardSession, setPaused, clearHighlights, clearScenes],
  );

  const applySnapshot = useCallback((state: Snapshot) => {
    arrayRef.current = state.array ?? [];
    gridRef.current = state.grid ?? [];
    setArray(arrayRef.current);
    setGrid(gridRef.current);
    setComparing(state.comparing);
    setAction(state.action);
    setActiveLine(state.line);
    setVariables(state.variables);
    setFound(state.found ?? null);
    setRange(state.range ?? null);
    setPivot(state.pivot ?? null);
    setVisited(state.visited ?? []);
    setList(state.list ?? null);
    setGraph(state.graph ?? null);
  }, []);

  const atEnd = useCallback(
    (session: Session) => session.cursor >= session.history.length - 1,
    [],
  );

  /** The only place `next()` is called; concurrent callers share one pull. */
  const produce = useCallback((session: Session) => {
    session.pending ??= session.generator
      .next()
      .then(({ value, done }) => {
        if (session.stopped) return;
        if (done) {
          session.exhausted = true;
          return;
        }
        const prev =
          session.history[session.history.length - 1] ?? session.base;
        session.history.push(toSnapshot(value, prev));
      })
      .finally(() => {
        session.pending = null;
      });
    return session.pending;
  }, []);

  // Natural end: keep the final picture and the highlights, drop the rest.
  const complete = useCallback(
    (session: Session) => {
      if (session.stopped || session.completed) return;
      session.completed = true;
      session.history = [];
      session.cursor = -1;
      sessionRef.current = null;
      generatorRef.current = null;
      setPaused(true);
      setStatus('done');
      setHasGenerator(false);
      setComparing([]);
      setAction(undefined);
      setActiveLine(0);
      session.wake?.();
    },
    [setPaused],
  );

  const togglePause = useCallback(() => {
    setPaused(!pauseRef.current);
    if (sessionRef.current) {
      setStatus(pauseRef.current ? 'paused' : 'running');
    }
  }, [setPaused]);

  const startStepByStep = useCallback(
    (algoGenerator: AsyncGenerator<AllStepTypes>) => {
      createSession(algoGenerator, true);
    },
    [createSession],
  );

  /**
   * Resolves true only if this call's loop saw the generator through to its
   * end. Calling it again for the active run just resumes and resolves false.
   */
  const runSimulation = useCallback(
    async <T extends AllStepTypes>(
      algoGenerator: AsyncGenerator<T>,
      onStep?: OnStep,
      pauseAt?: PauseAt,
    ): Promise<boolean> => {
      const current = sessionRef.current;
      const session =
        current?.generator === algoGenerator
          ? current
          : createSession(algoGenerator, false);

      setPaused(false);
      setStatus('running');
      if (!claimLoop(session, onStep, pauseAt)) return false;

      try {
        while (!session.stopped && !session.completed) {
          if (pauseRef.current) {
            await sleep(session, PAUSE_POLL_MS);
          } else if (!atEnd(session)) {
            const state = moveCursor(session, 1);
            applySnapshot(state);
            const index = state.comparing?.[0];
            if (index !== undefined) {
              const val = state.array?.[index];
              if (val !== undefined) session.onStep?.(val, index);
            }
            if (session.pauseAt?.(state)) {
              setPaused(true);
              setStatus('paused');
            }
            await sleep(session, speedRef.current);
          } else if (session.exhausted) {
            complete(session);
          } else {
            await produce(session);
          }
        }
      } catch (error) {
        if (!session.stopped) stopSimulation();
        throw error;
      }

      return session.completed;
    },
    [
      createSession,
      setPaused,
      atEnd,
      applySnapshot,
      produce,
      complete,
      stopSimulation,
    ],
  );

  const stepForward = useCallback(async () => {
    const session = sessionRef.current;
    if (!session) return;

    while (atEnd(session) && !session.exhausted) {
      await produce(session);
      if (session.stopped || session.completed) return;
    }

    if (atEnd(session)) complete(session);
    else applySnapshot(moveCursor(session, 1));
  }, [atEnd, produce, complete, applySnapshot]);

  const stepBackward = useCallback(() => {
    const session = sessionRef.current;
    if (!session || session.cursor <= 0) return;
    applySnapshot(moveCursor(session, -1));
  }, [applySnapshot]);

  return {
    array,
    grid,
    setArray: updateArray,
    setGrid: updateGrid,
    comparing,
    action,
    activeLine,
    variables,
    found,
    range,
    pivot,
    visited,
    list,
    graph,
    status,
    isPaused,
    hasGenerator,
    togglePause,
    speed,
    setSpeed: handleSetSpeed,
    runSimulation,
    stopSimulation,
    startStepByStep,
    stepForward,
    stepBackward,
    generateRandom,
    generatePattern,
    shuffleArray,
    generatorRef,
  };
};
