'use client';
import { useState, useCallback, useEffect } from 'react';
import {
  bubbleSort,
  bubbleSortTraceCode,
  quickSort,
  quickSortTraceCode,
  mergeSort,
  mergeSortTraceCode,
  selectionSort,
  selectionSortTraceCode,
  insertionSort,
  insertionSortTraceCode,
  heapSort,
  heapSortTraceCode,
  shellSort,
  shellSortTraceCode,
  cocktailSort,
  cocktailSortTraceCode,
  gnomeSort,
  gnomeSortTraceCode,
  combSort,
  combSortTraceCode,
  countingSort,
  countingSortTraceCode,
  SortingAlgorithmType,
  sortingAlgorithms,
  sortingComplexities,
  SortStep,
  SortInput,
} from '@/hooks/algorithms/sortingAlgorithms';
import { RawBenchmarkData } from '@/components/BenchmarkModal';
import { LogItem } from '@/components/TelemetryLog';
import { Complexity } from '@/hooks/algorithms/general';

export function useSortingLogic() {
  const [algorithm, setAlgorithm] = useState<SortingAlgorithmType>('Bubble');
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [history, setHistory] = useState<LogItem[]>([]);
  const [benchmarkData, setBenchmarkData] = useState<RawBenchmarkData[]>([]);

  // The choice is kept in the URL, so it survives a reload and can be shared
  useEffect(() => {
    // Deferred: the server render cannot know the URL
    queueMicrotask(() => {
      const saved = new URLSearchParams(window.location.search).get('algo');
      const match = sortingAlgorithms.find((a) => a === saved);
      if (match) setAlgorithm(match);
    });
  }, []);

  /** A choice made by the user. Benchmarks use `setAlgorithm` directly. */
  const selectAlgorithm = useCallback((next: SortingAlgorithmType) => {
    setAlgorithm(next);
    const url = new URL(window.location.href);
    url.searchParams.set('algo', next);
    window.history.replaceState(null, '', url);
  }, []);

  const getAlgoData: (type: SortingAlgorithmType) => SortingAlgoData =
    useCallback((type: SortingAlgorithmType) => {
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

export type SortingAlgoData = {
  gen: (input: SortInput) => AsyncGenerator<SortStep>;
  algorithmTraceCode: string;
  complexity: Complexity;
};

export function createAlgoData(type: string): SortingAlgoData {
  switch (type) {
    case 'Quick':
      return {
        gen: quickSort,
        algorithmTraceCode: quickSortTraceCode,
        complexity: sortingComplexities.Quick,
      };
    case 'Merge':
      return {
        gen: mergeSort,
        algorithmTraceCode: mergeSortTraceCode,
        complexity: sortingComplexities.Merge,
      };
    case 'Selection':
      return {
        gen: selectionSort,
        algorithmTraceCode: selectionSortTraceCode,
        complexity: sortingComplexities.Selection,
      };
    case 'Insertion': {
      return {
        gen: insertionSort,
        algorithmTraceCode: insertionSortTraceCode,
        complexity: sortingComplexities.Insertion,
      };
    }
    case 'Heap': {
      return {
        gen: heapSort,
        algorithmTraceCode: heapSortTraceCode,
        complexity: sortingComplexities.Heap,
      };
    }
    case 'Shell': {
      return {
        gen: shellSort,
        algorithmTraceCode: shellSortTraceCode,
        complexity: sortingComplexities.Shell,
      };
    }
    case 'Cocktail': {
      return {
        gen: cocktailSort,
        algorithmTraceCode: cocktailSortTraceCode,
        complexity: sortingComplexities.Cocktail,
      };
    }
    case 'Gnome': {
      return {
        gen: gnomeSort,
        algorithmTraceCode: gnomeSortTraceCode,
        complexity: sortingComplexities.Gnome,
      };
    }
    case 'Comb': {
      return {
        gen: combSort,
        algorithmTraceCode: combSortTraceCode,
        complexity: sortingComplexities.Comb,
      };
    }
    case 'Counting': {
      return {
        gen: countingSort,
        algorithmTraceCode: countingSortTraceCode,
        complexity: sortingComplexities.Counting,
      };
    }
    default:
      return {
        gen: bubbleSort,
        algorithmTraceCode: bubbleSortTraceCode,
        complexity: sortingComplexities.Bubble,
      };
  }
}
