'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { ListNode, ListScene } from '@/hooks/algorithms/general';

interface ListVisualizerProps {
  scene: ListScene;
  /** Text shown under the list. Not a live region. */
  caption?: string;
  /** Legend wording for the `found` nodes. */
  foundLabel?: string;
  className?: string;
}

const CELL_W = 72;
const BOX_W = 52;
const BOX_H = 34;
const SLOT_W = 13;
/** Room beside the rows for the links between them. */
const MARGIN = 26;
/** Room above a row for the arrows that pass over nodes. */
const HEAD_ROOM = 34;
/** Room below a row for four stacked pointer names. */
const LABEL_ROOM = 52;
const ROW_H = HEAD_ROOM + BOX_H + LABEL_ROOM;
/** Used until the box is measured. */
const DEFAULT_WIDTH = 640;
/** A single row is enlarged to fill spare width, but not on phones. */
const MAX_SCALE = 1.5;
const MIN_WIDTH_TO_SCALE = 560;

type Kind = 'next' | 'prev' | 'changed' | 'cycle';

const EDGE_STYLES: Record<Kind, { line: string; head: string }> = {
  next: { line: 'stroke-surface-400', head: 'fill-surface-400' },
  prev: { line: 'stroke-indigo-400', head: 'fill-indigo-400' },
  changed: { line: 'stroke-amber-400', head: 'fill-amber-400' },
  cycle: { line: 'stroke-pink-400', head: 'fill-pink-400' },
};

interface Place {
  x: number;
  y: number;
  row: number;
  /** 1 where the row reads left to right, -1 where it reads right to left. */
  dir: 1 | -1;
}

/** Rows alternate direction, so that neighbours in the order stay neighbours. */
const placeAt = (index: number, columns: number): Place => {
  const row = Math.floor(index / columns);
  const dir = row % 2 === 0 ? 1 : -1;
  const column =
    dir === 1 ? index % columns : columns - 1 - (index % columns);
  return {
    x: MARGIN + column * CELL_W + CELL_W / 2,
    y: row * ROW_H + HEAD_ROOM + BOX_H / 2,
    row,
    dir,
  };
};

/**
 * The node whose `next` leads back to an earlier node of the list, if the list
 * has a cycle.
 */
const findCycleLink = (nodes: ListNode[], head: number | null) => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const seen = new Set<number>();
  let node = head === null ? undefined : byId.get(head);
  while (node) {
    seen.add(node.id);
    if (node.next === null) break;
    if (seen.has(node.next)) return node.id;
    node = byId.get(node.next);
  }
  return null;
};

/** What a screen reader is told about the list. */
export const describeList = ({
  nodes,
  head,
  tail,
  pointers,
}: ListScene): string => {
  const kind = tail === undefined ? 'Singly' : 'Doubly';
  const byId = new Map(nodes.map((node, i) => [node.id, { node, i }]));
  const at = (id: number | null) => {
    const entry = id === null ? undefined : byId.get(id);
    return entry ? `${entry.node.value} (node ${entry.i + 1})` : 'null';
  };

  const order: number[] = [];
  const seen = new Set<number>();
  let id = head;
  while (id !== null && !seen.has(id)) {
    const entry = byId.get(id);
    if (!entry) break;
    seen.add(id);
    order.push(entry.node.value);
    id = entry.node.next;
  }

  const parts = [
    `${kind} linked list, ${nodes.length} ${nodes.length === 1 ? 'node' : 'nodes'}`,
    order.length
      ? `From head: ${order.join(', ')}, then ${id === null ? 'null' : `back to ${at(id)}`}`
      : 'Head is null',
  ];
  const rest = nodes.filter((node) => !seen.has(node.id));
  if (rest.length) {
    parts.push(
      `Not reached from head: ${rest.map((node) => `${node.value} linking to ${at(node.next)}`).join(', ')}`,
    );
  }
  if (tail !== undefined) parts.push(`Tail: ${at(tail)}`);
  const named = Object.entries(pointers).map(
    ([name, target]) => `${name} at ${at(target)}`,
  );
  if (named.length) parts.push(`Pointers: ${named.join(', ')}`);
  return `${parts.join('. ')}.`;
};

