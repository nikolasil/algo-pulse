'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CodeViewer } from '@/components/CodeViewer';
import { ControlPanel } from '@/components/ControlPanel';
import { LayoutWrapper } from '@/components/LayoutWrapper';
import { NavHeader } from '@/components/NavHeader';
import { OperationPicker } from '@/components/OperationPicker';
import { StatCard, StatDashboard } from '@/components/StatCard';
import { TelemetryLog } from '@/components/TelemetryLog';
import { GraphVisualizer } from '@/components/vizualizer/GraphVisualizer';
import { WorkspacePanels } from '@/components/WorkspacePanels';
import type { GraphData } from '@/hooks/algorithms/general';
import { useAlgorithm } from '@/hooks/useAlgorithm';
import { describeRun, useGraphLogic } from '@/hooks/useGraphLogic';
import { useStopwatch } from '@/hooks/useStopwatch';
import {
  GRAPH_OPERATIONS,
  graphAlgorithms,
  needsDirected,
} from '@/structures/graphAlgorithms';
import type { GraphOperation } from '@/structures/graphAlgorithms';
import {
  DEFAULT_GRAPH_NODES,
  labelOf,
  MAX_GRAPH_NODES,
  MIN_GRAPH_NODES,
  randomGraph,
} from '@/structures/graphData';

const DEFAULT_SPEED = 500;

