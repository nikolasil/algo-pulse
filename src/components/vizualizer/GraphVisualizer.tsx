'use client';

import { useEffect, useRef, useState } from 'react';
import type {
  FormEvent,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
} from 'react';
import { Move, PlusCircle, Spline, Trash2 } from 'lucide-react';
import type {
  EdgeState,
  GraphData,
  GraphEdge,
  GraphNode,
  GraphScene,
} from '@/hooks/algorithms/general';
import type { GraphOperation } from '@/structures/graphAlgorithms';
import {
  addNode,
  connect,
  connectError,
  distanceToSegment,
  edgeName,
  freeSpot,
  labelOf,
  MAX_WEIGHT,
  MIN_WEIGHT,
  moveNode,
  removeEdge,
  removeNode,
} from '@/structures/graphData';

interface GraphVisualizerProps {
  graph: GraphData;
  scene?: GraphScene | null;
  operation: GraphOperation;
  /** False during a run. */
  editable: boolean;
  onChange: (graph: GraphData) => void;
  /** Why an edit was refused; empty to clear it. */
  onNotice: (message: string) => void;
  /** Text shown under the graph. Not a live region. */
  caption?: string;
  className?: string;
}

type Mode = 'move' | 'add' | 'connect' | 'delete';

interface Point {
  x: number;
  y: number;
}

const MODES = [
  { id: 'move', label: 'Move', icon: Move },
  { id: 'add', label: 'Add node', icon: PlusCircle },
  { id: 'connect', label: 'Connect', icon: Spline },
  { id: 'delete', label: 'Delete', icon: Trash2 },
] as const;

const HINTS: Record<Mode, string> = {
  move: 'Drag a node, or focus it and use the arrow keys.',
  add: 'Tap empty space to add a node.',
  connect: 'Tap two nodes to join them.',
  delete: 'Tap a node or an edge to delete it.',
};

const RADIUS = 17;
/** Half of a 44px touch target. */
const HIT_RADIUS = 22;
const PAD_X = 28;
const PAD_Y = 36;
const KEY_STEP = 4;
// Used until the box has been measured
const DEFAULT_BOX = { width: 560, height: 400 };

const EDGE_STYLES: Record<
  EdgeState | 'idle',
  { stroke: string; fill: string; width: number; dash?: string }
> = {
  idle: { stroke: 'stroke-surface-500', fill: 'fill-surface-500', width: 1.5 },
  considering: {
    stroke: 'stroke-blue-400',
    fill: 'fill-blue-400',
    width: 3,
    dash: '8 5',
  },
  accepted: {
    stroke: 'stroke-success-500',
    fill: 'fill-success-500',
    width: 5,
  },
  rejected: {
    stroke: 'stroke-error-400',
    fill: 'fill-error-400',
    width: 2,
    dash: '2 5',
  },
};

const NODE_STYLES = {
  idle: {
    circle: 'fill-surface-800 stroke-surface-500',
    text: 'fill-white',
    width: 2,
  },
  visited: {
    circle: 'fill-indigo-600 stroke-indigo-200',
    text: 'fill-white',
    width: 3,
  },
  current: {
    circle: 'fill-blue-500 stroke-white',
    text: 'fill-surface-950',
    width: 3,
  },
};

const legendFor = (operation: GraphOperation) => {
  const topological = operation === 'Topological Sort';
  const edges: { state: EdgeState; label: string }[] = [
    { state: 'considering', label: 'Considering' },
    {
      state: 'accepted',
      label: topological ? 'Counted off' : 'Accepted',
    },
  ];
  if (!topological) edges.push({ state: 'rejected', label: 'Rejected' });
  const nodes = [
    ...(operation === 'Kruskal'
      ? []
      : [{ label: 'Current', color: 'bg-blue-500' }]),
    {
      label: topological ? 'In order' : 'In tree',
      color: 'bg-indigo-600',
    },
  ];
  return { edges, nodes };
};

/** Offered for a new edge. */
const randomWeight = () => 1 + Math.floor(Math.random() * MAX_WEIGHT);

const toPixels = (node: GraphNode, width: number, height: number): Point => ({
  x: PAD_X + (node.x / 100) * (width - PAD_X * 2),
  y: PAD_Y + (node.y / 100) * (height - PAD_Y * 2),
});

const along = (from: Point, to: Point, distance: number): Point => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return {
    x: from.x + ((to.x - from.x) / length) * distance,
    y: from.y + ((to.y - from.y) / length) * distance,
  };
};

