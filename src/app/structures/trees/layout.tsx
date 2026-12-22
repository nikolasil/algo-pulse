import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Tree Structures',
  description:
    'Tree visualizations are planned for Algo Pulse.',
  robots: { index: false },
};

export default function TreesLayout({ children }: { children: ReactNode }) {
  return children;
}
