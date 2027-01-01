'use client';
import { useState, useCallback, useEffect } from 'react';
import {
  linearSearch,
  linearSearchTraceCode,
  binarySearch,
  binarySearchTraceCode,
  jumpSearch,
  jumpSearchTraceCode,
  interpolationSearch,
  interpolationSearchTraceCode,
  exponentialSearch,
  exponentialSearchTraceCode,
  SearchStep,
  searchAlgorithms,
  searchComplexities,
  SearchInput,
  SearchAlgorithmType,
} from '@/hooks/algorithms/searchingAlgorithms';
import { RawBenchmarkData } from '@/components/BenchmarkModal';
import { LogItem } from '@/components/TelemetryLog';
import { Complexity } from '@/hooks/algorithms/general';

export function useSearchingLogic() {
  const [algorithm, setAlgorithm] = useState<SearchAlgorithmType>('Linear');
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [history, setHistory] = useState<LogItem[]>([]);
  const [benchmarkData, setBenchmarkData] = useState<RawBenchmarkData[]>([]);

  // The choice is kept in the URL, so it survives a reload and can be shared
  useEffect(() => {
    // Deferred: the server render cannot know the URL
    queueMicrotask(() => {
      const saved = new URLSearchParams(window.location.search).get('algo');
      const match = searchAlgorithms.find((a) => a === saved);
      if (match) setAlgorithm(match);
    });
  }, []);

  /** A choice made by the user. Benchmarks use `setAlgorithm` directly. */
  const selectAlgorithm = useCallback((next: SearchAlgorithmType) => {
    setAlgorithm(next);
    const url = new URL(window.location.href);
    url.searchParams.set('algo', next);
    window.history.replaceState(null, '', url);
  }, []);

  const getAlgoData = useCallback((type: SearchAlgorithmType) => {
    return createAlgoData(type);
  }, []);

  return {
    algorithm,
    setAlgorithm,
    selectAlgorithm,
    isBenchmarking,
    setIsBenchmarking,
    history,
    setHistory,
    benchmarkData,
    setBenchmarkData,
    getAlgoData,
  };
}

export type SearchingAlgoData = {
  gen: (input: SearchInput) => AsyncGenerator<SearchStep>;
  algorithmTraceCode: string;
  complexity: Complexity;
};

export function createAlgoData(type: SearchAlgorithmType): SearchingAlgoData {
  switch (type) {
    case 'Binary':
      return {
        gen: binarySearch,
        algorithmTraceCode: binarySearchTraceCode,
        complexity: searchComplexities.Binary,
      };
    case 'Jump':
      return {
        gen: jumpSearch,
        algorithmTraceCode: jumpSearchTraceCode,
        complexity: searchComplexities.Jump,
      };
    case 'Interpolation':
      return {
        gen: interpolationSearch,
        algorithmTraceCode: interpolationSearchTraceCode,
        complexity: searchComplexities.Interpolation,
      };
    case 'Exponential':
      return {
        gen: exponentialSearch,
        algorithmTraceCode: exponentialSearchTraceCode,
        complexity: searchComplexities.Exponential,
      };
    default:
      return {
        gen: linearSearch,
        algorithmTraceCode: linearSearchTraceCode,
        complexity: searchComplexities.Linear,
      };
  }
}
