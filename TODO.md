# TODO

The two modules marked "Planned" on the home page. The trees module
(`src/app/structures/trees`, `src/structures/treeAlgorithms.ts`,
`TreeVisualizer`) is the closest example to follow.

## Linked Structures (`/structures/linked-list`)

Suggested first: one row of nodes is simpler to draw than a graph.

- [ ] Define `ListStep` in `general.ts` (nodes, `next`/`prev` links, named pointers such as `prev`, `curr`, `slow`, `fast`) and support it in `useAlgorithm`
- [ ] Write `src/structures/listAlgorithms.ts`, with trace code and complexity for each:
  - [ ] Reversal
  - [ ] Cycle Detection (Floyd's slow and fast pointers)
  - [ ] Doubly Linked: insert and delete, updating both links
- [ ] Build `ListVisualizer`: nodes, arrows, pointer labels, the link back for a cycle, wrapping on phones
- [ ] Let the user edit the values and choose where the cycle starts, or have none
- [ ] Build the page and its `layout.tsx` metadata
- [ ] Test empty lists, one node, no cycle, and a cycle to the first node

## Graph Theory (`/structures/graphs`)

- [ ] Define `GraphStep` in `general.ts` (nodes, weighted edges, edge states, visited nodes) and support it in `useAlgorithm`
- [ ] Write `src/structures/graphAlgorithms.ts`, with trace code and complexity for each:
  - [ ] Prim's
  - [ ] Kruskal (show the union-find sets)
  - [ ] Topological Sort (Kahn's algorithm, showing in-degrees and the queue)
- [ ] Generate graphs: connected and weighted for Prim's and Kruskal, directed for Topological Sort
- [ ] Build `GraphVisualizer`: node layout, edge weights, arrows for directed edges, and edges shown as considered, accepted or rejected
- [ ] Let the user add, move and remove nodes and edges
- [ ] Show the running tree weight, or the order so far
- [ ] Build the page and its `layout.tsx` metadata
- [ ] Test that Prim's and Kruskal reach the same total weight, and cover disconnected graphs and directed graphs with a cycle

## When each module is ready

- [ ] Set its status to `ACTIVE` in `src/app/page.tsx`
- [ ] Add its route to `src/app/sitemap.ts`
- [ ] Update the site description, share image, README and AGENTS.md
- [ ] Check it on a phone and with the keyboard only
