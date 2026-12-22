'use client';

import { useRef, useState } from 'react';
import type { SetStateAction } from 'react';
import { BenchmarkModal } from '@/components/BenchmarkModal';
import type { RawBenchmarkData } from '@/components/BenchmarkModal';
import { CodeViewer } from '@/components/CodeViewer';
import { ControlPanel } from '@/components/ControlPanel';
import { ElapsedTime } from '@/components/ElapsedTime';
import { LayoutWrapper } from '@/components/LayoutWrapper';
import { NavHeader } from '@/components/NavHeader';
import { SelectionAlgorithm } from '@/components/SelectionAlgorithm';
import { StatCard, StatDashboard } from '@/components/StatCard';
import { TelemetryLog } from '@/components/TelemetryLog';
import { GridVisualizer } from '@/components/vizualizer/GridVisualizer';
import type { CellPaint } from '@/components/vizualizer/GridVisualizer';
import { WorkspacePanels } from '@/components/WorkspacePanels';
import {
  pathfindingAlgorithms,
  pathfindingAlgorithmsWithHeuristic,
  pathfindingHeuristics,
} from '@/hooks/algorithms/pathfindingAlgorithms';
import type {
  PathfindingAlgorithmType,
  PathfindingNode,
  PathfindingStep,
} from '@/hooks/algorithms/pathfindingAlgorithms';
import { timeRun, useBenchmarkToken, wait } from '@/hooks/benchmark';
import { useAlgorithm } from '@/hooks/useAlgorithm';
import {
  createGrid,
  createMaze,
  createSearchRun,
  getEndpoints,
  resetGrid,
  usePathfindingLogic,
} from '@/hooks/usePathfindingLogic';
import { useStopwatch } from '@/hooks/useStopwatch';

// Odd sizes keep the end cell reachable in generated mazes
const DEFAULT_SIZE = { rows: 11, cols: 21 };
const MAX_COLS = 51;

/** Remembers what a run ended with, for the history and benchmark entries. */
const createSummary = () => {
  let grid: PathfindingStep['grid'];
  let success = false;

  return {
    inspect: (step: PathfindingStep) => {
      if (step.grid) grid = step.grid;
      if (step.variables.result === 'Path found') success = true;
    },
    read: () => {
      const nodes = grid?.flat() ?? [];
      return {
        success,
        size: nodes.filter((n) => n.isVisited).length,
        pathLength: nodes.filter((n) => n.isPath).length,
      };
    },
  };
};

async function* observe(
  steps: AsyncGenerator<PathfindingStep>,
  inspect: (step: PathfindingStep) => void,
) {
  for await (const step of steps) {
    inspect(step);
    yield step;
  }
}

const hasHeuristic = (algorithm: PathfindingAlgorithmType) =>
  pathfindingAlgorithmsWithHeuristic.includes(algorithm);

