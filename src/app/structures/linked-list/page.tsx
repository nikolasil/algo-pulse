'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CodeViewer } from '@/components/CodeViewer';
import { ControlPanel } from '@/components/ControlPanel';
import { LayoutWrapper } from '@/components/LayoutWrapper';
import { NavHeader } from '@/components/NavHeader';
import { OperationPicker } from '@/components/OperationPicker';
import { StatCard, StatDashboard } from '@/components/StatCard';
import { TelemetryLog } from '@/components/TelemetryLog';
import { ListVisualizer } from '@/components/vizualizer/ListVisualizer';
import { WorkspacePanels } from '@/components/WorkspacePanels';
import { useAlgorithm } from '@/hooks/useAlgorithm';
import { describeListRun, useListLogic } from '@/hooks/useListLogic';
import { useStopwatch } from '@/hooks/useStopwatch';
import {
  buildList,
  LIST_OPERATIONS,
  listAlgorithms,
  MAX_LIST_NODES,
  randomListValues,
  resultValues,
} from '@/structures/listAlgorithms';
import type { ListOperation } from '@/structures/listAlgorithms';

const DEFAULT_SIZE = 7;
const DEFAULT_SPEED = 400;
const MAX_VALUE = 999;
const pickRandom = () => Math.random();

const FOUND_LABELS: Record<ListOperation, string> = {
  Reversal: 'Result',
  'Find Cycle': 'Cycle start',
  Insert: 'New node',
  Delete: 'To delete',
};

interface ChoiceProps {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}

const Choice = ({
  label,
  value,
  disabled,
  onChange,
  children,
}: ChoiceProps) => {
  const id = useId();
  return (
    <div className="mb-2 flex items-center gap-2">
      <label
        htmlFor={id}
        className="shrink-0 text-xs font-medium text-surface-400 uppercase tracking-wide"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 max-w-xs flex-1 min-h-11 lg:min-h-9 bg-surface-800 border border-surface-700 rounded-lg px-3 text-sm text-primary-400 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
      >
        {children}
      </select>
    </div>
  );
};

