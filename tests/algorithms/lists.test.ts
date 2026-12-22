import { describe, expect, it } from 'vitest';
import type { ListScene, ListStep } from '@/hooks/algorithms/general';
import {
  buildList,
  findCycle,
  insert,
  LIST_OPERATIONS,
  listAlgorithms,
  listValues,
  randomListValues,
  remove,
  resultValues,
  reverse,
} from '@/structures/listAlgorithms';
import type { ListInput, ListOperation } from '@/structures/listAlgorithms';

const input = (over: Partial<ListInput> = {}): ListInput => ({
  values: [1, 2, 3],
  cycleTo: null,
  value: 9,
  index: 0,
  ...over,
});

const run = async (generator: AsyncGenerator<ListStep>) => {
  const steps: ListStep[] = [];
  for await (const step of generator) steps.push(step);
  return steps;
};

// Deterministic, so that a failure can be repeated
let seed = 7;
const random = (limit: number) => {
  seed = (seed * 48271) % 2147483647;
  return seed % limit;
};

const randomInput = (): ListInput => {
  const length = random(13);
  const values = Array.from({ length }, () => random(6) + 1);
  return {
    values,
    cycleTo: length && random(3) ? random(length) : null,
    value: random(8) + 1,
    index: random(length + 1),
  };
};

// --- Running the displayed code ---
interface JsNode {
  id: number;
  value: number;
  next: JsNode | null;
  prev: JsNode | null;
}

/** Records every write to a link, the head or the tail. */
const instrument = (writes: string[]) => {
  const track = <T extends object>(target: T, owner: string) =>
    new Proxy(target, {
      set(object, key, value: JsNode | null) {
        writes.push(`${owner}.${String(key)}=${value ? value.id : 'null'}`);
        return Reflect.set(object, key, value);
      },
    });
  return track;
};

const compile = (operation: ListOperation) => {
  const name = {
    Reversal: 'reverse',
    'Find Cycle': 'findCycle',
    Insert: 'insert',
    Delete: 'remove',
  }[operation];
  return new Function(
    `${listAlgorithms[operation].algorithmTraceCode}\nreturn ${name};`,
  )() as (...args: unknown[]) => unknown;
};

const makeNodes = (
  { values, cycleTo }: ListInput,
  doubly: boolean,
  track: ReturnType<typeof instrument>,
) => {
  const raw: JsNode[] = values.map((value, id) => ({
    id,
    value,
    next: null,
    prev: null,
  }));
  const nodes = raw.map((node) => track(node, String(node.id)));
  raw.forEach((node, i) => {
    node.next = nodes[i + 1] ?? (cycleTo === null ? null : nodes[cycleTo]);
    if (doubly) node.prev = nodes[i - 1] ?? null;
  });
  return nodes;
};

const jsValues = (head: JsNode | null) => {
  const out: number[] = [];
  for (let node = head; node; node = node.next) out.push(node.value);
  return out;
};

/** The writes that a run's scenes show, in order. */
const sceneWrites = (steps: ListStep[]) => {
  const writes: string[] = [];
  for (let i = 1; i < steps.length; i++) {
    const before = steps[i - 1].list!;
    const after = steps[i].list!;
    for (const { from, link } of after.changed ?? []) {
      const node = after.nodes.find((n) => n.id === from)!;
      writes.push(`${from}.${link}=${node[link] ?? 'null'}`);
    }
    // Only Insert and Delete write the list's head and tail
    if (after.tail === undefined) continue;
    for (const key of ['head', 'tail'] as const) {
      if (before[key] !== after[key]) {
        writes.push(`list.${key}=${after[key] ?? 'null'}`);
      }
    }
  }
  return writes;
};

