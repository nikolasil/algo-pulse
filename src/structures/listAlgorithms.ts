import type {
  Complexity,
  ListNode,
  ListScene,
  ListStep,
} from '@/hooks/algorithms/general';

/**
 * Linked lists. The page's data is the list's values from the head; a node's id
 * in a scene is its position in that list when the run started.
 */
export type ListOperation = 'Reversal' | 'Find Cycle' | 'Insert' | 'Delete';

export const LIST_OPERATIONS: ListOperation[] = [
  'Reversal',
  'Find Cycle',
  'Insert',
  'Delete',
];

export const MAX_LIST_NODES = 12;

/**
 * `count` different values from 1 to 99, so that two pointers showing the same
 * value are at the same node. Typed lists may still repeat values.
 */
export const randomListValues = (count: number) => {
  const pool = Array.from({ length: 99 }, (_, i) => i + 1);
  return Array.from(
    { length: count },
    () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
  );
};

export interface ListShape {
  /** Adds `prev` links and a tail. */
  doubly?: boolean;
  /** Position the last node links back to, or null for no cycle. */
  cycleTo?: number | null;
}

export const buildList = (
  values: number[],
  { doubly = false, cycleTo = null }: ListShape = {},
): ListScene => {
  const last = values.length - 1;
  const nodes = values.map((value, id): ListNode => ({
    id,
    value,
    next: id < last ? id + 1 : cycleTo,
    ...(doubly ? { prev: id > 0 ? id - 1 : null } : {}),
  }));
  return {
    nodes,
    head: nodes.length ? 0 : null,
    ...(doubly ? { tail: nodes.length ? last : null } : {}),
    pointers: {},
  };
};

/** The values from the head, stopping at the end or before a repeated node. */
export const listValues = ({ nodes, head }: ListScene) => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const values: number[] = [];
  let node = head === null ? undefined : byId.get(head);
  while (node) {
    byId.delete(node.id);
    values.push(node.value);
    node = node.next === null ? undefined : byId.get(node.next);
  }
  return values;
};

export interface ListInput {
  values: number[];
  /** Find Cycle: position the last node links back to. */
  cycleTo: number | null;
  /** Insert and Delete: the target value. */
  value: number;
  /** Insert: the new node's position, from 0 to the length. */
  index: number;
}

/** The values a finished run leaves behind. */
export const resultValues = (
  operation: ListOperation,
  { values, value, index }: ListInput,
) => {
  switch (operation) {
    case 'Reversal':
      return [...values].reverse();
    case 'Insert':
      return [...values.slice(0, index), value, ...values.slice(index)];
    case 'Delete': {
      const at = values.indexOf(value);
      return at === -1 ? [...values] : values.filter((_, i) => i !== at);
    }
    default:
      return [...values];
  }
};

type Variables = ListStep['variables'];
type Action = ListStep['action'];

/** The list a run works on; every step gets its own copy of it. */
const createModel = (values: number[], shape: ListShape) => {
  const start = buildList(values, shape);
  const model = {
    nodes: start.nodes,
    head: start.head,
    tail: start.tail,
    pointers: {} as Record<string, number | null>,
    found: [] as number[],
    node: (id: number) => model.nodes.find((node) => node.id === id)!,
    /**
     * A node as the variables panel shows it: its value, with its position too
     * if the list repeats values.
     */
    show: (id: number | null | undefined) => {
      if (id === null || id === undefined) return 'null';
      const { value } = model.node(id);
      const repeats =
        new Set(model.nodes.map((node) => node.value)).size <
        model.nodes.length;
      const position = model.nodes.findIndex((node) => node.id === id) + 1;
      return repeats ? `${value} (node ${position})` : value;
    },
    step: (
      line: number,
      variables: Variables,
      action?: Action,
      changed?: ListScene['changed'],
    ): ListStep => ({
      line,
      action,
      variables,
      list: {
        nodes: model.nodes.map((node) => ({ ...node })),
        head: model.head,
        ...(model.tail === undefined ? {} : { tail: model.tail }),
        pointers: { ...model.pointers },
        ...(changed ? { changed } : {}),
        ...(model.found.length ? { found: [...model.found] } : {}),
      },
    }),
  };
  return model;
};

// --- REVERSAL ---
export const reverseTraceCode = `function reverse(head) {
  let prev = null;
  let curr = head;
  while (curr) {
    const next = curr.next;
    curr.next = prev;
    prev = curr;
    curr = next;
  }
  return prev; // the new head
}`;

