'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { sortingAlgorithms } from '@/hooks/algorithms/sortingAlgorithms';
import type { SortingAlgorithmType } from '@/hooks/algorithms/sortingAlgorithms';
import { getSortingCases } from '@/hooks/algorithms/caseInputs';
import { explainStep, hasExplanations } from '@/hooks/algorithms/explain';
import { ACTION_VERBS } from '@/app/algorithms/actionVerbs';
import { BenchmarkModal } from '@/components/BenchmarkModal';
import type { RawBenchmarkData } from '@/components/BenchmarkModal';
import { CaseButtons } from '@/components/CaseButtons';
import { CodeViewer } from '@/components/CodeViewer';
import { ControlPanel } from '@/components/ControlPanel';
import { ElapsedTime } from '@/components/ElapsedTime';
import { LayoutWrapper } from '@/components/LayoutWrapper';
import { MuteButton } from '@/components/MuteButton';
import { NavHeader } from '@/components/NavHeader';
import { QuizPanel } from '@/components/QuizPanel';
import { QuizToggle } from '@/components/QuizToggle';
import { SelectionAlgorithm } from '@/components/SelectionAlgorithm';
import { StatCard, StatDashboard } from '@/components/StatCard';
import { StepExplanation } from '@/components/StepExplanation';
import { TelemetryLog } from '@/components/TelemetryLog';
import { BarVisualizerContainer } from '@/components/vizualizer/BarVizualizer';
import { WorkspacePanels } from '@/components/WorkspacePanels';
import {
  countWork,
  timeRun,
  useBenchmarkToken,
  wait,
} from '@/hooks/benchmark';
import { useAlgorithm } from '@/hooks/useAlgorithm';
import { useBenchmarkPause } from '@/hooks/useBenchmarkPause';
import { useAudio } from '@/hooks/useAudio';
import { useSortingLogic } from '@/hooks/useSortingLogic';
import { useQuiz } from '@/hooks/useQuiz';
import { useStopwatch } from '@/hooks/useStopwatch';

/** What the `pivot` bar stands for, where it is not a pivot. */
const PIVOT_LABELS: Partial<Record<SortingAlgorithmType, string>> = {
  Insertion: 'Key',
  Selection: 'Current position',
};

