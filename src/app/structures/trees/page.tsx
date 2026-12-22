'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CodeViewer } from '@/components/CodeViewer';
import { ControlPanel } from '@/components/ControlPanel';
import { LayoutWrapper } from '@/components/LayoutWrapper';
import { MuteButton } from '@/components/MuteButton';
import { NavHeader } from '@/components/NavHeader';
import { StatCard, StatDashboard } from '@/components/StatCard';
import { TelemetryLog } from '@/components/TelemetryLog';
import { TreeVisualizer } from '@/components/vizualizer/TreeVisualizer';
import { WorkspacePanels } from '@/components/WorkspacePanels';
import { useAlgorithm } from '@/hooks/useAlgorithm';
import { useAudio } from '@/hooks/useAudio';
import { useStopwatch } from '@/hooks/useStopwatch';
import { describeRun, useTreeLogic } from '@/hooks/useTreeLogic';
import {
  MAX_TREE_NODES,
  randomValues,
  toPreorder,
  TREE_OPERATIONS,
  treeAlgorithms,
} from '@/structures/treeAlgorithms';
import type { TreeOperation } from '@/structures/treeAlgorithms';

const DEFAULT_SIZE = 15;
const DEFAULT_SPEED = 300;
const MAX_VALUE = 999;
const pickRandom = () => Math.random();