/** Each step may differ from the one before only in what it says it wrote. */
const expectHonestScenes = (steps: ListStep[]) => {
  const seen = new Set<ListScene>();
  steps.forEach((step, i) => {
    const scene = step.list!;
    expect(seen.has(scene)).toBe(false);
    seen.add(scene);
    const ids = new Set(scene.nodes.map((n) => n.id));
    for (const id of [
      scene.head,
      scene.tail,
      ...Object.values(scene.pointers),
      ...(scene.found ?? []),
    ]) {
      if (id !== null && id !== undefined) expect(ids.has(id)).toBe(true);
    }
    expect((scene.changed ?? []).length).toBeLessThanOrEqual(1);
    if (i === 0) return;
    for (const node of scene.nodes) {
      const old = steps[i - 1].list!.nodes.find((n) => n.id === node.id);
      if (!old) continue;
      for (const link of ['next', 'prev'] as const) {
        if (old[link] !== node[link]) {
          expect(scene.changed).toContainEqual({ from: node.id, link });
        }
      }
    }
  });
};

/** A finished doubly linked list is consistent in both directions. */
const expectDoubly = (scene: ListScene, values: number[]) => {
  expect(listValues(scene)).toEqual(values);
  expect(scene.nodes).toHaveLength(values.length);
  let id = scene.tail ?? null;
  const backwards: number[] = [];
  while (id !== null) {
    const node = scene.nodes.find((n) => n.id === id)!;
    backwards.push(node.value);
    id = node.prev ?? null;
  }
  expect(backwards).toEqual([...values].reverse());
};

const check = async (operation: ListOperation, data: ListInput) => {
  const steps = await run(listAlgorithms[operation].gen(data));
  const lines = listAlgorithms[operation].algorithmTraceCode.split('\n');
  for (const step of steps) {
    expect(lines[step.line - 1]?.trim()).toMatch(/[^}\s]/);
  }
  expectHonestScenes(steps);
  const last = steps.at(-1)!;
  const expected = resultValues(operation, data);

  const writes: string[] = [];
  const track = instrument(writes);
  const doubly = listAlgorithms[operation].doubly;
  // The new node is created in the code itself, so it gets its id afterwards
  const nodes = makeNodes(
    { ...data, cycleTo: operation === 'Find Cycle' ? data.cycleTo : null },
    doubly,
    track,
  );
  writes.length = 0;
  const fn = compile(operation);

  if (operation === 'Reversal') {
    const head = fn(nodes[0] ?? null) as JsNode | null;
    expect(jsValues(head)).toEqual(expected);
    expect(listValues(last.list!)).toEqual(expected);
    expect(last.list!.head).toBe(head ? head.id : null);
    expect(sceneWrites(steps)).toEqual(writes);
  } else if (operation === 'Find Cycle') {
    const found = fn(nodes[0] ?? null) as {
      meeting: JsNode;
      start: JsNode;
    } | null;
    if (data.cycleTo === null) {
      expect(found).toBeNull();
      expect(last.variables.status).toBe('no cycle');
    } else {
      expect(found?.start.id).toBe(data.cycleTo);
      expect(last.list!.found).toEqual([data.cycleTo]);
      expect(last.list!.pointers.meeting).toBe(found?.meeting.id);
    }
    expect(sceneWrites(steps)).toEqual([]);
  } else {
    const list = track(
      { head: nodes[0] ?? null, tail: nodes.at(-1) ?? null },
      'list',
    );
    if (operation === 'Insert') {
      // Gives the node the code creates the id the generator uses
      const code = listAlgorithms.Insert.algorithmTraceCode.replace(
        'const node = { value, prev: null, next: null };',
        'const node = make(value);',
      );
      const make = (value: number) =>
        track(
          { id: data.values.length, value, prev: null, next: null },
          String(data.values.length),
        );
      const withIds = new Function('make', `${code}\nreturn insert;`)(make);
      withIds(list, data.index, data.value);
    } else {
      fn(list, data.value);
    }
    expect(jsValues(list.head)).toEqual(expected);
    expectDoubly(last.list!, expected);
    expect(sceneWrites(steps)).toEqual(writes);
  }
};