/** The path of a link from the node at `from` to the one at `to`. */
const linkPath = (
  from: Place,
  to: Place,
  gap: number,
  link: 'next' | 'prev',
  { isCycle, doubly, width }: { isCycle: boolean; doubly: boolean; width: number },
) => {
  const half = BOX_W / 2;
  const offset = doubly ? (link === 'next' ? -7 : 7) : 0;

  if (!isCycle && gap === 1 && from.row === to.row) {
    const side = to.x > from.x ? 1 : -1;
    return `M ${from.x + side * half} ${from.y + offset} L ${to.x - side * half} ${to.y + offset}`;
  }

  if (!isCycle && gap === 1) {
    // The turn from one row to the next runs down the outer side
    const upper = from.row < to.row ? from : to;
    const side = upper.dir;
    const bulge = link === 'next' ? 24 : 13;
    const startY = from.y + (from === upper ? offset : -offset);
    const endY = to.y + (to === upper ? offset : -offset);
    const x = from.x + side * half;
    const control = x + side * bulge;
    return `M ${x} ${startY} C ${control} ${startY}, ${control} ${endY}, ${x} ${endY}`;
  }

  const startTop = from.y - BOX_H / 2;
  const endTop = to.y - BOX_H / 2;

  if (from === to) {
    return `M ${from.x + 10} ${startTop} C ${from.x + 36} ${startTop - 36}, ${from.x - 36} ${startTop - 36}, ${from.x - 10} ${startTop}`;
  }

  if (from.row === to.row) {
    const side = to.x > from.x ? 1 : -1;
    const rise = isCycle ? 36 : link === 'next' ? 28 : 16;
    const start = from.x + side * 10;
    const end = to.x - side * 10;
    return `M ${start} ${startTop} C ${start} ${startTop - rise}, ${end} ${endTop - rise}, ${end} ${endTop}`;
  }

  // Across rows: above the row, down or up the margin, then above the target
  const rise = isCycle ? 27 : link === 'next' ? 21 : 13;
  const inset = isCycle ? 3 : link === 'next' ? 6 : 10;
  const edge = (from.x + to.x) / 2 < width / 2 ? inset : width - inset;
  return `M ${from.x} ${startTop} V ${startTop - rise} H ${edge} V ${endTop - rise} H ${to.x} V ${endTop}`;
};

const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return [ref, width || DEFAULT_WIDTH] as const;
};

