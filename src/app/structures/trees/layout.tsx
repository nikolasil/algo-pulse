import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Binary Search Tree Visualizer',
  description:
    'Step through insert, delete, search and in, pre and post-order traversals of a binary search tree.',
};

export default function TreesLayout({ children }: { children: ReactNode }) {
  return children;
}