export default function GridPage() {
  const [dimensions, setDimensions] = useState(DEFAULT_SIZE);
  const [initialGrid] = useState(() => createGrid(DEFAULT_SIZE));
  const isTimedRef = useRef(false);

  const stopwatch = useStopwatch();
  const benchmark = useBenchmarkToken();
  const {
    algorithm,
    setAlgorithm,
    isBenchmarking,
    setIsBenchmarking,
    heuristic,
    setHeuristic,
    brush,
    setBrush,
    history,
    setHistory,
    getAlgoData,
    setBenchmarkResults,
    benchmarkResults,
  } = usePathfindingLogic();

  const {
    grid,
    setGrid,
    runSimulation,
    isPaused,
    status,
    activeLine,
    variables,
    speed,
    setSpeed,
    stopSimulation,
    togglePause,
    hasGenerator,
    startStepByStep,
    stepForward,
    stepBackward,
    generatorRef,
  } = useAlgorithm([], initialGrid);

  const { startPos, endPos } = getEndpoints(dimensions);

  /** Drops any finished result and replaces the grid. */
  const replaceGrid = (next: SetStateAction<PathfindingNode[][]>) => {
    stopSimulation();
    stopwatch.reset();
    setGrid(next);
  };

  const handleResize = (value: number) => {
    // Round to odd in the direction the slider moved
    const cols =
      value % 2 === 1 ? value : value > dimensions.cols ? value + 1 : value - 1;
    const size = { rows: Math.floor(cols / 2) | 1, cols };
    setDimensions(size);
    replaceGrid(createGrid(size));
  };

  const handlePaint = (row: number, col: number, paint: CellPaint) => {
    if (status !== 'idle') stopSimulation();
    setGrid((current) => {
      const stale = current.some((r) => r.some((n) => n.isVisited || n.isPath));
      const base = stale ? resetGrid(current) : current;
      return base.map((cells, r) =>
        r !== row
          ? cells
          : cells.map((node, c) =>
              c !== col
                ? node
                : { ...node, isWall: paint === 'wall', isMud: paint === 'mud' },
            ),
      );
    });
  };

  /** Clears the previous result, then builds a run over the clean grid. */
  const prepareRun = () => {
    const clean = resetGrid(grid);
    replaceGrid(clean);
    const summary = createSummary();
    const steps = observe(
      createSearchRun(algorithm, heuristic, clean),
      summary.inspect,
    );
    return { steps, summary };
  };

  const handleExecute = async () => {
    const { steps, summary } = prepareRun();
    isTimedRef.current = true;
    stopwatch.start();
    if (!(await runSimulation(steps))) return;

    const time = Math.round(stopwatch.pause());
    setHistory((prev) => [
      { id: Date.now(), algorithm, time, ...summary.read() },
      ...prev,
    ]);
  };

  const handleStepStart = () => {
    const { steps } = prepareRun();
    isTimedRef.current = false;
    startStepByStep(steps);
    stepForward();
  };

  const handleTogglePause = async () => {
    if (!isPaused || !generatorRef.current) {
      togglePause();
      stopwatch.pause();
      return;
    }
    if (isTimedRef.current) stopwatch.resume();
    // True only when this call owns the run, i.e. it was started by stepping
    if (await runSimulation(generatorRef.current)) stopwatch.pause();
  };

  const handleStop = () => {
    stopwatch.pause();
    if (benchmark.end()) return;
    stopSimulation();
    setGrid(resetGrid);
  };

  const runBenchmark = async (isVisual: boolean) => {
    const clean = resetGrid(grid);
    const originalAlgorithm = algorithm;
    const originalHeuristic = heuristic;
    const originalSpeed = speed;
    const token = benchmark.begin(() => {
      stopSimulation();
      setGrid(clean);
      setAlgorithm(originalAlgorithm);
      setHeuristic(originalHeuristic);
      setSpeed(originalSpeed);
      setIsBenchmarking(false);
    });
    setIsBenchmarking(true);
    setBenchmarkResults([]);
    replaceGrid(clean);
    if (isVisual) setSpeed(0);
    const results: RawBenchmarkData[] = [];

    for (const algo of pathfindingAlgorithms) {
      const variants = hasHeuristic(algo)
        ? pathfindingHeuristics
        : [originalHeuristic];
      for (const variant of variants) {
        setAlgorithm(algo);
        setHeuristic(variant);
        setGrid(clean);
        await wait(isVisual ? 400 : 30); // lets the page paint and Stop work
        if (token.cancelled) return;

        const create = () => createSearchRun(algo, variant, clean);
        const summary = createSummary();
        const time = await timeRun(
          create,
          () => token.cancelled,
          summary.inspect,
        );
        if (time === null) return;

        if (isVisual && !(await runSimulation(create()))) return;
        results.push({
          name: hasHeuristic(algo) ? `${algo} (${variant})` : algo,
          time,
          complexity: getAlgoData(algo).complexity.average,
          ...summary.read(),
        });
      }
    }

    setBenchmarkResults(results);
    setHistory((prev) => [
      ...results.map((r) => ({
        id: Date.now() + Math.random(),
        algorithm: r.name,
        size: r.size ?? 0,
        pathLength: r.pathLength,
        success: r.success,
        time: r.time,
      })),
      ...prev,
    ]);
    benchmark.end();
  };

  const explored = grid.flat().filter((n) => n.isVisited).length;
  const result = typeof variables.result === 'string' ? variables.result : '—';

  const codeViewer = (
    <CodeViewer
      data={getAlgoData(algorithm)}
      activeLine={activeLine}
      variables={variables}
    />
  );

  const statCards = (
    <>
      <StatCard label="Algorithm" value={algorithm} highlight={true} />
      <StatCard
        label="Heuristic"
        value={hasHeuristic(algorithm) ? heuristic : 'N/A'}
      />
      <StatCard label="Time" value={<ElapsedTime stopwatch={stopwatch} />} />
      <StatCard label="Explored" value={explored} highlight={explored > 0} />
      <StatCard
        label="Result"
        value={result}
        highlight={result === 'Path found'}
      />
    </>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <NavHeader title="Pathfinding Pulse" subtitle="Diagnostic Engine" />
      <div className="flex-1 overflow-y-auto space-y-4 pb-20">
        <SelectionAlgorithm
          algorithm={algorithm}
          setAlgorithm={(next) => {
            replaceGrid(resetGrid);
            setAlgorithm(next);
          }}
          algorithmOptions={pathfindingAlgorithms}
          hasGenerator={hasGenerator}
          isBenchmarking={isBenchmarking}
        />
        {hasHeuristic(algorithm) && (
          <div className="pt-2 border-t border-surface-800">
            <h2 className="text-xs font-medium text-surface-400 uppercase tracking-wide mb-2">
              Heuristic
            </h2>
            <div className="flex flex-wrap gap-1">
              {pathfindingHeuristics.map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={heuristic === h}
                  disabled={hasGenerator || isBenchmarking}
                  onClick={() => {
                    replaceGrid(resetGrid);
                    setHeuristic(h);
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors disabled:opacity-50 ${
                    heuristic === h
                      ? 'bg-primary-500/20 text-primary-400'
                      : 'bg-surface-800 text-surface-400 hover:bg-surface-700'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="hidden lg:block">{codeViewer}</div>
        <div className="hidden lg:block">
          <TelemetryLog history={history} />
        </div>
      </div>
    </div>
  );

  const mainContent = (
    <div className="flex flex-col h-full overflow-hidden">
      <WorkspacePanels
        controls={
          <ControlPanel
            size={dimensions.cols}
            maxSize={MAX_COLS}
            sizeShower={true}
            speed={speed}
            isPaused={isPaused && !(isBenchmarking && !hasGenerator)}
            isBenchmarking={isBenchmarking}
            hasGenerator={hasGenerator}
            viewMode="Grid"
            brush={brush}
            onBrushChange={setBrush}
            onSpeedChange={setSpeed}
            onSizeChange={handleResize}
            onExecute={handleExecute}
            onStop={handleStop}
            onTogglePause={handleTogglePause}
            onShuffle={() => replaceGrid(createGrid(dimensions))}
            onStepBack={stepBackward}
            onStepForward={stepForward}
            onStartStepByStep={handleStepStart}
            onGenerate={() => replaceGrid(createGrid(dimensions))}
            onGenerateMaze={() => replaceGrid(createMaze(dimensions))}
            onGeneratePattern={() => {}}
            onManualUpdate={() => {}}
            onQuickBenchmark={() => runBenchmark(false)}
            onVisualRun={() => runBenchmark(true)}
          />
        }
        code={codeViewer}
        stats={<StatDashboard className="mb-4">{statCards}</StatDashboard>}
        history={<TelemetryLog history={history} />}
      >
        <p role="status" className="text-sm text-error-400 text-center">
          {result === 'No path' &&
            'No path: the end cannot be reached from the start.'}
        </p>
        <GridVisualizer
          grid={grid}
          dimensions={dimensions}
          startPos={startPos}
          endPos={endPos}
          brush={brush}
          onPaintCell={handlePaint}
          disabled={hasGenerator || isBenchmarking}
        />
      </WorkspacePanels>

      {/* Desktop Stats */}
      <div className="hidden lg:block p-4 border-t border-surface-800">
        <StatDashboard>
          {statCards}
          <StatCard label="Speed" value={`${speed}ms`} />
        </StatDashboard>
      </div>
    </div>
  );

  return (
    <LayoutWrapper
      title="Pathfinding Pulse"
      subtitle="Diagnostic Engine"
      sidebar={sidebarContent}
      main={mainContent}
    >
      {benchmarkResults.length > 0 && (
        <BenchmarkModal
          data={benchmarkResults}
          onClose={() => setBenchmarkResults([])}
          onReRun={() => runBenchmark(false)}
        />
      )}
    </LayoutWrapper>
  );
}
