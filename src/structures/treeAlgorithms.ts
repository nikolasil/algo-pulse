import type { Complexity, TreeStep } from '@/hooks/algorithms/general';

/**
 * Binary search tree. The visualizer state is the list of its values in
 * preorder: inserting them one by one rebuilds exactly the same shape, so step
 * indices always refer to positions in that list.
 */
export interface TreeNode {
  value: number;
  left: TreeNode | null;
  right: TreeNode | null;
}

export type TreeOperation =
  | 'Insert'
  | 'Delete'
  | 'Search'
  | 'In-order'
  | 'Pre-order'
  | 'Post-order';

export const TREE_OPERATIONS: TreeOperation[] = [
  'Insert',
  'Delete',
  'Search',
  'In-order',
  'Pre-order',
  'Post-order',
];

export const MAX_TREE_NODES = 31;

const createNode = (value: number): TreeNode => ({
  value,
  left: null,
  right: null,
});

/** Inserts in place and returns the root. Duplicates are ignored. */
const insertValue = (root: TreeNode | null, value: number): TreeNode => {
  if (!root) return createNode(value);
  let node = root;
  while (node.value !== value) {
    const side = value < node.value ? 'left' : 'right';
    const child = node[side];
    if (!child) {
      node[side] = createNode(value);
      break;
    }
    node = child;
  }
  return root;
};

export const buildTree = (values: number[]) =>
  values.reduce<TreeNode | null>(insertValue, null);

export const preorderValues = (node: TreeNode | null): number[] =>
  node
    ? [node.value, ...preorderValues(node.left), ...preorderValues(node.right)]
    : [];

/** The preorder form of the tree that inserting `values` in order builds. */
export const toPreorder = (values: number[]) =>
  preorderValues(buildTree(values));

