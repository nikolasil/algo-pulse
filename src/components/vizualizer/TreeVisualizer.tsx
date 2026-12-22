'use client';

import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { buildTree } from '@/structures/treeAlgorithms';
import type { TreeNode } from '@/structures/treeAlgorithms';

interface TreeVisualizerProps {
  /** The tree's values in preorder; the index props refer to this list. */
  values: number[];
  comparing?: number[];
  visited?: number[];
  found?: number | null;
  className?: string;
}

interface PlacedNode {
  value: number;
  x: number;
  y: number;
  parent: number | null;
}

const X_GAP = 34;
const Y_GAP = 52;
const RADIUS = 15;
const PADDING = 30;
// A tiny tree is shown in a box of at least this size, not blown up to fill it
const MIN_WIDTH = 360;
const MIN_HEIGHT = 260;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 6;

/** x is the inorder position, so two nodes can never overlap. */
const layoutTree = (root: TreeNode | null) => {
  const nodes: PlacedNode[] = [];
  let column = 0;
  const place = (
    node: TreeNode | null,
    depth: number,
    parent: number | null,
  ) => {
    if (!node) return;
    place(node.left, depth + 1, node.value);
    nodes.push({
      value: node.value,
      x: column++ * X_GAP,
      y: depth * Y_GAP,
      parent,
    });
    place(node.right, depth + 1, node.value);
  };
  place(root, 0, null);
  return nodes;
};

const clampZoom = (zoom: number) =>
  Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM);

const STYLES = {
  found: { circle: 'fill-success-500', text: 'fill-surface-950' },
  comparing: { circle: 'fill-blue-500', text: 'fill-surface-950' },
  visited: { circle: 'fill-indigo-600', text: 'fill-white' },
  idle: { circle: 'fill-surface-800', text: 'fill-white' },
};

const LEGEND = [
  { color: 'bg-blue-500', label: 'Comparing' },
  { color: 'bg-indigo-600', label: 'Visited' },
  { color: 'bg-success-500', label: 'Found' },
];

export const TreeVisualizer = ({
  values,
  comparing = [],
  visited = [],
  found = null,
  className = 'h-[360px] lg:h-[clamp(300px,calc(100dvh-420px),600px)]',
}: TreeVisualizerProps) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);

  const nodes = layoutTree(buildTree(values));
  const byValue = new Map(nodes.map((node) => [node.value, node]));
  // A stable DOM order keeps the CSS transitions running when nodes move
  const sorted = [...nodes].sort((a, b) => a.value - b.value);

  const contentWidth = Math.max(0, ...nodes.map((n) => n.x));
  const contentHeight = Math.max(0, ...nodes.map((n) => n.y));
  const fitWidth = Math.max(contentWidth + PADDING * 2, MIN_WIDTH);
  const fitHeight = Math.max(contentHeight + PADDING * 2, MIN_HEIGHT);
  const width = fitWidth / zoom;
  const height = fitHeight / zoom;
  const viewBox = [
    contentWidth / 2 - width / 2 + pan.x,
    contentHeight / 2 - height / 2 + pan.y,
    width,
    height,
  ].join(' ');
  const isZoomed = zoom > 1;

  /** Moves the view by a distance given in screen pixels. */
  const panBy = (dx: number, dy: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    // Matches preserveAspectRatio "meet"
    const scale = Math.min(rect.width / width, rect.height / height);
    setPan((prev) => ({
      x: prev.x + dx / scale,
      y: prev.y + dy / scale,
    }));
  };

  // React's wheel listener is passive, so it cannot stop the page scrolling
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setZoom((prev) => clampZoom(prev * (e.deltaY > 0 ? 0.9 : 1.1)));
      } else if (isZoomed) {
        e.preventDefault();
        panBy(e.deltaX, e.deltaY);
      }
    };
    svg.addEventListener('wheel', handleWheel, { passive: false });
    return () => svg.removeEventListener('wheel', handleWheel);
  });

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    dragRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const last = dragRef.current;
    if (!last) return;
    panBy(last.x - e.clientX, last.y - e.clientY);
    dragRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerEnd = () => {
    dragRef.current = null;
  };

  const fit = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const stateOf = (value: number) => {
    const index = values.indexOf(value);
    if (found === index) return 'found';
    if (comparing.includes(index)) return 'comparing';
    return visited.includes(index) ? 'visited' : 'idle';
  };

  const label = values.length
    ? `Binary search tree with ${values.length} ${
        values.length === 1 ? 'node' : 'nodes'
      }, height ${contentHeight / Y_GAP + 1}. Preorder: ${values.join(', ')}`
    : 'Binary search tree, empty';

  const buttonClass =
    'p-2 rounded text-surface-300 hover:bg-surface-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400';

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border border-surface-800 bg-surface-950/50 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 bg-surface-900/50 border-b border-surface-800">
        <ul className="flex items-center gap-3">
          {LEGEND.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
              <span className="text-[10px] text-surface-400">{item.label}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((prev) => clampZoom(prev / 1.25))}
            className={buttonClass}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            onClick={fit}
            className={buttonClass}
            aria-label="Fit to view"
            title="Fit to view"
          >
            <Maximize2 size={14} />
          </button>
          <button
            type="button"
            onClick={() => setZoom((prev) => clampZoom(prev * 1.25))}
            className={buttonClass}
            aria-label="Zoom in"
            title="Zoom in"
          >
            <ZoomIn size={14} />
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={label}
        className={`w-full flex-1 min-h-0 select-none cursor-grab active:cursor-grabbing ${
          isZoomed ? 'touch-none' : ''
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {sorted.map((node) => {
          const parent =
            node.parent === null ? undefined : byValue.get(node.parent);
          return (
            parent && (
              <line
                key={node.value}
                x1={parent.x}
                y1={parent.y}
                x2={node.x}
                y2={node.y}
                className="stroke-surface-700"
                strokeWidth="1.5"
              />
            )
          );
        })}
        {sorted.map((node) => {
          const state = stateOf(node.value);
          return (
            <g
              key={node.value}
              data-testid="tree-node"
              data-state={state}
              style={{ transform: `translate(${node.x}px, ${node.y}px)` }}
              className="transition-transform duration-300 motion-reduce:transition-none"
            >
              <circle
                r={RADIUS}
                className={`${STYLES[state].circle} stroke-surface-600`}
                strokeWidth="2"
              />
              <text
                dy=".35em"
                textAnchor="middle"
                fontSize="11"
                fontWeight="bold"
                className={STYLES[state].text}
              >
                {node.value}
              </text>
            </g>
          );
        })}
        {values.length === 0 && (
          <text
            textAnchor="middle"
            fontSize="12"
            className="fill-surface-400"
          >
            The tree is empty. Insert a value to start.
          </text>
        )}
      </svg>
    </div>
  );
};