export async function* reverse({
  values,
}: ListInput): AsyncGenerator<ListStep> {
  const list = createModel(values, {});
  const { pointers, show } = list;
  const variables = () =>
    Object.fromEntries(
      Object.entries(pointers).map(([name, id]) => [name, show(id)]),
    );

  yield list.step(1, {});
  pointers.prev = null;
  yield list.step(2, variables());
  let curr = list.head;
  pointers.curr = curr;
  yield list.step(3, variables());

  for (;;) {
    delete pointers.next;
    yield list.step(4, variables(), 'read');
    if (curr === null) break;
    const node = list.node(curr);
    const next = node.next;
    pointers.next = next;
    yield list.step(5, variables(), 'read');
    node.next = pointers.prev;
    yield list.step(6, variables(), 'move', [{ from: curr, link: 'next' }]);
    pointers.prev = curr;
    yield list.step(7, variables(), 'move');
    curr = next;
    pointers.curr = curr;
    yield list.step(8, variables(), 'move');
  }

  list.head = pointers.prev;
  yield list.step(10, {
    ...variables(),
    status:
      list.head === null
        ? 'list is empty'
        : `reversed, new head is ${show(list.head)}`,
  });
}

// --- FIND CYCLE ---
export const findCycleTraceCode = `function findCycle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) {
      const meeting = slow;
      slow = head;
      while (slow !== fast) {
        slow = slow.next;
        fast = fast.next;
      }
      return { meeting, start: slow };
    }
  }
  return null;
}`;

export async function* findCycle({
  values,
  cycleTo,
}: ListInput): AsyncGenerator<ListStep> {
  const list = createModel(values, { cycleTo });
  const { pointers, show } = list;
  const variables = () =>
    Object.fromEntries(
      Object.entries(pointers).map(([name, id]) => [name, show(id)]),
    );
  const after = (id: number) => list.node(id).next;

  yield list.step(1, {});
  let slow = list.head;
  pointers.slow = slow;
  yield list.step(2, variables());
  let fast = list.head;
  pointers.fast = fast;
  yield list.step(3, variables());

  for (;;) {
    yield list.step(4, variables(), 'read');
    if (fast === null || after(fast) === null) break;
    slow = after(slow!);
    pointers.slow = slow;
    yield list.step(5, variables(), 'move');
    fast = after(after(fast)!);
    pointers.fast = fast;
    yield list.step(6, variables(), 'move');
    yield list.step(7, variables(), 'compare');
    if (slow !== fast) continue;

    const meeting = slow!;
    pointers.meeting = meeting;
    yield list.step(8, variables(), 'read');
    slow = list.head;
    pointers.slow = slow;
    yield list.step(9, variables(), 'move');
    for (;;) {
      yield list.step(10, variables(), 'compare');
      if (slow === fast) break;
      slow = after(slow!);
      pointers.slow = slow;
      yield list.step(11, variables(), 'move');
      fast = after(fast!);
      pointers.fast = fast;
      yield list.step(12, variables(), 'move');
    }
    list.found = [slow!];
    yield list.step(14, {
      ...variables(),
      cycleStart: show(slow),
      status: `cycle starts at ${list.node(slow!).value} (node ${slow! + 1}), pointers met at ${list.node(meeting).value} (node ${meeting + 1})`,
    });
    return;
  }

  yield list.step(17, { ...variables(), status: 'no cycle' });
}

// --- INSERT (doubly linked) ---
export const insertTraceCode = `function insert(list, index, value) {
  const node = { value, prev: null, next: null };
  let after = list.head;
  for (let i = 0; i < index; i++) {
    after = after.next;
  }
  const before = after ? after.prev : list.tail;
  node.prev = before;
  node.next = after;
  if (before) before.next = node;
  else list.head = node;
  if (after) after.prev = node;
  else list.tail = node;
  return list;
}`;

