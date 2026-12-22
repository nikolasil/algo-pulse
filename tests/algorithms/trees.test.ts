import { describe, expect, it } from 'vitest';
import type { TreeStep } from '@/hooks/algorithms/general';
import {
  inOrder,
  insert,
  postOrder,
  preOrder,
  randomValues,
  remove,
  search,
  toPreorder,
  treeAlgorithms,
} from '@/structures/treeAlgorithms';

//        50
//     30      70
//   20  40  60  80
const TREE = [50, 30, 20, 40, 70, 60, 80];

const run = async (generator: AsyncGenerator<TreeStep>) => {
  const steps: TreeStep[] = [];
  for await (const step of generator) {
    steps.push({ ...step, visited: step.visited && [...step.visited] });
  }
  return steps;
};

/** The state after all steps: omitted fields carry over. */
const final = async (generator: AsyncGenerator<TreeStep>) =>
  (await run(generator)).reduce<TreeStep>(
    (state, step) => ({
      ...state,
      ...Object.fromEntries(
        Object.entries(step).filter(([, value]) => value !== undefined),
      ),
    }),
    { line: 0, array: TREE, variables: {} },
  );

const valuesAt = (array: number[] = [], indices: number[] = []) =>
  indices.map((i) => array[i]);

describe('tree helpers', () => {
  it('normalizes to preorder and drops duplicates', () => {
    expect(toPreorder([50, 70, 30, 20, 50, 60, 40, 80])).toEqual(TREE);
  });

  it('draws different values from 1 to 99', () => {
    const values = randomValues(31);
    expect(new Set(values).size).toBe(31);
    expect(values.every((v) => v >= 1 && v <= 99)).toBe(true);
  });

  it('starts every operation with a step that changes nothing', async () => {
    for (const { gen } of Object.values(treeAlgorithms)) {
      const { value } = await gen(TREE, 40).next();
      expect(Object.keys(value as TreeStep)).toEqual(['line', 'variables']);
    }
  });
});

describe('search', () => {
  it('follows the path to the value', async () => {
    const end = await final(search(TREE, 60));
    expect(end.array?.[end.found!]).toBe(60);
    expect(valuesAt(end.array, end.visited)).toEqual([50, 70, 60]);
  });

  it('reports a missing value and handles an empty tree', async () => {
    expect((await final(search(TREE, 65))).found).toBeUndefined();
    const steps = await run(search([], 1));
    expect(steps.at(-1)?.variables.status).toBe('1 is not in the tree');
  });
});

describe('insert', () => {
  it('adds a leaf and re-indexes the path', async () => {
    const end = await final(insert(TREE, 35));
    expect(end.array).toEqual([50, 30, 20, 40, 35, 70, 60, 80]);
    expect(end.array?.[end.found!]).toBe(35);
    expect(valuesAt(end.array, end.visited)).toEqual([50, 30, 40]);
  });

  it('ignores a duplicate and fills an empty tree', async () => {
    expect((await final(insert(TREE, 40))).array).toEqual(TREE);
    expect((await run(insert([], 7))).at(-1)?.array).toEqual([7]);
  });
});

describe('delete', () => {
  it.each([
    ['a leaf', TREE, 20, [50, 30, 40, 70, 60, 80]],
    ['a node with one child', [50, 30, 20], 30, [50, 20]],
    ['a node with two children', TREE, 30, [50, 40, 20, 70, 60, 80]],
    ['the root', TREE, 50, [60, 30, 20, 40, 70, 80]],
    ['the only node', [5], 5, []],
    ['a missing value', TREE, 99, TREE],
  ])('removes %s', async (_, values, value, expected) => {
    const end = await final(remove(values, value));
    expect(end.array ?? values).toEqual(expected);
  });
});

describe('traversals', () => {
  it.each([
    ['in', inOrder, [20, 30, 40, 50, 60, 70, 80]],
    ['pre', preOrder, TREE],
    ['post', postOrder, [20, 40, 30, 60, 80, 70, 50]],
  ])('visits in %s-order', async (_, traversal, expected) => {
    const end = await final(traversal(TREE));
    expect(valuesAt(TREE, end.visited)).toEqual(expected);
    expect(end.variables.output).toBe(expected.join(', '));
  });

  it('handles an empty tree', async () => {
    const steps = await run(inOrder([]));
    expect(steps.at(-1)?.variables.status).toBe('tree is empty');
  });
});

describe('operation tags', () => {
  it('highlights on the step itself, with nothing carried over', async () => {
    for (const { gen } of Object.values(treeAlgorithms)) {
      for (const value of [20, 35, 50]) {
        for (const step of await run(gen(TREE, value))) {
          if (step.comparing?.length) expect(step.action).toBeDefined();
        }
      }
    }
    const inserted = await run(insert(TREE, 35));
    for (const step of inserted.filter((s) => s.line === 5)) {
      expect(step.comparing).toHaveLength(1);
      expect(step.action).toBe('compare');
    }
    const searched = await run(search(TREE, 60));
    for (const step of searched.filter((s) => s.line === 4)) {
      expect(step.comparing).toHaveLength(1);
    }
  });
});
