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

export interface ListNode {
  id: number;
  value: number;
  /** Links are node ids. */
  next: number | null;
  /** Only for doubly linked lists. */
  prev?: number | null;
}

export interface ListScene {
  /** In drawing order, which stays stable during a run. */
  nodes: ListNode[];
  head: number | null;
  tail?: number | null;
  /** Named pointers, e.g. { prev, curr, next }. */
  pointers: Record<string, number | null>;
  /** Links written by this step. */
  changed?: { from: number; link: 'next' | 'prev' }[];
  /** Nodes marked as the result. */
  found?: number[];
}

/** A step over a linked list. A step without `list` keeps the previous scene. */
export interface ListStep {
  line: number;
  list?: ListScene;
  action?: StepAction;
  variables: Record<string, number | string | boolean | undefined>;
}

export type EdgeState = 'considering' | 'accepted' | 'rejected';

export interface GraphNode {
  id: number;
  label: string;
  /** 0 to 100. */
  x: number;
  /** 0 to 100. */
  y: number;
}

export interface GraphEdge {
  id: number;
  from: number;
  to: number;
  weight: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  directed: boolean;
}

/** An overlay; the graph itself does not change during a run. */
export interface GraphScene {
  /** The node being processed. */
  current?: number | null;
  visited: number[];
  /** By edge id. */
  edges: Record<number, EdgeState>;
  /** Small text by node id: set name, in-degree. */
  notes?: Record<number, string>;
}

/** A step over a graph. A step without `graph` keeps the previous scene. */
export interface GraphStep {
  line: number;
  graph?: GraphScene;
  action?: StepAction;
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
  // Linked lists
  list?: ListScene;
  // Graphs
  graph?: GraphScene;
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
  | TreeStep
  | ListStep
  | GraphStep;