/** Paths, arrowheads and weight positions for all edges. */
const layoutEdges = (graph: GraphData, points: Map<number, Point>) => {
  const labels: Point[] = [];
  return graph.edges.flatMap((edge) => {
    const a = points.get(edge.from);
    const b = points.get(edge.to);
    if (!a || !b) return [];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    // Unit normal, to the left of the edge's direction
    const normal = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };

    let bend = 0;
    const isPair =
      graph.directed &&
      graph.edges.some((e) => e.from === edge.to && e.to === edge.from);
    if (isPair) {
      // Opposite directions have opposite normals, so the two curve apart
      bend = 44;
    } else {
      // Goes round a node that the straight line would run through
      for (const [id, p] of points) {
        if (id === edge.from || id === edge.to) continue;
        if (distanceToSegment(p, a, b) >= RADIUS + 4) continue;
        const side =
          (p.x - middle.x) * normal.x + (p.y - middle.y) * normal.y;
        bend = side > 0 ? -90 : 90;
        break;
      }
    }
    const control = {
      x: middle.x + normal.x * bend,
      y: middle.y + normal.y * bend,
    };
    const at = (t: number): Point => ({
      x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * control.x + t ** 2 * b.x,
      y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * control.y + t ** 2 * b.y,
    });

    // The first place along the edge that is clear of the other weights
    const spots = [0.5, 0.38, 0.62, 0.3, 0.7].map(at);
    const label =
      spots.find((p) =>
        labels.every((q) => Math.abs(p.x - q.x) > 24 || Math.abs(p.y - q.y) > 18),
      ) ?? spots[0];
    labels.push(label);

    const start = along(a, control, RADIUS);
    const tip = along(b, control, RADIUS + 2);
    const base = along(tip, control, 11);
    const end = graph.directed ? base : along(b, control, RADIUS);
    const path = `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`;
    const wing = { x: -(tip.y - base.y) / 2, y: (tip.x - base.x) / 2 };
    const arrow = `${tip.x},${tip.y} ${base.x + wing.x},${base.y + wing.y} ${base.x - wing.x},${base.y - wing.y}`;
    return [{ edge, path, arrow, label }];
  });
};

const summarize = (graph: GraphData, scene?: GraphScene | null) => {
  if (graph.nodes.length === 0) return 'Graph, empty';
  const count = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts = [
    `${graph.directed ? 'Directed' : 'Undirected'} graph with ${count(graph.nodes.length, 'node')} and ${count(graph.edges.length, 'edge')}`,
  ];
  if (scene) {
    const list = (title: string, state: EdgeState) => {
      const names = graph.edges
        .filter((e) => scene.edges[e.id] === state)
        .map((e) => edgeName(graph, e));
      if (names.length) parts.push(`${title}: ${names.join(', ')}`);
    };
    if (scene.current !== null && scene.current !== undefined) {
      parts.push(`Current node: ${labelOf(graph, scene.current)}`);
    }
    if (scene.visited.length) {
      parts.push(
        `Visited: ${scene.visited.map((id) => labelOf(graph, id)).join(', ')}`,
      );
    }
    list('Considering', 'considering');
    list('Accepted', 'accepted');
    list('Rejected', 'rejected');
  }
  return parts.join('. ');
};

const isActivation = (event: KeyboardEvent) =>
  event.key === 'Enter' || event.key === ' ';

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0],
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
};

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400';

