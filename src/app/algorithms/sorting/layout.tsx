import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Sorting Visualizer',
  description:
    'Watch 11 sorting algorithms run step by step, with live code tracing and benchmarks.',
};

export default function SortingLayout({ children }: { children: ReactNode }) {
  return children;
}