export default function SortingPage() {
  const [arraySize, setArraySize] = useState(30);
  const hasInitialized = useRef(false);
  /** The array the current run started with, restored by Stop. */
  const runStartRef = useRef<number[]>([]);
  const isTimedRef = useRef(false);
  /** Announced to screen readers after a stop or a comparison. */
  const [notice, setNotice] = useState('');

  const stopwatch = useStopwatch();
  const benchmark = useBenchmarkToken();
  const comparisonPause = useBenchmarkPause();
  const { playTone, unlock, muted, toggleMute } = useAudio();
  const {
    algorithm,
    setAlgorithm,
    selectAlgorithm,
    isBenchmarking,
    setIsBenchmarking,
    benchmarkData,
    setBenchmarkData,
    history,
    setHistory,
    getAlgoData,
  } = useSortingLogic();

  const {
    array,
    setArray,
    isPaused,
    setSpeed,
    speed,
    comparing,
    action,
    pivot,
    range,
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
    generateRandom,
    generatePattern,
    shuffleArray,
    generatorRef,
  } = useAlgorithm([]);

  useEffect(() => {
    if (!hasInitialized.current) {
      generateRandom(arraySize);
      hasInitialized.current = true;
    }
  }, [generateRandom, arraySize]);

  const shownStep = { line: activeLine, action, variables, array: array };
  const quiz = useQuiz(algorithm, shownStep, { isPaused, isBenchmarking });

  const createRun = useCallback(
    (input: number[]) => getAlgoData(algorithm).gen({ array: [...input] }),
    [algorithm, getAlgoData],
  );

  /** The data to sort. After a finished run that is its input, not its result. */
  const restoreInput = () => {
    if (status !== 'done') return array;
    setArray(runStartRef.current);
    return runStartRef.current;
  };

  const handleExecute = async () => {
    unlock();
    setNotice('');
    const input = restoreInput();
    runStartRef.current = [...input];
    if (quiz.isActive) {
      // Not timed or logged: most of the time goes into thinking
      isTimedRef.current = false;
      stopwatch.reset();
      quiz.reset();
      await runSimulation(createRun(input), playTone, quiz.pauseAt);
      return;
    }
    isTimedRef.current = true;
    stopwatch.start();
    if (!(await runSimulation(createRun(input), playTone))) return;

    const time = Math.round(stopwatch.pause());
    setHistory((prev) => [
      {
        id: Date.now(),
        algorithm,
        size: input.length,
        time,
        timing: 'animated',
      },
      ...prev,
    ]);
  };

  const handleTogglePause = async () => {
    if (isBenchmarking) {
      const paused = comparisonPause.toggle();
      // The current run, if any, follows the comparison
      if (hasGenerator && paused !== isPaused) togglePause();
      return;
    }
    if (!isPaused || !generatorRef.current) {
      togglePause();
      stopwatch.pause();
      return;
    }
    unlock();
    if (isTimedRef.current) stopwatch.resume();
    // True only when this call owns the run, i.e. it was started by stepping
    if (await runSimulation(generatorRef.current, playTone, quiz.pauseAt)) stopwatch.pause();
  };

  const handleStepStart = () => {
    unlock();
    setNotice('');
    const input = restoreInput();
    runStartRef.current = [...input];
    isTimedRef.current = false;
    stopwatch.reset();
    quiz.reset();
    startStepByStep(createRun(input));
    stepForward();
  };

  /** New data, so the last run's time no longer applies. */
  const replaceData = (change: () => void) => {
    stopwatch.reset();
    change();
  };

  const handleStop = () => {
    stopwatch.pause();
    if (benchmark.end()) {
      setNotice('Comparison stopped.');
      return;
    }
    setNotice('Sorting stopped.');
    stopSimulation();
    setArray(runStartRef.current);
  };

  const runBenchmark = async (isVisual: boolean) => {
    if (isVisual) unlock();
    const original = [...restoreInput()];
    const originalAlgorithm = algorithm;
    const originalSpeed = speed;
    const token = benchmark.begin(() => {
      stopSimulation();
      setArray(original);
      setAlgorithm(originalAlgorithm);
      setSpeed(originalSpeed);
      setIsBenchmarking(false);
    });
    setIsBenchmarking(true);
    comparisonPause.begin(isVisual);
    setNotice('');
    isTimedRef.current = false;
    stopSimulation();
    stopwatch.reset();
    if (isVisual) setSpeed(0);
    const results: RawBenchmarkData[] = [];

    for (const algo of sortingAlgorithms) {
      setAlgorithm(algo);
      setArray(original);
      await wait(isVisual ? 500 : 30); // lets the page paint and Stop work
      if (token.cancelled) return;

      const { gen, complexity } = getAlgoData(algo);
      const create = () => gen({ array: [...original] });
      const time = await timeRun(create, () => token.cancelled);
      if (time === null) return;
      const work = await countWork(create);

      await comparisonPause.waitWhilePaused(() => token.cancelled);
      if (token.cancelled) return;
      if (isVisual && !(await runSimulation(create(), playTone))) return;
      results.push({
        name: algo,
        time,
        work,
        complexity: complexity.average,
        size: original.length,
      });
    }

    setBenchmarkData(results);
    const fastest = results.reduce((a, b) => (b.time < a.time ? b : a));
    setNotice(`Comparison finished. Fastest: ${fastest.name}.`);
    setHistory((prev) => [
      ...results.map((r) => ({
        id: Date.now() + Math.random(),
        algorithm: r.name,
        size: original.length,
        time: r.time,
        timing: 'benchmark' as const,
      })),
      ...prev,
    ]);
    benchmark.end();
  };

  const { complexity } = getAlgoData(algorithm);
  const phase = isBenchmarking
    ? 'BENCHMARK'
    : hasGenerator
      ? isPaused
        ? 'PAUSED'
        : 'RUNNING'
      : 'IDLE';

  const isSorted =
    status === 'done' && array.every((v, i) => i === 0 || array[i - 1] <= v);
  const traceLine = getAlgoData(algorithm)
    .algorithmTraceCode.split('\n')
    [activeLine - 1]?.trim();
  const compared = (comparing ?? []).map((i) => array[i]).join(' and ');
  const caption = [
    action && compared && `${ACTION_VERBS[action]} ${compared}`,
    traceLine,
  ]
    .filter(Boolean)
    .join(' · ');
  const announcement = isBenchmarking
    ? ''
    : status === 'done'
      ? `Sorting complete. ${array.length} elements sorted.`
      : notice;

  const canPause = isBenchmarking ? comparisonPause.canPause : hasGenerator;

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
        label="Phase"
        value={phase}
        highlight={hasGenerator && !isPaused}
      />
      <StatCard label="Time" value={<ElapsedTime stopwatch={stopwatch} />} />
      <StatCard label="Elements" value={array.length} />
    </>
  );

  const algorithmPicker = (
    <SelectionAlgorithm
      algorithm={algorithm}
      setAlgorithm={(next) => {
        stopSimulation();
        stopwatch.reset();
        restoreInput();
        quiz.reset();
        selectAlgorithm(next);
      }}
      algorithmOptions={sortingAlgorithms}
      hasGenerator={hasGenerator}
      isBenchmarking={isBenchmarking}
    />
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <NavHeader title="Sort Pulse" subtitle="Diagnostic Engine" />
      <div className="flex-1 overflow-y-auto space-y-4 pb-20">
        {algorithmPicker}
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
        controls={
          <>
            {/* Large screens have it in the sidebar */}
            <div className="mb-4 space-y-4 lg:hidden">{algorithmPicker}</div>
            <CaseButtons
              cases={getSortingCases(algorithm, arraySize)}
              disabled={hasGenerator || isBenchmarking}
              onSelect={({ array: values }) =>
                replaceData(() => {
                  stopSimulation();
                  setArray(values);
                })}
            />
            <QuizToggle
              quiz={quiz}
              disabled={hasGenerator || isBenchmarking}
              size={array.length}
            />
            <div className="flex px-1 pb-1">
              <MuteButton muted={muted} onToggle={toggleMute} />
            </div>
            <ControlPanel
              size={arraySize}
              maxSize={100}
              sizeShower={true}
              speed={speed}
              isPaused={isBenchmarking ? comparisonPause.paused : isPaused}
              canPause={canPause}
              isBenchmarking={isBenchmarking}
              hasGenerator={hasGenerator}
              currentArray={array}
              onSpeedChange={setSpeed}
              onSizeChange={(n) => {
                setArraySize(n);
                replaceData(() => generateRandom(n));
              }}
              onStepBack={stepBackward}
              onStepForward={stepForward}
              onShuffle={() => replaceData(shuffleArray)}
              onGenerate={() => replaceData(() => generateRandom(arraySize))}
              onGeneratePattern={(p) =>
                replaceData(() => generatePattern(arraySize, p))
              }
              onManualUpdate={(input) => {
                // ControlPanel has already validated the input
                const values = JSON.parse(input) as number[];
                stopwatch.reset();
                stopSimulation();
                setArray(values);
                setArraySize(values.length);
              }}
              onQuickBenchmark={() => runBenchmark(false)}
              onVisualRun={() => runBenchmark(true)}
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
        run={{
          active: hasGenerator || isBenchmarking,
          isPaused: isBenchmarking
            ? comparisonPause.paused
            : hasGenerator && isPaused,
          canPause,
          onTogglePause: handleTogglePause,
          onStop: handleStop,
          canStep: hasGenerator && isPaused && !isBenchmarking,
          onStepBack: stepBackward,
          onStepForward: stepForward,
        }}
      >
        <BarVisualizerContainer
          data={array}
          comparing={comparing}
          action={action}
          pivot={pivot}
          pivotLabel={PIVOT_LABELS[algorithm]}
          range={range}
          sorted={isSorted}
          caption={caption || '\u00a0'}
          className="min-h-[200px] lg:min-h-[300px]"
        />
        {quiz.isActive ? (
          <QuizPanel
            quiz={quiz}
            explanation={explainStep(algorithm, shownStep)}
            onContinue={handleTogglePause}
          />
        ) : (
          hasExplanations(algorithm) && (
            <StepExplanation
              text={explainStep(algorithm, shownStep)}
              announce={hasGenerator && isPaused}
            />
          )
        )}
      </WorkspacePanels>

      {/* Desktop Stats Bar */}
      <div className="hidden lg:block p-4 border-t border-surface-800">
        <StatDashboard>
          {statCards}
          <StatCard label="Complexity" value={complexity.average} />
          <StatCard label="Delay" value={`${speed}ms`} />
        </StatDashboard>
      </div>
    </div>
  );

  return (
    <LayoutWrapper
      title="Sort Pulse"
      subtitle="Diagnostic Engine"
      sidebar={sidebarContent}
      main={mainContent}
    >
      {benchmarkData.length > 0 && (
        <BenchmarkModal
          data={benchmarkData}
          onClose={() => setBenchmarkData([])}
          onReRun={() => {
            setBenchmarkData([]);
            runBenchmark(false);
          }}
        />
      )}
    </LayoutWrapper>
  );
}
