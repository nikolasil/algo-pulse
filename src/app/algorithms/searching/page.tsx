'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SetStateAction } from 'react';
import { searchAlgorithms } from '@/hooks/algorithms/searchingAlgorithms';
import type { SearchAlgorithmType } from '@/hooks/algorithms/searchingAlgorithms';
import { BenchmarkModal } from '@/components/BenchmarkModal';
import type { RawBenchmarkData } from '@/components/BenchmarkModal';
import { CodeViewer } from '@/components/CodeViewer';
import { ControlPanel } from '@/components/ControlPanel';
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
import { useSearchingLogic } from '@/hooks/useSearchingLogic';
import { useStopwatch } from '@/hooks/useStopwatch';

const toSorted = (values: number[]) => [...values].sort((a, b) => a - b);

export default function SearchingPage() {
  const [arraySize, setArraySize] = useState(30);
  const [typedTarget, setTypedTarget] = useState<number | null>(null);
  // Picks the default target; renewed together with the data
  const [targetPick, setTargetPick] = useState(Math.random);
  const hasInitialized = useRef(false);
  const isTimedRef = useRef(false);

  const stopwatch = useStopwatch();
  const benchmark = useBenchmarkToken();
  const { playTone, unlock, muted, toggleMute } = useAudio();
  const {
    algorithm,
    setAlgorithm,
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

  // Highlights refer to the old order, so they are cleared with the selection
  const selectAlgorithm = (next: SetStateAction<SearchAlgorithmType>) => {
    stopSimulation();
    setAlgorithm(next);
  };

  const createRun = useCallback(
    () => getAlgoData(algorithm).gen({ array: [...data], target }),
    [algorithm, data, target, getAlgoData],
  );

  const handleExecute = async () => {
    unlock();
    isTimedRef.current = true;
    stopwatch.start();
    if (!(await runSimulation(createRun(), playTone))) return;

    const time = Math.round(stopwatch.pause());
    setHistory((prev) => [
      {
        id: Date.now(),
        algorithm,
        size: data.length,
        time,
        success: data.includes(target),
      },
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
    isTimedRef.current = false;
    stopwatch.reset();
    startStepByStep(createRun());
    stepForward();
  };

  const handleStop = () => {
    stopwatch.pause();
    if (!benchmark.end()) stopSimulation();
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

      if (isVisual && !(await runSimulation(create(), playTone))) return;
      results.push({
        name: algo,
        time,
        complexity: complexity.average,
        success,
        size: sorted.length,
      });
    }

    setBenchmarkData(results);
    setHistory((prev) => [
      ...results.map((r) => ({
        id: Date.now() + Math.random(),
        algorithm: r.name,
        size: sorted.length,
        time: r.time,
        success: r.success,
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
          isBenchmarking ? 'BENCHMARK' : isScanning ? 'SCANNING' : 'IDLE'
        }
        highlight={isScanning}
      />
      <StatCard label="Result" value={result} highlight={found !== null} />
      <StatCard label="Elements" value={data.length} />
    </>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <NavHeader title="Search Pulse" subtitle="Diagnostic Engine" />
      <div className="flex-1 overflow-y-auto space-y-4 pb-20">
        <SelectionAlgorithm
          algorithm={algorithm}
          setAlgorithm={selectAlgorithm}
          algorithmOptions={searchAlgorithms}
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
              isSearch={true}
              targetValue={target}
              onTargetChange={(val) => {
                stopSimulation();
                setTypedTarget(val);
              }}
              size={arraySize}
              sizeShower={true}
              speed={speed}
              isPaused={isPaused && !(isBenchmarking && !hasGenerator)}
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
          found={found !== null ? [found] : []}
          range={range}
          className="min-h-[200px] lg:min-h-[300px]"
        />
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
