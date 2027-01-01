# 💠 ALGO PULSE | Visual Algorithm

[![Release](https://github.com/nikolasil/algo-pulse/actions/workflows/release.yml/badge.svg?branch=master)](https://github.com/nikolasil/algo-pulse/releases)

**Live demo:** https://algo-pulse-peach.vercel.app

**Algo Pulse** is a high-performance, interactive visualizer designed to demystify complex computational logic. It combines real-time data visualization, auditory sonification, and live code execution tracing.

![Quick sort running step by step, with the current code line, variables and bars highlighted](docs/images/quick-sort.gif)

| Pathfinding | Graphs |
| --- | --- |
| ![A* finding a path through a maze](docs/images/pathfinding.png) | ![Prim's algorithm building a minimum spanning tree](docs/images/graphs.png) |
| **Binary search trees** | **Linked lists** |
| ![Searching a binary search tree](docs/images/trees.png) | ![Finding a cycle in a linked list with slow and fast pointers](docs/images/linked-list.png) |

## ⚡ Core Features

* **📊 Multi-Module Visualizers**: Sorting, searching, pathfinding, binary search trees, graphs and linked lists (full list below).
* **💻 Live Code Trace**: Execution flow visualized through React Syntax Highlighter, synchronized with the current step of the algorithm.
* **📈 Complexity Chart**: The Complexity section plots how the best, average and worst case grow with the input, with a slider for the input size.
* **🧪 Complexity Lab**: The `/complexity` page counts the operations of up to three sorting algorithms on random, sorted or reversed input, and shows how the work grows.
* **💬 Plain Explanations**: Bubble, Insertion and Quick sort, and Linear and Binary search, say why each step happens.
* **🧠 Predict the Next Step**: A quiz that stops a run at each comparison, asks what happens next and explains the answer.
* **🎯 Best and Worst Cases**: One click loads an input that makes the chosen sorting or searching algorithm do little or much work.
* **⏱️ Benchmark Mode**: Compare different algorithms on identical datasets, ranked by the work they do (operations, comparisons or cells visited), with path costs for pathfinding.
* **📜 Telemetry History**: A results panel listing the runs from the current session.
* **📱 Adaptive UI**: Fully responsive, dark-themed dashboard built with Tailwind CSS and Framer Motion for smooth transitions.

## 🧮 Algorithms

| Module | Algorithms |
| --- | --- |
| Sorting (11) | Bubble, Quick, Merge, Selection, Insertion, Heap, Shell, Cocktail Shaker, Gnome, Comb, Counting |
| Searching (5) | Linear, Binary, Jump, Interpolation, Exponential |
| Pathfinding (5) | Dijkstra, A\*, Greedy Best-First, BFS, DFS |
| Binary search tree (6) | Insert, Delete, Search, In-order, Pre-order, Post-order |
| Graph (3) | Prim's, Kruskal, Topological Sort |
| Linked list (4) | Reversal, Find Cycle, Insert, Delete (the last two on a doubly linked list) |

A\* and Greedy Best-First let you choose a Manhattan or Euclidean heuristic. Open items are in [TODO.md](TODO.md).

## ⌨️ Keyboard Shortcuts

`Space` starts, pauses and resumes a run, `←` / `→` step while paused, and `Esc` stops it.

## 🚀 Getting Started

Requires Node.js 24.x.

```bash
npm install
npm run dev      # http://localhost:3000
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Vitest in watch mode (`npm test -- --run` for a single pass) |
| `npm test -- <path>` | Run one test file |

## 🏷️ Versions

Changes are listed in [CHANGELOG.md](CHANGELOG.md), and the home page footer shows the live version. To release one, run `npm version minor --no-git-tag-version` (or `major` / `patch`) in the pull request and add a section for it to the changelog. Merging it creates the tag and the GitHub release.

## 🛠️ Technical Stack

* **Framework**: [Next.js 16+](https://nextjs.org/) (App Router)
* **Language**: [TypeScript](https://www.typescriptlang.org/)
* **Animations**: [Framer Motion](https://www.framer.com/motion/)
* **Audio**: Web Audio API (OscillatorNode / GainNode)
* **Styling**: Tailwind CSS
* **Icons**: Lucide React
* **Testing**: Vitest + Testing Library

## ⚙️ How it Works: The Generator Pattern
To allow users to pause, rewind, or step through algorithms, Algo Pulse utilizes ES6 Generators. Instead of a standard loop, each algorithm yields a "Snapshot" of the current state:

```ts
export async function* bubbleSort({ array }: SortInput): AsyncGenerator<SortStep> {
  // ...
  yield { line: 4, comparing: [j, j + 1], action: 'compare', variables: { i, j } };
  // ...
}
```

`useAlgorithm` consumes these steps, keeps a history of them, and drives the visualizer and code trace.

## 📁 Project Structure

* `src/app/`: pages, layouts and metadata
* `src/components/`: UI components and visualizers
* `src/hooks/`: playback, audio and page logic (`algorithms/` holds the generators)
* `src/structures/`: binary search tree, graph and linked-list generators
* `tests/`: Vitest suites