describe('buildList and listValues', () => {
  it('builds singly, doubly and cyclic lists', () => {
    expect(buildList([])).toEqual({ nodes: [], head: null, pointers: {} });
    expect(buildList([], { doubly: true }).tail).toBeNull();
    const cyclic = buildList([4, 5, 6], { cycleTo: 0 });
    expect(cyclic.nodes[2].next).toBe(0);
    expect(listValues(cyclic)).toEqual([4, 5, 6]);
  });
});

describe('displayed code against the generators', () => {
  it.each(LIST_OPERATIONS)('%s on many random lists', async (operation) => {
    for (let i = 0; i < 300; i++) await check(operation, randomInput());
  });

  it('handles empty and single-node lists', async () => {
    for (const operation of LIST_OPERATIONS) {
      await check(operation, input({ values: [] }));
      await check(operation, input({ values: [5], value: 5 }));
      await check(operation, input({ values: [5], value: 6, index: 1 }));
    }
  });

  it('finds cycles to the first node, the last node and none', async () => {
    for (const values of [[5], [1, 2], [1, 2, 3, 4, 5, 6, 7]]) {
      for (const cycleTo of [null, 0, values.length - 1]) {
        await check('Find Cycle', input({ values, cycleTo }));
      }
    }
  });

  it('deletes the head, the tail, the only node and the first duplicate', async () => {
    for (const value of [1, 3, 9]) await check('Delete', input({ value }));
    await check('Delete', input({ values: [7], value: 7 }));
    const steps = await run(remove(input({ values: [4, 2, 4], value: 4 })));
    expect(listValues(steps.at(-1)!.list!)).toEqual([2, 4]);
    expect(steps.at(-1)!.list!.head).toBe(1);
  });

  it('inserts at every position', async () => {
    for (let index = 0; index <= 3; index++) {
      await check('Insert', input({ index }));
    }
  });
});

describe('order of link writes', () => {
  it('links the new node before the neighbours point at it', async () => {
    const steps = await run(insert(input({ index: 1 })));
    expect(sceneWrites(steps)).toEqual([
      '3.prev=0',
      '3.next=1',
      '0.next=3',
      '1.prev=3',
    ]);
  });

  it('writes the head when inserting into an empty list', async () => {
    const steps = await run(insert(input({ values: [] })));
    expect(sceneWrites(steps)).toEqual([
      '0.prev=null',
      '0.next=null',
      'list.head=0',
      'list.tail=0',
    ]);
    expect(steps.filter((s) => s.list!.changed)).toHaveLength(2);
  });

  it('flips one link at a time during reversal', async () => {
    const steps = await run(reverse(input()));
    expect(sceneWrites(steps)).toEqual(['0.next=null', '1.next=0', '2.next=1']);
    for (const step of steps) {
      expect(step.list!.nodes.map((n) => n.id)).toEqual([0, 1, 2]);
    }
  });

  it('reports the meeting node and the start', async () => {
    const steps = await run(
      findCycle(input({ values: [10, 20, 30, 40, 50], cycleTo: 2 })),
    );
    expect(steps.at(-1)!.variables).toMatchObject({
      cycleStart: 30,
      status: 'cycle starts at 30 (node 3), pointers met at 40 (node 4)',
    });
  });
});

describe('Repeated values', () => {
  it('are never generated at random', () => {
    for (let i = 0; i < 200; i++) {
      const values = randomListValues(12);
      expect(new Set(values).size).toBe(12);
      expect(values.every((v) => v >= 1 && v <= 99)).toBe(true);
    }
  });

  it('show pointers with their position, only when a list has them', async () => {
    const repeated = await run(reverse(input({ values: [41, 7, 41] })));
    expect(repeated.map((s) => s.variables.curr)).toContain('41 (node 3)');
    const unique = await run(reverse(input({ values: [41, 7, 5] })));
    expect(unique.map((s) => s.variables.curr)).toContain(5);
  });
});
