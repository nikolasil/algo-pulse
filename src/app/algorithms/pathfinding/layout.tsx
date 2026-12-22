import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Pathfinding Visualizer',
  description:
    'Compare Dijkstra, A*, greedy best-first, BFS and DFS on an editable grid.',
};

export default function PathfindingLayout({ children }: { children: ReactNode }) {
  return children;
}
