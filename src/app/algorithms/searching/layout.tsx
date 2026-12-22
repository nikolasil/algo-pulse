import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Search Visualizer',
  description:
    'Step through linear, binary, jump, interpolation and exponential search.',
};

export default function SearchingLayout({ children }: { children: ReactNode }) {
  return children;
}
