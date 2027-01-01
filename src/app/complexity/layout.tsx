import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Complexity Lab',
  description:
    'Measure how the work of 11 sorting algorithms grows with the input, and how the input order changes it.',
};

export default function ComplexityLayout({ children }: { children: ReactNode }) {
  return children;
}