export const GraphVisualizer = ({
  graph,
  scene,
  operation,
  editable,
  onChange,
  onNotice,
  caption,
  className = 'h-[360px] lg:h-[clamp(320px,calc(100dvh-420px),600px)]',
}: GraphVisualizerProps) => {
  const [mode, setMode] = useState<Mode>('move');
  const [box, setBox] = useState(DEFAULT_BOX);
  // Only good for the graph it was made in
  const [selection, setSelection] = useState<{
    graph: GraphData;
    from: number;
    to?: number;
  } | null>(null);
  const [weight, setWeight] = useState('');
  const svgRef = useRef<SVGSVGElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: number;
    pointerId: number;
    dx: number;
    dy: number;
  } | null>(null);

  const pending =
    editable && mode === 'connect' && selection?.graph === graph
      ? selection
      : null;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    // Dragging a node must not scroll the page; other swipes still do
    const holdPage = (event: TouchEvent) => {
      if (dragRef.current) event.preventDefault();
    };
    svg.addEventListener('touchmove', holdPage, { passive: false });
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        if (width && height) setBox({ width, height });
      });
      observer.observe(svg);
    }
    return () => {
      svg.removeEventListener('touchmove', holdPage);
      observer?.disconnect();
    };
  }, []);

  // A run locks editing, also in the middle of a drag
  useEffect(() => {
    if (!editable) dragRef.current = null;
  }, [editable]);

  const { width, height } = box;
  const points = new Map(
    graph.nodes.map((n) => [n.id, toPixels(n, width, height)]),
  );
  const edges = layoutEdges(graph, points);
  const legend = legendFor(operation);

  const selectMode = (next: Mode) => {
    setMode(next);
    setSelection(null);
    onNotice('');
  };

  const focusMode = (which: Mode) => {
    toolbarRef.current
      ?.querySelector<HTMLButtonElement>(`[data-mode="${which}"]`)
      ?.focus();
  };

  const change = (next: GraphData) => {
    onNotice('');
    onChange(next);
  };

  const pick = (id: number) => {
    if (!editable) return;
    if (mode === 'delete') {
      change(removeNode(graph, id));
      focusMode('delete');
    }
    if (mode !== 'connect') return;
    if (!pending || pending.to !== undefined) {
      onNotice('');
      setSelection({ graph, from: id });
      return;
    }
    const error = connectError(graph, pending.from, id);
    if (error) {
      onNotice(error);
      setSelection(null);
    } else if (graph.directed) {
      const result = connect(graph, pending.from, id);
      if (result.graph) change(result.graph);
    } else {
      onNotice('');
      setWeight(String(randomWeight()));
      setSelection({ graph, from: pending.from, to: id });
    }
  };

  const submitWeight = (event: FormEvent) => {
    event.preventDefault();
    if (!pending || pending.to === undefined) return;
    const result = connect(graph, pending.from, pending.to, Number(weight));
    if (!result.graph) {
      onNotice(result.error);
      return;
    }
    change(result.graph);
    focusMode('connect');
  };

  const cancelSelection = () => {
    setSelection(null);
    onNotice('');
    focusMode('connect');
  };

  /** Client coordinates as pixels in the drawing; null if unmeasured. */
  const toDrawing = (clientX: number, clientY: number): Point | null => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height,
    };
  };

  const toPercent = ({ x, y }: Point): Point => ({
    x: ((x - PAD_X) / (width - PAD_X * 2)) * 100,
    y: ((y - PAD_Y) / (height - PAD_Y * 2)) * 100,
  });

  const addAt = (event?: MouseEvent) => {
    if (!editable) return;
    // Keyboard clicks have no position
    const point =
      event && event.detail > 0
        ? toDrawing(event.clientX, event.clientY)
        : null;
    if (
      point &&
      [...points.values()].some(
        (p) => Math.hypot(p.x - point.x, p.y - point.y) < RADIUS * 2 + 4,
      )
    ) {
      onNotice('Too close to another node. Tap further away.');
      return;
    }
    const { x, y } = point ? toPercent(point) : freeSpot(graph);
    const result = addNode(graph, x, y);
    if (result.graph) change(result.graph);
    else onNotice(result.error);
  };

  const startDrag = (event: PointerEvent<SVGGElement>, id: number) => {
    if (!editable || mode !== 'move' || event.button > 0) return;
    const point = toDrawing(event.clientX, event.clientY);
    const node = points.get(id);
    if (!point || !node) return;
    dragRef.current = {
      id,
      pointerId: event.pointerId,
      dx: node.x - point.x,
      dy: node.y - point.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const drag = (event: PointerEvent<SVGSVGElement>) => {
    const held = dragRef.current;
    if (!held || held.pointerId !== event.pointerId) return;
    const point = toDrawing(event.clientX, event.clientY);
    if (!point) return;
    const { x, y } = toPercent({
      x: point.x + held.dx,
      y: point.y + held.dy,
    });
    change(moveNode(graph, held.id, x, y));
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const handleNodeKey = (event: KeyboardEvent, node: GraphNode) => {
    if (isActivation(event)) {
      event.preventDefault();
      if (!event.repeat) pick(node.id);
      return;
    }
    const arrow = ARROWS[event.key];
    if (mode !== 'move' || !arrow) return;
    event.preventDefault();
    change(moveNode(graph, node.id, node.x + arrow[0], node.y + arrow[1]));
  };

  const deleteEdge = (edge: GraphEdge) => {
    change(removeEdge(graph, edge.id));
    focusMode('delete');
  };

  const deleting = editable && mode === 'delete';

  return (
    <div className="rounded-xl border border-surface-800 bg-surface-950/50 overflow-hidden">
      <div
        ref={toolbarRef}
        role="group"
        aria-label="Edit mode"
        className="grid grid-cols-4 gap-1 p-1 bg-surface-900/50 border-b border-surface-800"
      >
        {MODES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            data-mode={id}
            aria-pressed={mode === id}
            disabled={!editable}
            onClick={() => selectMode(id)}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-h-11 lg:min-h-8 px-1 rounded-lg text-[11px] font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING} ${
              mode === id
                ? 'bg-primary-500 text-surface-950'
                : 'bg-surface-800 text-surface-300 hover:bg-surface-700'
            }`}
          >
            <Icon size={14} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <p className="px-3 py-1 text-[11px] text-surface-400">
        {!editable
          ? 'Editing is locked during a run.'
          : pending && pending.to === undefined
            ? `From ${labelOf(graph, pending.from)}: tap a second node (Esc cancels).`
            : HINTS[mode]}
      </p>

      <div
        className={`relative ${className}`}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !pending) return;
          event.preventDefault();
          cancelSelection();
        }}
      >
        {pending && pending.to !== undefined && (
          <form
            onSubmit={submitWeight}
            noValidate
            className="absolute inset-x-2 top-1 z-10 mx-auto flex max-w-sm flex-wrap items-center justify-center gap-2 rounded-lg border border-surface-700 bg-surface-900 p-2"
          >
            <label className="flex items-center gap-2 text-xs text-surface-200">
              Weight of {labelOf(graph, pending.from)}–
              {labelOf(graph, pending.to)}
              <input
                type="number"
                inputMode="numeric"
                min={MIN_WEIGHT}
                max={MAX_WEIGHT}
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                autoFocus
                onFocus={(e) => e.target.select()}
                className={`w-16 min-h-11 lg:min-h-8 rounded-lg border border-surface-700 bg-surface-800 px-2 text-sm font-mono text-primary-400 ${FOCUS_RING}`}
              />
            </label>
            <button
              type="submit"
              className={`touch-target rounded-lg bg-primary-500 px-3 text-xs font-bold text-surface-950 ${FOCUS_RING}`}
            >
              Add edge
            </button>
            <button
              type="button"
              onClick={cancelSelection}
              className={`touch-target rounded-lg bg-surface-800 px-3 text-xs font-bold text-surface-300 ${FOCUS_RING}`}
            >
              Cancel
            </button>
          </form>
        )}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          role="group"
          aria-label={summarize(graph, scene)}
          className="absolute inset-0 h-full w-full select-none"
          onPointerMove={drag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {editable && mode === 'add' && (
            <rect
              width={width}
              height={height}
              fill="transparent"
              role="button"
              tabIndex={0}
              aria-label="Add a node in empty space"
              className="cursor-crosshair focus-visible:stroke-primary-400"
              strokeWidth="4"
              onClick={addAt}
              onKeyDown={(event) => {
                if (!isActivation(event)) return;
                event.preventDefault();
                if (!event.repeat) addAt();
              }}
            />
          )}

          {edges.map(({ edge, path, arrow }) => {
            const state = scene?.edges[edge.id] ?? 'idle';
            const style = EDGE_STYLES[state];
            return (
              <g
                key={edge.id}
                data-testid="graph-edge"
                data-state={state}
                role={deleting ? 'button' : undefined}
                tabIndex={deleting ? 0 : undefined}
                aria-label={
                  deleting
                    ? `Delete edge ${edgeName(graph, edge)}${graph.directed ? '' : `, weight ${edge.weight}`}`
                    : undefined
                }
                className={`group outline-none ${deleting ? 'cursor-pointer' : 'pointer-events-none'}`}
                onClick={deleting ? () => deleteEdge(edge) : undefined}
                onKeyDown={
                  deleting
                    ? (event) => {
                        if (!isActivation(event)) return;
                        event.preventDefault();
                        if (!event.repeat) deleteEdge(edge);
                      }
                    : undefined
                }
              >
                <path
                  d={path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="24"
                />
                <path
                  d={path}
                  fill="none"
                  strokeWidth="11"
                  className="stroke-transparent group-focus-visible:stroke-primary-400"
                />
                <path
                  d={path}
                  fill="none"
                  strokeWidth={style.width}
                  strokeDasharray={style.dash}
                  className={`${style.stroke} transition-colors motion-reduce:transition-none`}
                />
                {graph.directed && (
                  <polygon points={arrow} className={style.fill} />
                )}
              </g>
            );
          })}

          {/* Over all the edges, so that no line crosses out a weight */}
          {!graph.directed &&
            edges.map(({ edge, label }) => {
              const state = scene?.edges[edge.id] ?? 'idle';
              return (
                <g
                  key={edge.id}
                  data-testid="graph-weight"
                  aria-hidden="true"
                  transform={`translate(${label.x} ${label.y})`}
                  className={
                    deleting ? 'cursor-pointer' : 'pointer-events-none'
                  }
                  onClick={deleting ? () => deleteEdge(edge) : undefined}
                >
                  {deleting && <circle r={HIT_RADIUS} fill="transparent" />}
                  <rect
                    x="-11"
                    y="-9"
                    width="22"
                    height="18"
                    rx="5"
                    strokeWidth="1.5"
                    className={`fill-surface-950 ${EDGE_STYLES[state].stroke}`}
                  />
                  <text
                    dy=".35em"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="bold"
                    className="fill-surface-100"
                  >
                    {edge.weight}
                  </text>
                </g>
              );
            })}

          {graph.nodes.map((node) => {
            const { x, y } = points.get(node.id) as Point;
            const state =
              scene?.current === node.id
                ? 'current'
                : scene?.visited.includes(node.id)
                  ? 'visited'
                  : 'idle';
            const style = NODE_STYLES[state];
            const note = scene?.notes?.[node.id];
            const selected =
              pending?.from === node.id || pending?.to === node.id;
            const action = mode === 'delete' ? 'Delete ' : '';
            return (
              <g
                key={node.id}
                data-testid="graph-node"
                data-state={state}
                role={editable ? 'button' : undefined}
                tabIndex={editable ? 0 : undefined}
                aria-label={`${editable ? action : ''}Node ${node.label}${note ? `, ${note}` : ''}${state === 'idle' ? '' : `, ${state}`}`}
                aria-pressed={
                  editable && mode === 'connect' ? selected : undefined
                }
                transform={`translate(${x} ${y})`}
                style={
                  editable && mode === 'move'
                    ? { touchAction: 'none', cursor: 'grab' }
                    : { cursor: editable ? 'pointer' : 'default' }
                }
                className="group outline-none"
                onClick={() => pick(node.id)}
                onPointerDown={(event) => startDrag(event, node.id)}
                onKeyDown={
                  editable
                    ? (event) => handleNodeKey(event, node)
                    : undefined
                }
              >
                <circle r={HIT_RADIUS} fill="transparent" />
                <circle
                  r={HIT_RADIUS}
                  fill="none"
                  strokeWidth="2"
                  className="stroke-transparent group-focus-visible:stroke-primary-400"
                />
                {(selected || state === 'current') && (
                  <circle
                    r={RADIUS + 5}
                    fill="none"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    className={
                      selected ? 'stroke-warning-400' : 'stroke-blue-300'
                    }
                  />
                )}
                <circle
                  r={RADIUS}
                  strokeWidth={style.width}
                  className={`${style.circle} transition-colors motion-reduce:transition-none`}
                />
                <text
                  dy=".35em"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="bold"
                  className={style.text}
                >
                  {node.label}
                </text>
                {note && (
                  <text
                    y={RADIUS + 14}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="bold"
                    strokeWidth="4"
                    paintOrder="stroke"
                    className="fill-warning-300 stroke-surface-950 pointer-events-none"
                  >
                    {note}
                  </text>
                )}
              </g>
            );
          })}
          {graph.nodes.length === 0 && (
            <text
              x={width / 2}
              y={height / 2}
              textAnchor="middle"
              fontSize="12"
              className="fill-surface-400 pointer-events-none"
            >
              The graph is empty. Use Add node to start.
            </text>
          )}
        </svg>
      </div>

      <ul
        aria-label="Legend"
        className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 border-t border-surface-800"
      >
        {legend.edges.map(({ state, label }) => (
          <li key={state} className="flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden="true">
              <line
                x1="0"
                y1="4"
                x2="22"
                y2="4"
                strokeWidth={EDGE_STYLES[state].width}
                strokeDasharray={EDGE_STYLES[state].dash}
                className={EDGE_STYLES[state].stroke}
              />
            </svg>
            <span className="text-[10px] text-surface-400">{label}</span>
          </li>
        ))}
        {legend.nodes.map(({ label, color }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-full ${color} ${label === 'Current' ? 'outline-1 outline-dashed outline-offset-1 outline-blue-300' : ''}`}
            />
            <span className="text-[10px] text-surface-400">{label} node</span>
          </li>
        ))}
      </ul>
      {caption && (
        <p className="px-2 pb-2 text-center text-xs font-mono text-surface-400 break-words">
          {caption}
        </p>
      )}
    </div>
  );
};
