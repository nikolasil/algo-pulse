'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { searchAlgorithms } from '@/hooks/algorithms/searchingAlgorithms';
import type { SearchAlgorithmType } from '@/hooks/algorithms/searchingAlgorithms';
import { getSearchCases } from '@/hooks/algorithms/caseInputs';
import { explainStep, hasExplanations } from '@/hooks/algorithms/explain';
import { ACTION_VERBS } from '@/app/algorithms/actionVerbs';
import { BenchmarkModal } from '@/components/BenchmarkModal';
import type { RawBenchmarkData } from '@/components/BenchmarkModal';
import { CaseButtons } from '@/components/CaseButtons';
import { CodeViewer } from '@/components/CodeViewer';
import { ControlPanel } from '@/components/ControlPanel';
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
import { useSearchingLogic } from '@/hooks/useSearchingLogic';
import { useQuiz } from '@/hooks/useQuiz';
import { useStopwatch } from '@/hooks/useStopwatch';

const toSorted = (values: number[]) => [...values].sort((a, b) => a - b);

export default function SearchingPage() {
  const [arraySize, setArraySize] = useState(30);
  const [typedTarget, setTypedTarget] = useState<number | null>(null);
  // Picks the default target; renewed together with the data
  const [targetPick, setTargetPick] = useState(Math.random);
  const hasInitialized = useRef(false);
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
    selectAlgorithm: saveAlgorithm,
    isBenchmarking,
    setIsBenchmarking,
    history,
    setHistory,
    benchmarkData,
    setBenchmarkData,
    getAlgoData,
  } = useSearchingLogic();

  const {
    array,
    setArray,
    isPaused,
    setSpeed,
    speed,
    comparing,
    action,
    found,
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

  // Everything but linear search needs sorted input. A benchmark compares all
  // of them on the same sorted copy.
  const needsSorted = algorithm !== 'Linear';
  const data = needsSorted || isBenchmarking ? toSorted(array) : array;

  // Taken from the sorted values, so shuffling does not change it
  const target =
    typedTarget ??
    toSorted(array)[Math.floor(targetPick * array.length)] ??
    0;

  const newTarget = () => {
    setTypedTarget(null);
    setTargetPick(Math.random());
  };

  useEffect(() => {
    if (!hasInitialized.current) {
      generateRandom(arraySize);
      hasInitialized.current = true;
    }
  }, [generateRandom, arraySize]);

  const shownStep = { line: activeLine, action, variables, array: data, target };
  const quiz = useQuiz(algorithm, shownStep, { isPaused, isBenchmarking });

  // Highlights refer to the old order, so they are cleared with the selection
  const selectAlgorithm = (next: SearchAlgorithmType) => {
    stopSimulation();
    quiz.reset();
    saveAlgorithm(next);
  };

  const createRun = useCallback(
    () => getAlgoData(algorithm).gen({ array: [...data], target }),
    [algorithm, data, target, getAlgoData],
  );

  // The hook's own array may be unsorted, so pitch from the values on screen
  const playShown = (shown: number[]) => (_: number, index: number) =>
    playTone(shown[index]);

  const handleExecute = async () => {
    unlock();
    setNotice('');
    if (quiz.isActive) {
      // Not timed or logged: most of the time goes into thinking
      isTimedRef.current = false;
      stopwatch.reset();
      quiz.reset();
      await runSimulation(createRun(), playShown(data), quiz.pauseAt);
      return;
    }
    isTimedRef.current = true;
    stopwatch.start();
    if (!(await runSimulation(createRun(), playShown(data)))) return;

    const time = Math.round(stopwatch.pause());
    setHistory((prev) => [
      {
        id: Date.now(),
        algorithm,
        size: data.length,
        time,
        success: data.includes(target),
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
    if (await runSimulation(generatorRef.current, playShown(data), quiz.pauseAt)) {
      stopwatch.pause();
    }
  };

  const handleStepStart = () => {
    unlock();
    setNotice('');
    isTimedRef.current = false;
    stopwatch.reset();
    quiz.reset();
    startStepByStep(createRun());
    stepForward();
  };

  const handleStop = () => {
    stopwatch.pause();
    if (benchmark.end()) {
      setNotice('Comparison stopped.');
      return;
    }
    setNotice('Search stopped.');
    stopSimulation();
  };

  const runBenchmark = async (isVisual: boolean) => {
    if (isVisual) unlock();
    const sorted = toSorted(array);
    const originalAlgorithm = algorithm;
    const originalSpeed = speed;
    const token = benchmark.begin(() => {
      stopSimulation();
      setAlgorithm(originalAlgorithm);
      setSpeed(originalSpeed);
      setIsBenchmarking(false);
    });
    setIsBenchmarking(true);
    comparisonPause.begin(isVisual);
    setNotice('');
    isTimedRef.current = false;
    stopSimulation();
    if (isVisual) setSpeed(0);
    const results: RawBenchmarkData[] = [];

    for (const algo of searchAlgorithms) {
      setAlgorithm(algo);
      await wait(isVisual ? 400 : 30); // lets the page paint and Stop work
      if (token.cancelled) return;

      const { gen, complexity } = getAlgoData(algo);
      const create = () => gen({ array: [...sorted], target });
      let success = false;
      const time = await timeRun(
        create,
        () => token.cancelled,
        (step) => {
          if (step.found !== undefined) success = true;
        },
      );
      if (time === null) return;
      const work = await countWork(create);

      await comparisonPause.waitWhilePaused(() => token.cancelled);
      if (token.cancelled) return;
      if (isVisual && !(await runSimulation(create(), playShown(sorted)))) {
        return;
      }
      results.push({
        name: algo,
        time,
        work,
        complexity: complexity.average,
        success,
        size: sorted.length,
      });
    }

    setBenchmarkData(results);
    const fastest = results.reduce((a, b) => (b.time < a.time ? b : a));
    setNotice(`Comparison finished. Fastest: ${fastest.name}.`);
    setHistory((prev) => [
      ...results.map((r) => ({
        id: Date.now() + Math.random(),
        algorithm: r.name,
        size: sorted.length,
        time: r.time,
        success: r.success,
        timing: 'benchmark' as const,
      })),
      ...prev,
    ]);
    benchmark.end();
  };

  const isScanning = hasGenerator && !isPaused;
  const result =
    found !== null
      ? `FOUND: ${found}`
      : status === 'done'
        ? 'NOT FOUND'
        : hasGenerator
          ? 'SEARCHING...'
          : '—';

  const traceLine = getAlgoData(algorithm)
    .algorithmTraceCode.split('\n')
    [activeLine - 1]?.trim();
  const compared = (comparing ?? []).map((i) => data[i]).join(' and ');
  const caption = [
    action &&
      compared &&
      `${ACTION_VERBS[action]} ${compared}${action === 'compare' ? ` with target ${target}` : ''}`,
    traceLine,
  ]
    .filter(Boolean)
    .join(' · ');
  const announcement = isBenchmarking
    ? ''
    : status === 'done'
      ? found !== null
        ? `Search complete. ${target} found at index ${found}.`
        : `Search complete. ${target} not found.`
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
      <StatCard
        label="Phase"
        value={
          isBenchmarking
            ? 'BENCHMARK'
            : isScanning
              ? 'SCANNING'
              : hasGenerator
                ? 'PAUSED'
                : 'IDLE'
        }
        highlight={isScanning}
      />
      <StatCard label="Result" value={result} highlight={found !== null} />
      <StatCard label="Elements" value={data.length} />
    </>
  );

  const algorithmPicker = (
    <SelectionAlgorithm
      algorithm={algorithm}
      setAlgorithm={selectAlgorithm}
      algorithmOptions={searchAlgorithms}
      hasGenerator={hasGenerator}
      isBenchmarking={isBenchmarking}
    />
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <NavHeader title="Search Pulse" subtitle="Diagnostic Engine" />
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
              cases={getSearchCases(algorithm, arraySize)}
              disabled={hasGenerator || isBenchmarking}
              onSelect={({ array: values, target: value }) => {
                stopSimulation();
                setArray(values);
                setTypedTarget(value ?? null);
              }}
            />
            <QuizToggle
              quiz={quiz}
              disabled={hasGenerator || isBenchmarking}
              size={data.length}
            />
            <div className="flex px-1 pb-1">
              <MuteButton muted={muted} onToggle={toggleMute} />
            </div>
            <ControlPanel
              isSearch={true}
              targetValue={target}
              onTargetChange={(val) => {
                stopSimulation();
                setTypedTarget(val);
              }}
              size={arraySize}
              sizeShower={true}
              speed={speed}
              isPaused={isBenchmarking ? comparisonPause.paused : isPaused}
              canPause={canPause}
              isBenchmarking={isBenchmarking}
              hasGenerator={hasGenerator}
              currentArray={data}
              onSpeedChange={setSpeed}
              onSizeChange={(n) => {
                setArraySize(n);
                newTarget();
                generateRandom(n);
              }}
              onStepBack={stepBackward}
              onStepForward={stepForward}
              onShuffle={shuffleArray}
              onGenerate={() => {
                newTarget();
                generateRandom(arraySize);
              }}
              onGeneratePattern={(p) => {
                newTarget();
                generatePattern(arraySize, p);
              }}
              onManualUpdate={(input) => {
                // ControlPanel has already validated the input
                const values = JSON.parse(input) as number[];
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
        {needsSorted && (
          <p className="mb-2 text-xs text-surface-400">
            {algorithm} search needs sorted data, so the values are shown
            sorted.
          </p>
        )}
        <BarVisualizerContainer
          data={data}
          comparing={comparing}
          action={action}
          found={found !== null ? [found] : []}
          range={range}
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

      {/* Desktop Stats */}
      <div className="hidden lg:block p-4 border-t border-surface-800">
        <StatDashboard>
          {statCards}
          <StatCard
            label="Complexity"
            value={getAlgoData(algorithm).complexity.average}
          />
        </StatDashboard>
      </div>
    </div>
  );

  return (
    <LayoutWrapper
      title="Search Pulse"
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
