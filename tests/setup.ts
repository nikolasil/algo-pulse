import '@testing-library/jest-dom';
import { expect, afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';
import React from 'react';
import type { ReactNode } from 'react';

interface MockProps {
  children?: ReactNode;
  [key: string]: unknown;
}

// Extend Vitest's expect
expect.extend(matchers);

// Cleanup after each test
afterEach(() => {
  cleanup();
});

// Mock framer-motion for testing
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: MockProps) =>
      React.createElement('div', props, children),
    span: ({ children, ...props }: MockProps) =>
      React.createElement('span', props, children),
  },
  AnimatePresence: ({ children }: MockProps) =>
    React.createElement(React.Fragment, {}, children),
}));

// Mock react-syntax-highlighter (CodeViewer imports these deep paths)
vi.mock('react-syntax-highlighter/dist/esm/prism-light', () => ({
  default: Object.assign(
    ({ children }: MockProps) => React.createElement('pre', null, children),
    { registerLanguage: () => {} },
  ),
}));
vi.mock('react-syntax-highlighter/dist/esm/languages/prism/javascript', () => ({
  default: {},
}));
vi.mock('react-syntax-highlighter/dist/esm/styles/prism/atom-dark', () => ({
  default: {},
}));