export default function TreeTraversalPage() {
  const [randomSize, setRandomSize] = useState(DEFAULT_SIZE);
  const [typedTarget, setTypedTarget] = useState<number | null>(null);
  // Picks the default target; renewed together with the data
  const [targetPick, setTargetPick] = useState(Math.random);
  const [notice, setNotice] = useState('');
  const [stopped, setStopped] = useState(false);
  const hasInitialized = useRef(false);
  /** The tree the current run started with, restored by Stop. */
  const runStartRef = useRef<number[]>([]);
  /** What to log when the current run finishes; null while only stepping. */
  const pendingLogRef = useRef<(() => void) | null>(null);
  /** The run started by stepping that has not been finished yet. */
  const steppedRunRef = useRef<unknown>(null);

  const stopwatch = useStopwatch();
  const { playTone, unlock, muted, toggleMute } = useAudio();
  const { operation, setOperation, history, setHistory } = useTreeLogic();

  const {
    array,
    setArray,
    isPaused,
    setSpeed,
    speed,
    comparing,
    visited,
    found,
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

  const algoData = treeAlgorithms[operation];

  // Insert defaults to a value that is not in the tree, the others to one that is
  const defaultTarget = () => {
    if (operation !== 'Insert') {
      return array[Math.floor(targetPick * array.length)] ?? 1;
    }
    const unused = Array.from({ length: 99 }, (_, i) => i + 1).filter(
      (v) => !array.includes(v),
    );
    return unused[Math.floor(targetPick * unused.length)];
  };
  const target = typedTarget ?? defaultTarget();

  const newTarget = () => {
    setTypedTarget(null);
    setTargetPick(pickRandom());
  };

  /** Replaces the tree with the one that inserting `values` in order builds. */
  const loadTree = useCallback(
    (values: number[]) => {
      stopSimulation();
      setNotice('');
      setStopped(false);
      setArray(toPreorder(values));
    },
    [stopSimulation, setArray],
  );

  useEffect(() => {
    if (!hasInitialized.current) {
      setSpeed(DEFAULT_SPEED);
      loadTree(randomValues(DEFAULT_SIZE));
      hasInitialized.current = true;
    }
  }, [loadTree, setSpeed]);

  const selectOperation = (next: TreeOperation) => {
    stopSimulation();
    setNotice('');
    setStopped(false);
    setOperation(next);
    newTarget();
  };

  /** A new run, or null (with a notice) if the input does not allow one. */
  const createRun = () => {
    if (algoData.needsValue) {
      if (!Number.isInteger(target) || target < 0 || target > MAX_VALUE) {
        setNotice(`Enter a whole number from 0 to ${MAX_VALUE}.`);
        return null;
      }
      if (
        operation === 'Insert' &&
        array.length >= MAX_TREE_NODES &&
        !array.includes(target)
      ) {
        setNotice(`The tree is full (${MAX_TREE_NODES} nodes). Delete one.`);
        return null;
      }
      // Pinned, so that the default does not move while the tree changes
      setTypedTarget(target);
    }
    setNotice('');
    setStopped(false);
    runStartRef.current = [...array];
    return algoData.gen([...array], target);
  };

  const finishRun = () => {
    steppedRunRef.current = null;
    stopwatch.pause();
    pendingLogRef.current?.();
    pendingLogRef.current = null;
    // The next insert or delete gets a fresh default value
    if (operation === 'Insert' || operation === 'Delete') newTarget();
  };

  const handleExecute = async () => {
    unlock();
    const run = createRun();
    if (!run) return;
    const entry = {
      algorithm: operation,
      size: array.length,
      ...describeRun(operation, array, target),
    };
    pendingLogRef.current = () => {
      const time = Math.round(stopwatch.pause());
      setHistory((prev) => [{ id: Date.now(), time, ...entry }, ...prev]);
    };
    stopwatch.start();
    if (await runSimulation(run, playTone)) finishRun();
  };

  const handleTogglePause = async () => {
    if (!isPaused || !generatorRef.current) {
      togglePause();
      stopwatch.pause();
      return;
    }
    unlock();
    if (pendingLogRef.current) stopwatch.resume();
    // True only when this call owns the run, i.e. it was started by stepping
    if (await runSimulation(generatorRef.current, playTone)) finishRun();
  };

  const handleStepStart = () => {
    unlock();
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
    setArray(runStartRef.current);
  };

  const generate = (size: number) => {
    newTarget();
    loadTree(randomValues(size));
  };

  const isRunning = hasGenerator && !isPaused;
  const result = hasGenerator
    ? 'WORKING...'
    : status === 'done'
      ? String(variables.status ?? 'done')
      : '—';
  const output =
    typeof variables.output === 'string' ? variables.output : undefined;

  const announcement =
    status === 'done'
      ? `Run complete. ${result}.`
      : stopped
        ? 'Run stopped.'
        : '';

  const codeViewer = (
    <CodeViewer
      data={{
        gen: () => algoData.gen(array, target),
        algorithmTraceCode: algoData.algorithmTraceCode,
        complexity: algoData.complexity,
      }}
      activeLine={activeLine}
      variables={variables}
    />
  );

  const statCards = (
    <>
      <StatCard label="Operation" value={operation} highlight={isRunning} />
      <StatCard label="Result" value={result} highlight={found !== null} />
      <StatCard label="Nodes" value={array.length} />
    </>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <NavHeader title="Tree Pulse" subtitle="Binary Search Tree" />
      <div className="flex-1 overflow-y-auto space-y-4 py-4 pb-20">
        <div className="hidden lg:block">{codeViewer}</div>
        <div className="hidden lg:block">
          <TelemetryLog history={history} />
        </div>
      </div>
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
            <div
              role="group"
              aria-label="Operation"
              className="grid grid-cols-3 sm:grid-cols-6 gap-2 pb-2 lg:pt-4"
            >
              {TREE_OPERATIONS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={operation === name}
                  disabled={hasGenerator}
                  onClick={() => selectOperation(name)}
                  className={`py-2 rounded-lg text-xs font-bold uppercase transition-colors touch-target disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 ${
                    operation === name
                      ? 'bg-primary-500 text-surface-950'
                      : 'bg-surface-800 text-surface-300 hover:bg-surface-700'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="flex px-1 pb-1">
              <MuteButton muted={muted} onToggle={toggleMute} />
            </div>
            <ControlPanel
              viewMode={algoData.needsValue ? 'Tree' : undefined}
              targetValue={target}
              onTargetChange={(val) => {
                stopSimulation();
                setNotice('');
                setStopped(false);
                setTypedTarget(val);
              }}
              size={array.length}
              maxSize={MAX_TREE_NODES}
              sizeShower={true}
              speed={speed}
              isPaused={isPaused}
              isBenchmarking={false}
              hideBenchmark
              hideFewUnique
              hasGenerator={hasGenerator}
              currentArray={array}
              onSpeedChange={setSpeed}
              onSizeChange={(n) => {
                setRandomSize(n);
                generate(n);
              }}
              onStepBack={stepBackward}
              onStepForward={handleStepForward}
              onShuffle={() => {
                // The same values inserted in a random order give a new shape
                const order = randomValues(99).filter((v) => v <= array.length);
                loadTree(order.map((position) => array[position - 1]));
              }}
              onGenerate={() => generate(randomSize)}
              onGeneratePattern={(pattern) => {
                const values = randomValues(randomSize);
                if (pattern !== 'few-unique') values.sort((a, b) => a - b);
                if (pattern === 'reversed') values.reverse();
                if (pattern === 'nearly') {
                  for (let i = 1; i < values.length; i += 4) {
                    [values[i - 1], values[i]] = [values[i], values[i - 1]];
                  }
                }
                newTarget();
                loadTree(values);
              }}
              onManualUpdate={(input) => {
                // ControlPanel has already validated the input
                const unique = [...new Set(JSON.parse(input) as number[])];
                newTarget();
                loadTree(unique.slice(0, MAX_TREE_NODES));
                if (unique.length > MAX_TREE_NODES) {
                  setNotice(
                    `Only the first ${MAX_TREE_NODES} different values were used.`,
                  );
                }
              }}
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
        <TreeVisualizer
          values={array}
          comparing={comparing}
          visited={visited}
          found={found}
          currentLabel={algoData.needsValue ? 'Comparing' : 'Current'}
          foundLabel={operation === 'Insert' ? 'Inserted' : 'Found'}
        />
        <p className="mt-2 text-xs text-surface-400">
          Manual input is inserted in order with duplicates skipped (up to{' '}
          {MAX_TREE_NODES} nodes), then listed in preorder.
        </p>
        {output !== undefined && (
          <p className="mt-2 text-sm font-mono text-surface-200 break-words">
            Output: {output || '—'}
          </p>
        )}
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
      title="Tree Pulse"
      subtitle="Binary Search Tree"
      sidebar={sidebarContent}
      main={mainContent}
    />
  );
}