export default function LinkedListPage() {
  const [values, setValues] = useState<number[]>([]);
  const [randomSize, setRandomSize] = useState(DEFAULT_SIZE);
  const [typedTarget, setTypedTarget] = useState<number | null>(null);
  // Picks the default target; renewed together with the data
  const [targetPick, setTargetPick] = useState(Math.random);
  // undefined is the default, a position in the middle
  const [cycleChoice, setCycleChoice] = useState<number | null>();
  const [indexChoice, setIndexChoice] = useState<number>();
  const [notice, setNotice] = useState('');
  const [stopped, setStopped] = useState(false);
  const hasInitialized = useRef(false);
  /** The list the current run leaves behind once it finishes. */
  const resultRef = useRef<number[] | null>(null);
  /** What to log when the current run finishes; null while only stepping. */
  const pendingLogRef = useRef<(() => void) | null>(null);
  /** The run started by stepping that has not been finished yet. */
  const steppedRunRef = useRef<unknown>(null);

  const stopwatch = useStopwatch();
  const { operation, setOperation, history, setHistory } = useListLogic();

  const {
    setSpeed,
    speed,
    isPaused,
    status,
    activeLine,
    variables,
    list,
    runSimulation,
    stopSimulation,
    togglePause,
    stepForward,
    stepBackward,
    startStepByStep,
    hasGenerator,
    generatorRef,
  } = useAlgorithm([]);

  const algoData = listAlgorithms[operation];
  const length = values.length;
  const cycleTo =
    cycleChoice === undefined
      ? length
        ? Math.floor((length - 1) / 2)
        : null
      : cycleChoice;
  const index = indexChoice ?? Math.floor(length / 2);

  // Delete defaults to a value that is in the list, Insert to one that is not
  const unused = Array.from({ length: 99 }, (_, i) => i + 1).filter(
    (value) => !values.includes(value),
  );
  const target =
    typedTarget ??
    (operation === 'Delete'
      ? (values[Math.floor(targetPick * length)] ?? 1)
      : unused[Math.floor(targetPick * unused.length)]);

  const newTarget = () => {
    setTypedTarget(null);
    setTargetPick(pickRandom());
  };

  /** Stores a list; choices made for another size no longer apply. */
  const storeValues = (next: number[]) => {
    if (next.length !== values.length) {
      setCycleChoice(undefined);
      setIndexChoice(undefined);
    }
    setValues(next);
  };

  /** Ends any run before the data or its settings change. */
  const reset = () => {
    stopSimulation();
    setNotice('');
    setStopped(false);
  };

  const loadValues = (next: number[]) => {
    reset();
    newTarget();
    storeValues(next);
  };

  const initialize = useCallback(() => {
    setSpeed(DEFAULT_SPEED);
    setValues(randomListValues(DEFAULT_SIZE));
  }, [setSpeed]);

  useEffect(() => {
    if (!hasInitialized.current) {
      initialize();
      hasInitialized.current = true;
    }
  }, [initialize]);

  const selectOperation = (next: ListOperation) => {
    reset();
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
      if (operation === 'Insert' && length >= MAX_LIST_NODES) {
        setNotice(`The list is full (${MAX_LIST_NODES} nodes). Delete one.`);
        return null;
      }
      // Pinned, so that the default does not move while the list changes
      setTypedTarget(target);
    }
    setNotice('');
    setStopped(false);
    const input = { values: [...values], cycleTo, value: target, index };
    resultRef.current = resultValues(operation, input);
    return { input, run: algoData.gen(input) };
  };

  const finishRun = () => {
    steppedRunRef.current = null;
    stopwatch.pause();
    pendingLogRef.current?.();
    pendingLogRef.current = null;
    // The final picture stays up; the data behind it catches up
    if (resultRef.current) storeValues(resultRef.current);
    resultRef.current = null;
    if (algoData.needsValue) newTarget();
  };

  const handleExecute = async () => {
    const created = createRun();
    if (!created) return;
    const entry = {
      algorithm: operation,
      size: length,
      ...describeListRun(operation, created.input),
    };
    pendingLogRef.current = () => {
      const time = Math.round(stopwatch.pause());
      setHistory((prev) => [{ id: Date.now(), time, ...entry }, ...prev]);
    };
    stopwatch.start();
    if (await runSimulation(created.run)) finishRun();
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
    const created = createRun();
    if (!created) return;
    pendingLogRef.current = null;
    stopwatch.reset();
    startStepByStep(created.run);
    steppedRunRef.current = created.run;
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

  // The stored list only changes when a run finishes, so it needs no restoring
  const handleStop = () => {
    stopwatch.pause();
    pendingLogRef.current = null;
    steppedRunRef.current = null;
    resultRef.current = null;
    setStopped(true);
    stopSimulation();
  };

  const scene =
    list ??
    buildList(values, {
      doubly: algoData.doubly,
      cycleTo: operation === 'Find Cycle' ? cycleTo : null,
    });

  const isRunning = hasGenerator && !isPaused;
  const result = hasGenerator
    ? 'WORKING...'
    : status === 'done'
      ? String(variables.status ?? 'done')
      : '—';
  const announcement =
    status === 'done'
      ? `Run complete. ${result}.`
      : stopped
        ? 'Run stopped.'
        : '';
  const traceLine = algoData.algorithmTraceCode
    .split('\n')
    [activeLine - 1]?.trim();

  const codeViewer = (
    <CodeViewer
      data={algoData}
      activeLine={activeLine}
      variables={variables}
    />
  );

  const statCards = (
    <>
      <StatCard label="Operation" value={operation} highlight={isRunning} />
      <StatCard label="Result" value={result} />
      <StatCard label="Nodes" value={scene.nodes.length} />
    </>
  );

  const runOption =
    operation === 'Find Cycle' ? (
      <Choice
        label="Cycle back to"
        value={cycleTo === null ? 'none' : String(cycleTo)}
        disabled={hasGenerator}
        onChange={(choice) => {
          reset();
          setCycleChoice(choice === 'none' ? null : Number(choice));
        }}
      >
        <option value="none">None</option>
        {values.map((value, i) => (
          <option key={i} value={i}>
            Node {i + 1} (value {value})
          </option>
        ))}
      </Choice>
    ) : operation === 'Insert' ? (
      <Choice
        label="Insert at position"
        value={String(index)}
        disabled={hasGenerator}
        onChange={(choice) => {
          reset();
          setIndexChoice(Number(choice));
        }}
      >
        {Array.from({ length: length + 1 }, (_, i) => (
          <option key={i} value={i}>
            {i}
            {i === 0
              ? ' (new head)'
              : i === length
                ? ' (new tail)'
                : ` (before ${values[i]})`}
          </option>
        ))}
      </Choice>
    ) : undefined;

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <NavHeader title="List Pulse" subtitle="Linked Structures" />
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
            <OperationPicker
              operations={LIST_OPERATIONS}
              value={operation}
              disabled={hasGenerator}
              onSelect={selectOperation}
            />
            <ControlPanel
              isSearch={algoData.needsValue}
              targetValue={target}
              onTargetChange={(val) => {
                reset();
                setTypedTarget(val);
              }}
              size={length}
              minSize={1}
              maxSize={MAX_LIST_NODES}
              sizeShower={true}
              sizeLabel="Nodes"
              itemUnit={length === 1 ? 'node' : 'nodes'}
              speed={speed}
              isPaused={isPaused}
              isBenchmarking={false}
              hideBenchmark
              hidePatterns
              hasGenerator={hasGenerator}
              currentArray={values}
              onSpeedChange={setSpeed}
              onSizeChange={(n) => {
                setRandomSize(n);
                loadValues(randomListValues(n));
              }}
              onStepBack={stepBackward}
              onStepForward={handleStepForward}
              onShuffle={() => {
                const shuffled = [...values];
                for (let i = shuffled.length - 1; i > 0; i--) {
                  const j = Math.floor(pickRandom() * (i + 1));
                  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                }
                loadValues(shuffled);
              }}
              onGenerate={() => loadValues(randomListValues(randomSize))}
              onGeneratePattern={() => {}}
              onManualUpdate={(input) => {
                // ControlPanel has already validated the input
                const typed = JSON.parse(input) as number[];
                loadValues(typed.slice(0, MAX_LIST_NODES));
                if (typed.length > MAX_LIST_NODES) {
                  setNotice(
                    `Only the first ${MAX_LIST_NODES} values were used.`,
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
        {runOption}
        <ListVisualizer
          scene={scene}
          caption={traceLine || '\u00a0'}
          foundLabel={FOUND_LABELS[operation]}
        />
        <p className="mt-2 text-xs text-surface-400">
          {algoData.doubly
            ? 'Doubly linked list with a head and a tail.'
            : 'Singly linked list.'}{' '}
          Up to {MAX_LIST_NODES} nodes.
        </p>
        {status === 'done' && typeof variables.status === 'string' && (
          <p className="mt-2 text-sm text-surface-200 break-words">
            Result: {variables.status}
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
      title="List Pulse"
      subtitle="Linked Structures"
      sidebar={sidebarContent}
      main={mainContent}
    />
  );
}
