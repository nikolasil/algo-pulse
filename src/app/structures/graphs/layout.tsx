import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Graph Algorithm Visualizer',
  description:
    'Build a graph and step through Prim’s, Kruskal’s and topological sort, with edge weights, union-find sets and in-degrees.',
};

export default function GraphsLayout({ children }: { children: ReactNode }) {
  return children;
}