export async function* insert({
  values,
  value,
  index,
}: ListInput): AsyncGenerator<ListStep> {
  const list = createModel(values, { doubly: true });
  const { pointers, show } = list;
  const base: Variables = { index, value };
  const variables = (extra: Variables = {}) => ({
    ...base,
    ...Object.fromEntries(
      Object.entries(pointers).map(([name, id]) => [name, show(id)]),
    ),
    ...extra,
  });

  yield list.step(1, variables());
  const id = values.length;
  const node: ListNode = { id, value, next: null, prev: null };
  // Drawn at the position it is going to take
  list.nodes.splice(index, 0, node);
  list.found = [id];
  pointers.node = id;
  yield list.step(2, variables(), 'move');

  let after = list.head;
  pointers.after = after;
  yield list.step(3, variables(), 'read');
  for (let i = 0; ; i++) {
    yield list.step(4, variables({ i }), 'compare');
    if (i >= index) break;
    after = list.node(after!).next;
    pointers.after = after;
    yield list.step(5, variables({ i }), 'move');
  }

  const before = after === null ? list.tail! : list.node(after).prev!;
  pointers.before = before;
  yield list.step(7, variables(), 'read');

  node.prev = before;
  yield list.step(8, variables(), 'move', [{ from: id, link: 'prev' }]);
  node.next = after;
  yield list.step(9, variables(), 'move', [{ from: id, link: 'next' }]);
  if (before !== null) {
    list.node(before).next = id;
    yield list.step(10, variables(), 'move', [{ from: before, link: 'next' }]);
  } else {
    list.head = id;
    yield list.step(11, variables(), 'move');
  }
  if (after !== null) {
    list.node(after).prev = id;
    yield list.step(12, variables(), 'move', [{ from: after, link: 'prev' }]);
  } else {
    list.tail = id;
    yield list.step(13, variables(), 'move');
  }

  yield list.step(
    14,
    variables({ status: `inserted ${value} at position ${index}` }),
  );
}

// --- DELETE (doubly linked) ---
export const deleteTraceCode = `function remove(list, value) {
  let curr = list.head;
  while (curr && curr.value !== value) {
    curr = curr.next;
  }
  if (!curr) return list;
  if (curr.prev) curr.prev.next = curr.next;
  else list.head = curr.next;
  if (curr.next) curr.next.prev = curr.prev;
  else list.tail = curr.prev;
  return list;
}`;

export async function* remove({
  values,
  value,
}: ListInput): AsyncGenerator<ListStep> {
  const list = createModel(values, { doubly: true });
  const { pointers, show } = list;
  const variables = (extra: Variables = {}) => ({
    value,
    ...('curr' in pointers ? { curr: show(pointers.curr) } : {}),
    ...extra,
  });

  yield list.step(1, variables());
  let curr = list.head;
  pointers.curr = curr;
  yield list.step(2, variables(), 'read');
  for (;;) {
    yield list.step(3, variables(), 'compare');
    if (curr === null || list.node(curr).value === value) break;
    curr = list.node(curr).next;
    pointers.curr = curr;
    yield list.step(4, variables(), 'move');
  }

  if (curr === null) {
    yield list.step(6, variables({ status: `${value} is not in the list` }));
    return;
  }
  list.found = [curr];
  yield list.step(6, variables(), 'read');

  const { prev = null, next } = list.node(curr);
  if (prev !== null) {
    list.node(prev).next = next;
    yield list.step(7, variables(), 'move', [{ from: prev, link: 'next' }]);
  } else {
    list.head = next;
    yield list.step(8, variables(), 'move');
  }
  if (next !== null) {
    list.node(next).prev = prev;
    yield list.step(9, variables(), 'move', [{ from: next, link: 'prev' }]);
  } else {
    list.tail = prev;
    yield list.step(10, variables(), 'move');
  }

  // Nothing links to the node any more, and `curr` goes out of scope
  list.nodes = list.nodes.filter((node) => node.id !== curr);
  list.found = [];
  delete pointers.curr;
  yield list.step(11, { value, status: `deleted ${value}` });
}

const walk: Complexity = {
  best: 'O(n)',
  average: 'O(n)',
  worst: 'O(n)',
  space: 'O(1)',
};

export interface ListAlgoData {
  gen: (input: ListInput) => AsyncGenerator<ListStep>;
  algorithmTraceCode: string;
  complexity: Complexity;
  doubly: boolean;
  /** Whether the operation takes the target value. */
  needsValue: boolean;
}

export const listAlgorithms: Record<ListOperation, ListAlgoData> = {
  Reversal: {
    gen: reverse,
    algorithmTraceCode: reverseTraceCode,
    complexity: walk,
    doubly: false,
    needsValue: false,
  },
  'Find Cycle': {
    gen: findCycle,
    algorithmTraceCode: findCycleTraceCode,
    complexity: walk,
    doubly: false,
    needsValue: false,
  },
  Insert: {
    gen: insert,
    algorithmTraceCode: insertTraceCode,
    complexity: { ...walk, best: 'O(1)' },
    doubly: true,
    needsValue: true,
  },
  Delete: {
    gen: remove,
    algorithmTraceCode: deleteTraceCode,
    complexity: { ...walk, best: 'O(1)' },
    doubly: true,
    needsValue: true,
  },
};