/** `count` different values from 1 to 99, in random order. */
export const randomValues = (count: number) => {
  const pool = Array.from({ length: 99 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
};

const deleteNode = (node: TreeNode | null, value: number): TreeNode | null => {
  if (!node) return null;
  if (value < node.value) node.left = deleteNode(node.left, value);
  else if (value > node.value) node.right = deleteNode(node.right, value);
  else {
    if (!node.left) return node.right;
    if (!node.right) return node.left;
    let next = node.right;
    while (next.left) next = next.left;
    node.value = next.value;
    node.right = deleteNode(node.right, next.value);
  }
  return node;
};

// --- INSERT ---
export const insertTraceCode = `function insert(root, value) {
  if (!root) return createNode(value);
  let node = root;
  while (node.value !== value) {
    const side = value < node.value ? 'left' : 'right';
    if (!node[side]) {
      node[side] = createNode(value);
      break;
    }
    node = node[side];
  }
  return root;
}`;

export async function* insert(
  values: number[],
  value: number,
): AsyncGenerator<TreeStep> {
  yield { line: 1, variables: { value } };

  if (values.length === 0) {
    yield {
      line: 2,
      action: 'move',
      array: [value],
      found: 0,
      variables: { value, status: `inserted ${value} as root` },
    };
    return;
  }

  const path: number[] = [];
  let node = buildTree(values);
  while (node) {
    const index = values.indexOf(node.value);
    path.push(index);
    yield {
      line: 4,
      comparing: [index],
      action: 'compare',
      visited: path,
      variables: { value, node: node.value },
    };
    if (node.value === value) {
      yield {
        line: 12,
        found: index,
        variables: { value, status: `${value} is already in the tree` },
      };
      return;
    }

    const side: 'left' | 'right' = value < node.value ? 'left' : 'right';
    yield {
      line: 5,
      comparing: [index],
      action: 'compare',
      variables: { value, node: node.value, side },
    };
    if (!node[side]) break;
    node = node[side];
  }

  const next = toPreorder([...values, value]);
  yield {
    line: 7,
    action: 'move',
    array: next,
    // Positions shift when a value is added, so the path is indexed again
    visited: path.map((i) => next.indexOf(values[i])),
    found: next.indexOf(value),
    variables: { value, status: `inserted ${value}` },
  };
}

// --- DELETE ---
export const deleteTraceCode = `function remove(node, value) {
  if (!node) return null;
  if (value < node.value) node.left = remove(node.left, value);
  else if (value > node.value) node.right = remove(node.right, value);
  else {
    if (!node.left) return node.right;
    if (!node.right) return node.left;
    let next = node.right;
    while (next.left) next = next.left;
    node.value = next.value;
    node.right = remove(node.right, next.value);
  }
  return node;
}`;

export async function* remove(
  values: number[],
  value: number,
): AsyncGenerator<TreeStep> {
  yield { line: 1, variables: { value } };

  const path: number[] = [];
  let node = buildTree(values);
  while (node) {
    const index = values.indexOf(node.value);
    path.push(index);
    yield {
      line: value < node.value ? 3 : value > node.value ? 4 : 5,
      comparing: [index],
      // The match is the `else` branch, which compares nothing itself
      action: node.value === value ? 'read' : 'compare',
      visited: path,
      variables: { value, node: node.value },
    };
    if (node.value === value) break;
    node = value < node.value ? node.left : node.right;
  }

  if (!node) {
    yield {
      line: 2,
      variables: { value, status: `${value} is not in the tree` },
    };
    return;
  }

  let line = node.left ? 7 : 6;
  let status = `deleted ${value}`;
  if (node.left && node.right) {
    let next = node.right;
    for (;;) {
      const index = values.indexOf(next.value);
      path.push(index);
      yield {
        line: next === node.right ? 8 : 9,
        comparing: [index],
        action: 'read',
        visited: path,
        variables: { value, next: next.value },
      };
      if (!next.left) break;
      next = next.left;
    }
    line = 10;
    status = `deleted ${value}, replaced by ${next.value}`;
  }

  const result = preorderValues(deleteNode(buildTree(values), value));
  yield {
    line,
    action: 'move',
    array: result,
    visited: path
      .map((i) => result.indexOf(values[i]))
      .filter((i) => i !== -1),
    variables: { value, status },
  };
}

// --- SEARCH ---
export const searchTraceCode = `function search(node, value) {
  while (node) {
    if (value === node.value) return node;
    node = value < node.value ? node.left : node.right;
  }
  return null;
}`;

export async function* search(
  values: number[],
  value: number,
): AsyncGenerator<TreeStep> {
  yield { line: 1, variables: { value } };

  const path: number[] = [];
  let node = buildTree(values);
  while (node) {
    const index = values.indexOf(node.value);
    path.push(index);
    yield {
      line: 3,
      comparing: [index],
      action: 'compare',
      visited: path,
      variables: { value, node: node.value },
    };
    if (node.value === value) {
      yield {
        line: 3,
        found: index,
        variables: { value, status: `found ${value}` },
      };
      return;
    }
    const goLeft = value < node.value;
    yield {
      line: 4,
      comparing: [index],
      action: 'compare',
      variables: { value, node: node.value, side: goLeft ? 'left' : 'right' },
    };
    node = goLeft ? node.left : node.right;
  }

  yield {
    line: 6,
    variables: { value, status: `${value} is not in the tree` },
  };
}

// --- TRAVERSALS ---
export const inOrderTraceCode = `function inOrder(node, out) {
  if (!node) return;
  inOrder(node.left, out);
  out.push(node.value);
  inOrder(node.right, out);
}`;

export const preOrderTraceCode = `function preOrder(node, out) {
  if (!node) return;
  out.push(node.value);
  preOrder(node.left, out);
  preOrder(node.right, out);
}`;

export const postOrderTraceCode = `function postOrder(node, out) {
  if (!node) return;
  postOrder(node.left, out);
  postOrder(node.right, out);
  out.push(node.value);
}`;

type Order = 'in' | 'pre' | 'post';

const VISIT_LINE: Record<Order, number> = { pre: 3, in: 4, post: 5 };

async function* traverse(
  values: number[],
  order: Order,
): AsyncGenerator<TreeStep> {
  yield { line: 1, variables: { output: '' } };

  const visited: number[] = [];
  const out: number[] = [];

  async function* walk(node: TreeNode | null): AsyncGenerator<TreeStep> {
    if (!node) return;
    const index = values.indexOf(node.value);
    const variables = () => ({ node: node.value, output: out.join(', ') });
    function* visit(current: TreeNode): Generator<TreeStep> {
      out.push(current.value);
      visited.push(index);
      yield {
        line: VISIT_LINE[order],
        comparing: [index],
        action: 'read',
        visited: [...visited],
        variables: variables(),
      };
    }

    yield {
      line: 1,
      comparing: [index],
      action: 'read',
      variables: variables(),
    };
    if (order === 'pre') yield* visit(node);
    yield* walk(node.left);
    if (order === 'in') yield* visit(node);
    yield* walk(node.right);
    if (order === 'post') yield* visit(node);
  }

  yield* walk(buildTree(values));

  yield {
    line: 1,
    variables: {
      output: out.join(', '),
      status: values.length ? `visited ${out.length} nodes` : 'tree is empty',
    },
  };
}

export const inOrder = (values: number[]) => traverse(values, 'in');
export const preOrder = (values: number[]) => traverse(values, 'pre');
export const postOrder = (values: number[]) => traverse(values, 'post');

const pathComplexity: Complexity = {
  best: 'O(1)',
  average: 'O(log n)',
  worst: 'O(n)',
  space: 'O(1)',
};

const walkComplexity: Complexity = {
  best: 'O(n)',
  average: 'O(n)',
  worst: 'O(n)',
  space: 'O(h)',
};

export interface TreeAlgoData {
  gen: (values: number[], value: number) => AsyncGenerator<TreeStep>;
  algorithmTraceCode: string;
  complexity: Complexity;
  /** Whether the operation takes the target value. */
  needsValue: boolean;
}

export const treeAlgorithms: Record<TreeOperation, TreeAlgoData> = {
  Insert: {
    gen: insert,
    algorithmTraceCode: insertTraceCode,
    complexity: pathComplexity,
    needsValue: true,
  },
  Delete: {
    gen: remove,
    algorithmTraceCode: deleteTraceCode,
    // Recursive, so the call stack grows with the height
    complexity: { ...pathComplexity, space: 'O(h)' },
    needsValue: true,
  },
  Search: {
    gen: search,
    algorithmTraceCode: searchTraceCode,
    complexity: pathComplexity,
    needsValue: true,
  },
  'In-order': {
    gen: inOrder,
    algorithmTraceCode: inOrderTraceCode,
    complexity: walkComplexity,
    needsValue: false,
  },
  'Pre-order': {
    gen: preOrder,
    algorithmTraceCode: preOrderTraceCode,
    complexity: walkComplexity,
    needsValue: false,
  },
  'Post-order': {
    gen: postOrder,
    algorithmTraceCode: postOrderTraceCode,
    complexity: walkComplexity,
    needsValue: false,
  },
};
