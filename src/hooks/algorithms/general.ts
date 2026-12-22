import {
  PathfindingAlgorithmType,
  PathfindingNode,
  PathfindingStep,
} from './pathfindingAlgorithms';
import { SearchAlgorithmType, SearchStep } from './searchingAlgorithms';
import { SortingAlgorithmType, SortStep } from './sortingAlgorithms';

export interface Complexity {
  best: string;
  average: string;
  worst: string;
  space: string;
}

/** The single operation a step performs, if any. Counted by benchmarks. */
export type StepAction = 'compare' | 'move' | 'read';

/** A step over a binary tree. Indices refer to `array`. */
export interface TreeStep {
  line: number;
  /** The tree's values in preorder. */
  array?: number[];
  comparing?: number[];
  action?: StepAction;
  visited?: number[];
  found?: number;
  variables: Record<string, number | string | boolean | undefined>;
}

export interface VisualState {
  line: number;
  // Sorting/Searching
  array?: number[];
  comparing?: number[];
  action?: StepAction;
  found?: number;
  range?: [number, number];
  pivot?: number;
  // Trees
  visited?: number[];
  // Pathfinding
  grid?: PathfindingNode[][];
  variables: Record<string, number | string | boolean | undefined>;
}
export type AllAlgorithmTypes =
  | SortingAlgorithmType
  | SearchAlgorithmType
  | PathfindingAlgorithmType;

export type AllStepTypes =
  | SortStep
  | SearchStep
  | PathfindingStep
  | TreeStep;
