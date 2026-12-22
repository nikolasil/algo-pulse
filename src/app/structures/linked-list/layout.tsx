import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Linked List Visualizer',
  description:
    'Step through linked list reversal, cycle detection with slow and fast pointers, and insert and delete in a doubly linked list.',
};

export default function LinkedListLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
