# TODO

The linked-list and graph modules are live. What is still unchecked has not
been done.

## Linked Structures (`/structures/linked-list`)

- [x] Define `ListStep` in `general.ts` (nodes, `next`/`prev` links, named pointers such as `prev`, `curr`, `slow`, `fast`) and support it in `useAlgorithm`
- [x] Write `src/structures/listAlgorithms.ts`, with trace code and complexity for each:
  - [x] Reversal
  - [x] Cycle Detection (Floyd's slow and fast pointers)
  - [x] Doubly Linked: insert and delete, updating both links
- [x] Build `ListVisualizer`: nodes, arrows, pointer labels, the link back for a cycle, wrapping on phones
- [x] Let the user edit the values and choose where the cycle starts, or have none
- [x] Build the page and its `layout.tsx` metadata
- [x] Test empty lists, one node, no cycle, and a cycle to the first node

## Graph Theory (`/structures/graphs`)

- [x] Define `GraphStep` in `general.ts` (nodes, weighted edges, edge states, visited nodes) and support it in `useAlgorithm`
- [x] Write `src/structures/graphAlgorithms.ts`, with trace code and complexity for each:
  - [x] Prim's
  - [x] Kruskal (show the union-find sets)
  - [x] Topological Sort (Kahn's algorithm, showing in-degrees and the queue)
- [x] Generate graphs: connected and weighted for Prim's and Kruskal, directed for Topological Sort
- [x] Build `GraphVisualizer`: node layout, edge weights, arrows for directed edges, and edges shown as considered, accepted or rejected
- [x] Let the user add, move and remove nodes and edges
- [x] Show the running tree weight, or the order so far
- [x] Build the page and its `layout.tsx` metadata
- [x] Test that Prim's and Kruskal reach the same total weight, and cover disconnected graphs and directed graphs with a cycle

## When each module is ready

- [x] Set its status to `ACTIVE` in `src/app/page.tsx`
- [x] Add its route to `src/app/sitemap.ts`
- [x] Update the site description, share image, README and AGENTS.md
- [x] Check it with the keyboard only
- [ ] Check it on a real phone