export const ListVisualizer = ({
  scene,
  caption,
  foundLabel = 'Result',
  className = '',
}: ListVisualizerProps) => {
  const { nodes, head, tail, pointers, changed = [], found = [] } = scene;
  const markerId = useId();
  const [boxRef, available] = useWidth();

  const doubly = tail !== undefined;
  const fitting = Math.max(1, Math.floor((available - MARGIN * 2) / CELL_W));
  const columns = Math.min(fitting, Math.max(nodes.length, 1));
  const rows = Math.max(1, Math.ceil(nodes.length / columns));
  const width = Math.max(columns * CELL_W + MARGIN * 2, 200);
  const height = nodes.length ? rows * ROW_H : 60;

  const scale =
    rows === 1 && nodes.length && available >= MIN_WIDTH_TO_SCALE
      ? Math.min(MAX_SCALE, Math.max(1, available / width))
      : 1;

  const places = nodes.map((_, i) => placeAt(i, columns));
  const indexOf = new Map(nodes.map((node, i) => [node.id, i]));
  const cycleFrom = findCycleLink(nodes, head);

  // Drawn by id, so that a node keeps its element when others come and go
  const sorted = [...nodes].sort((a, b) => a.id - b.id);

  const edges = sorted.flatMap((node) =>
    (doubly ? (['next', 'prev'] as const) : (['next'] as const)).flatMap(
      (link) => {
        const target = node[link];
        const to =
          target === null || target === undefined
            ? undefined
            : indexOf.get(target);
        if (to === undefined) return [];
        const from = indexOf.get(node.id)!;
        const isCycle = link === 'next' && node.id === cycleFrom;
        const isChanged = changed.some(
          (c) => c.from === node.id && c.link === link,
        );
        const kind: Kind = isChanged ? 'changed' : isCycle ? 'cycle' : link;
        return [
          {
            key: `${node.id}-${link}`,
            link,
            kind,
            isCycle,
            isChanged,
            from: node.id,
            to: target as number,
            d: linkPath(
              places[from],
              places[to],
              Math.abs(to - from),
              link,
              { isCycle, doubly, width },
            ),
          },
        ];
      },
    ),
  );

  const named: [string, number | null][] = [
    ['head', head],
    ...(doubly ? ([['tail', tail]] as [string, number | null][]) : []),
    ...Object.entries(pointers),
  ];
  const nullNames = named.filter(([, id]) => id === null).map(([name]) => name);
  const namesAt = (id: number) =>
    named.filter(([, target]) => target === id).map(([name]) => name);

  const legend = [
    { swatch: 'bg-surface-400', label: 'next' },
    ...(doubly ? [{ swatch: 'bg-indigo-400', label: 'prev' }] : []),
    { swatch: 'bg-amber-400', label: 'Changed link' },
    ...(cycleFrom === null
      ? []
      : [{ swatch: 'bg-pink-400', label: 'Cycle link' }]),
    { swatch: 'bg-success-500', label: foundLabel },
  ];

  return (
    <div
      className={`rounded-xl border border-surface-800 bg-surface-950/50 ${className}`}
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-surface-900/50 border-b border-surface-800 rounded-t-xl">
        {legend.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-full ${item.swatch}`} />
            <span className="text-[10px] text-surface-400">{item.label}</span>
          </li>
        ))}
        <li className="text-[10px] text-surface-400">∅ null</li>
      </ul>

      <div ref={boxRef} className="py-2 overflow-hidden">
        {nullNames.length > 0 && (
          <ul
            aria-label="Null pointers"
            className="flex flex-wrap justify-center gap-2 px-2 pb-1"
          >
            {nullNames.map((name) => (
              <li
                key={name}
                className="rounded border border-surface-700 px-2 py-0.5 text-[11px] font-mono text-surface-300"
              >
                {name} → ∅
              </li>
            ))}
          </ul>
        )}
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width * scale}
          height={height * scale}
          role="img"
          aria-label={describeList(scene)}
          className="block mx-auto max-w-full h-auto"
        >
          <defs>
            {(Object.keys(EDGE_STYLES) as Kind[]).map((kind) => (
              <marker
                key={kind}
                id={`${markerId}-${kind}`}
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="7"
                markerHeight="7"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M 0 0 L 8 4 L 0 8 z" className={EDGE_STYLES[kind].head} />
              </marker>
            ))}
          </defs>

          {edges.map((edge) => (
            <path
              key={edge.key}
              data-testid="list-link"
              data-link={edge.link}
              data-from={edge.from}
              data-to={edge.to}
              data-changed={edge.isChanged}
              data-cycle={edge.isCycle}
              d={edge.d}
              fill="none"
              strokeWidth={edge.isChanged ? 2.5 : 1.5}
              strokeDasharray={edge.link === 'prev' ? '4 2' : undefined}
              markerEnd={`url(#${markerId}-${edge.kind})`}
              className={EDGE_STYLES[edge.kind].line}
            />
          ))}

          {sorted.map((node) => {
            const index = indexOf.get(node.id)!;
            const { x, y, dir } = places[index];
            const isFound = found.includes(node.id);
            const names = namesAt(node.id);
            const isPointed = Object.values(pointers).includes(node.id);

            // Singly linked: the link's slot is on the side its arrow leaves
            const target =
              node.next === null ? undefined : indexOf.get(node.next);
            const side =
              !doubly &&
              target !== undefined &&
              places[target].row === places[index].row &&
              target !== index &&
              node.id !== cycleFrom
                ? Math.sign(places[target].x - x)
                : dir;
            const slots = [
              { side, isNull: node.next === null },
              ...(doubly
                ? [{ side: -dir, isNull: (node.prev ?? null) === null }]
                : []),
            ];
            const valueX = doubly ? 0 : (-side * SLOT_W) / 2;
            // A link written to null has no arrow, so its slot is marked
            const wrote = changed.filter((c) => c.from === node.id);

            return (
              <g
                key={node.id}
                data-testid="list-node"
                data-id={node.id}
                data-found={isFound}
                style={{ transform: `translate(${x}px, ${y}px)` }}
                className="transition-transform duration-300 motion-reduce:transition-none"
              >
                <rect
                  x={-BOX_W / 2}
                  y={-BOX_H / 2}
                  width={BOX_W}
                  height={BOX_H}
                  rx="6"
                  strokeWidth="2"
                  className={`${isFound ? 'fill-success-500' : 'fill-surface-800'} ${
                    isPointed ? 'stroke-primary-400' : 'stroke-surface-600'
                  }`}
                />
                {slots.map((slot) => {
                  const link = slot.side === side ? 'next' : 'prev';
                  const isWritten =
                    slot.isNull && wrote.some((c) => c.link === link);
                  return (
                    <g key={link}>
                      <line
                        x1={slot.side * (BOX_W / 2 - SLOT_W)}
                        x2={slot.side * (BOX_W / 2 - SLOT_W)}
                        y1={-BOX_H / 2}
                        y2={BOX_H / 2}
                        className="stroke-surface-600"
                      />
                      <text
                        x={slot.side * (BOX_W / 2 - SLOT_W / 2)}
                        dy=".35em"
                        textAnchor="middle"
                        fontSize="11"
                        className={
                          isWritten
                            ? 'fill-amber-400 font-bold'
                            : isFound
                              ? 'fill-surface-950'
                              : 'fill-surface-300'
                        }
                      >
                        {slot.isNull ? '∅' : '•'}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={valueX}
                  dy=".35em"
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="bold"
                  className={isFound ? 'fill-surface-950' : 'fill-white'}
                >
                  {node.value}
                </text>
                {names.map((name, i) => (
                  <text
                    key={name}
                    data-testid="list-pointer"
                    y={BOX_H / 2 + 12 + i * 12}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="bold"
                    className={`font-mono ${
                      name === 'head' || name === 'tail'
                        ? 'fill-surface-300'
                        : 'fill-primary-400'
                    }`}
                  >
                    {name}
                  </text>
                ))}
              </g>
            );
          })}

          {nodes.length === 0 && (
            <text
              x={width / 2}
              y={height / 2}
              textAnchor="middle"
              fontSize="12"
              className="fill-surface-400"
            >
              The list is empty.
            </text>
          )}
        </svg>
      </div>

      {caption && (
        <p className="px-2 pb-2 text-center text-xs font-mono text-surface-400 break-words">
          {caption}
        </p>
      )}
    </div>
  );
};