export default function GraphTheoryPage() {
  const [randomSize, setRandomSize] = useState(DEFAULT_GRAPH_NODES);
  const [notice, setNotice] = useState('');
  const [stopped, setStopped] = useState(false);
  const hasInitialized = useRef(false);
  /** What to log when the current run finishes; null while only stepping. */
  const pendingLogRef = useRef<(() => void) | null>(null);
  /** The run started by stepping that has not been finished yet. */
  const steppedRunRef = useRef<unknown>(null);
  const startSelectId = useId();

  const stopwatch = useStopwatch();
  const {
    operation,
    setOperation,
    history,
    setHistory,
    data,
    setData,
    start,
    setStartId,
    initialize,
  } = useGraphLogic();

  const {
    isPaused,
    setSpeed,
    speed,
    graph: scene,
    status,
    activeLine,
    variables,
    runSimulation,
    stopSimulation,
    togglePause,
    stepForward,
    stepBackward,
    startStepByStep,
    hasGenerator,
    generatorRef,
  } = useAlgorithm([]);

  const algoData = graphAlgorithms[operation];
  const isTopological = operation === 'Topological Sort';

  useEffect(() => {
    if (!hasInitialized.current) {
      setSpeed(DEFAULT_SPEED);
      initialize();
      hasInitialized.current = true;
    }
  }, [initialize, setSpeed]);

  /** Drops any finished run before the input changes. */
  const reset = () => {
    stopSimulation();
    setNotice('');
    setStopped(false);
  };

  const editGraph = (next: GraphData) => {
    if (hasGenerator) return;
    reset();
    setData(next);
  };

  const generate = (size: number) => {
    reset();
    setData(randomGraph(size, needsDirected(operation)));
  };

  const selectOperation = (next: GraphOperation) => {
    reset();
    setOperation(next);
  };

  /** A new run, or null (with a notice) if there is nothing to run on. */
  const createRun = () => {
    if (data.nodes.length === 0) {
      setNotice('The graph is empty. Add a node first.');
      return null;
    }
    setNotice('');
    setStopped(false);
    return algoData.gen(data, start);
  };

  const finishRun = () => {
    steppedRunRef.current = null;
    stopwatch.pause();
    pendingLogRef.current?.();
    pendingLogRef.current = null;
  };

  const handleExecute = async () => {
    const run = createRun();
    if (!run) return;
    const entry = {
      algorithm: operation,
      size: data.nodes.length,
      ...describeRun(operation, data, start),
    };
    pendingLogRef.current = () => {
      const time = Math.round(stopwatch.pause());
      setHistory((prev) => [{ id: Date.now(), time, ...entry }, ...prev]);
    };
    stopwatch.start();
    if (await runSimulation(run)) finishRun();
  };

  const handleTogglePause = async () => {
    if (!isPaused || !generatorRef.current) {
      togglePause();
      stopwatch.pause();
      return;
    }
    if (pendingLogRef.current) stopwatch.resume();
    // True only when this call owns the run, i.e. it was started by stepping
    if (await runSimulation(generatorRef.current)) finishRun();
  };

  const handleStepStart = () => {
    const run = createRun();
    if (!run) return;
    pendingLogRef.current = null;
    stopwatch.reset();
    startStepByStep(run);
    steppedRunRef.current = run;
    stepForward();
  };

  const handleStepForward = async () => {
    const run = generatorRef.current;
    await stepForward();
    // Cleared by the hook when the run ends; Stop also clears the stepped run
    if (run && !generatorRef.current && steppedRunRef.current === run) {
      finishRun();
    }
  };

  const handleStop = () => {
    stopwatch.pause();
    pendingLogRef.current = null;
    steppedRunRef.current = null;
    setStopped(true);
    stopSimulation();
  };

  const isRunning = hasGenerator && !isPaused;
  const result = hasGenerator
    ? 'WORKING...'
    : status === 'done'
      ? String(variables.status ?? 'done')
      : '—';
  const note = typeof variables.note === 'string' ? variables.note : '';
  // The note is a sentence, shown under the graph instead of with the variables
  const shownVariables = Object.fromEntries(
    Object.entries(variables).filter(([name]) => name !== 'note'),
  );

  // Read off the picture, so they agree with it at every step
  const accepted = data.edges.filter((e) => scene?.edges[e.id] === 'accepted');
  const treeWeight = accepted.reduce((sum, e) => sum + e.weight, 0);
  const order = isTopological
    ? (scene?.visited ?? []).map((id) => labelOf(data, id)).join(' → ')
    : '';

  const announcement =
    status === 'done'
      ? `Run complete. ${note || result}`
      : stopped
        ? 'Run stopped.'
        : '';

  const traceLine = activeLine
    ? algoData.algorithmTraceCode.split('\n')[activeLine - 1]?.trim()
    : '';

  const codeViewer = (
    <CodeViewer
      data={algoData}
      activeLine={activeLine}
      variables={shownVariables}
    />
  );

  const statCards = (
    <>
      <StatCard label="Operation" value={operation} highlight={isRunning} />
      <StatCard label="Result" value={result} highlight={status === 'done'} />
      {isTopological ? (
        <StatCard
          label="Order so far"
          value={<span className="whitespace-normal">{order || '—'}</span>}
        />
      ) : (
        <>
          <StatCard label="Tree weight" value={treeWeight} />
          <StatCard label="Accepted edges" value={accepted.length} />
        </>
      )}
    </>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <NavHeader title="Graph Pulse" subtitle="Graph Theory" />
      <div className="flex-1 overflow-y-auto space-y-4 py-4 pb-20">
        <div className="hidden lg:block">{codeViewer}</div>
        <div className="hidden lg:block">
          <TelemetryLog history={history} />
        </div>
      </div>
    </div>
  );

  const startSelect = operation === "Prim's" && (
    <div className="mb-2 flex items-center gap-2">
      <label
        htmlFor={startSelectId}
        className="shrink-0 text-xs font-medium text-surface-400 uppercase tracking-wide"
      >
        Start node
      </label>
      <select
        id={startSelectId}
        value={start}
        disabled={hasGenerator || data.nodes.length === 0}
        onChange={(e) => {
          reset();
          setStartId(Number(e.target.value));
        }}
        className="min-w-24 min-h-11 lg:min-h-9 rounded-lg border border-surface-700 bg-surface-800 px-3 text-sm font-bold text-primary-400 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
      >
        {data.nodes.map((n) => (
          <option key={n.id} value={n.id}>
            {n.label}
          </option>
        ))}
      </select>
    </div>
  );

  const mainContent = (
    <div className="flex flex-col h-full overflow-hidden">
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <WorkspacePanels
        run={{
          active: hasGenerator,
          isPaused: hasGenerator && isPaused,
          canPause: hasGenerator,
          onTogglePause: handleTogglePause,
          onStop: handleStop,
          canStep: hasGenerator && isPaused,
          onStepBack: stepBackward,
          onStepForward: handleStepForward,
        }}
        controls={
          <>
            <OperationPicker
              operations={GRAPH_OPERATIONS}
              value={operation}
              disabled={hasGenerator}
              onSelect={selectOperation}
            />
            <ControlPanel
              size={data.nodes.length}
              minSize={MIN_GRAPH_NODES}
              maxSize={MAX_GRAPH_NODES}
              sizeShower={true}
              itemUnit="nodes"
              sizeLabel="Graph Size"
              speed={speed}
              isPaused={isPaused}
              isBenchmarking={false}
              hideBenchmark
              hidePatterns
              hideManualInput
              hasGenerator={hasGenerator}
              onSpeedChange={setSpeed}
              onSizeChange={(n) => {
                setRandomSize(n);
                generate(n);
              }}
              onStepBack={stepBackward}
              onStepForward={handleStepForward}
              onGenerate={() => generate(randomSize)}
              onGeneratePattern={() => {}}
              onManualUpdate={() => {}}
              onExecute={handleExecute}
              onStop={handleStop}
              onTogglePause={handleTogglePause}
              onStartStepByStep={handleStepStart}
            />
          </>
        }
        code={codeViewer}
        stats={<StatDashboard className="mb-4">{statCards}</StatDashboard>}
        history={<TelemetryLog history={history} />}
      >
        <p role="status" className="mb-2 text-xs text-amber-400 empty:mb-0">
          {notice}
        </p>
        {startSelect}
        <GraphVisualizer
          graph={data}
          scene={scene}
          operation={operation}
          editable={!hasGenerator}
          onChange={editGraph}
          onNotice={setNotice}
          caption={traceLine || '\u00a0'}
        />
        {note && <p className="mt-2 text-sm text-surface-200">{note}</p>}
        <p className="mt-2 text-xs text-surface-400">
          {isTopological
            ? 'Topological Sort uses its own directed graph. Connect two nodes against the arrows to make a cycle and see what happens.'
            : 'Prim’s and Kruskal share one undirected, weighted graph.'}{' '}
          {algoData.remark}
        </p>
      </WorkspacePanels>

      {/* Desktop Stats */}
      <div className="hidden lg:block p-4 border-t border-surface-800">
        <StatDashboard>
          {statCards}
          <StatCard label="Complexity" value={algoData.complexity.average} />
        </StatDashboard>
      </div>
    </div>
  );

  return (
    <LayoutWrapper
      title="Graph Pulse"
      subtitle="Graph Theory"
      sidebar={sidebarContent}
      main={mainContent}
    />
  );
}
