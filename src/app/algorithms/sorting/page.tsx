'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { sortingAlgorithms } from '@/hooks/algorithms/sortingAlgorithms';
import { BenchmarkModal } from '@/components/BenchmarkModal';
import type { RawBenchmarkData } from '@/components/BenchmarkModal';
import { CodeViewer } from '@/components/CodeViewer';
import { ControlPanel } from '@/components/ControlPanel';
import { ElapsedTime } from '@/components/ElapsedTime';
import { LayoutWrapper } from '@/components/LayoutWrapper';
import { MuteButton } from '@/components/MuteButton';
import { NavHeader } from '@/components/NavHeader';
import { SelectionAlgorithm } from '@/components/SelectionAlgorithm';
import { StatCard, StatDashboard } from '@/components/StatCard';
import { TelemetryLog } from '@/components/TelemetryLog';
import { BarVisualizerContainer } from '@/components/vizualizer/BarVizualizer';
import { WorkspacePanels } from '@/components/WorkspacePanels';
import { timeRun, useBenchmarkToken, wait } from '@/hooks/benchmark';
import { useAlgorithm } from '@/hooks/useAlgorithm';
import { useAudio } from '@/hooks/useAudio';
import { useSortingLogic } from '@/hooks/useSortingLogic';
import { useStopwatch } from '@/hooks/useStopwatch';

export default function SortingPage() {
  const [arraySize, setArraySize] = useState(30);
  const hasInitialized = useRef(false);
  /** The array the current run started with, restored by Stop. */
  const runStartRef = useRef<number[]>([]);
  const isTimedRef = useRef(false);

  const stopwatch = useStopwatch();
  const benchmark = useBenchmarkToken();
  const { playTone, unlock, muted, toggleMute } = useAudio();
  const {
    algorithm,
    setAlgorithm,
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
    pivot,
    range,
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

  const createRun = useCallback(
    (input: number[]) => getAlgoData(algorithm).gen({ array: [...input] }),
    [algorithm, getAlgoData],
  );

  const handleExecute = async () => {
    unlock();
    runStartRef.current = [...array];
    isTimedRef.current = true;
    stopwatch.start();
    if (!(await runSimulation(createRun(array), playTone))) return;

    const time = Math.round(stopwatch.pause());
    setHistory((prev) => [
      { id: Date.now(), algorithm, size: array.length, time },
      ...prev,
    ]);
  };

  const handleTogglePause = async () => {
    if (!isPaused || !generatorRef.current) {
      togglePause();
      stopwatch.pause();
      return;
    }
    unlock();
    if (isTimedRef.current) stopwatch.resume();
    // True only when this call owns the run, i.e. it was started by stepping
    if (await runSimulation(generatorRef.current, playTone)) stopwatch.pause();
  };

  const handleStepStart = () => {
    unlock();
    runStartRef.current = [...array];
    isTimedRef.current = false;
    stopwatch.reset();
    startStepByStep(createRun(array));
    stepForward();
  };

  const handleStop = () => {
    stopwatch.pause();
    if (benchmark.end()) return;
    stopSimulation();
    setArray(runStartRef.current);
  };

  const runBenchmark = async (isVisual: boolean) => {
    if (isVisual) unlock();
    const original = [...array];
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

      if (isVisual && !(await runSimulation(create(), playTone))) return;
      results.push({
        name: algo,
        time,
        complexity: complexity.average,
        size: original.length,
      });
    }

    setBenchmarkData(results);
    setHistory((prev) => [
      ...results.map((r) => ({
        id: Date.now() + Math.random(),
        algorithm: r.name,
        size: original.length,
        time: r.time,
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

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <NavHeader title="Sort Pulse" subtitle="Diagnostic Engine" />
      <div className="flex-1 overflow-y-auto space-y-4 pb-20">
        <SelectionAlgorithm
          algorithm={algorithm}
          setAlgorithm={setAlgorithm}
          algorithmOptions={sortingAlgorithms}
          hasGenerator={hasGenerator}
          isBenchmarking={isBenchmarking}
        />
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
          <>
            <div className="flex px-1 pb-1">
              <MuteButton muted={muted} onToggle={toggleMute} />
            </div>
            <ControlPanel
              size={arraySize}
              maxSize={100}
              sizeShower={true}
              speed={speed}
              isPaused={isPaused && !(isBenchmarking && !hasGenerator)}
              isBenchmarking={isBenchmarking}
              hasGenerator={hasGenerator}
              currentArray={array}
              onSpeedChange={setSpeed}
              onSizeChange={(n) => {
                setArraySize(n);
                generateRandom(n);
              }}
              onStepBack={stepBackward}
              onStepForward={stepForward}
              onShuffle={shuffleArray}
              onGenerate={() => generateRandom(arraySize)}
              onGeneratePattern={(p) => generatePattern(arraySize, p)}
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
      >
        <BarVisualizerContainer
          data={array}
          comparing={comparing}
          pivot={pivot}
          range={range}
          className="min-h-[200px] lg:min-h-[300px]"
        />
      </WorkspacePanels>

      {/* Desktop Stats Bar */}
      <div className="hidden lg:block p-4 border-t border-surface-800">
        <StatDashboard>
          {statCards}
          <StatCard label="Complexity" value={complexity.average} />
          <StatCard label="Speed" value={`${speed}ms`} />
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
