# 💠 ALGO PULSE | Visual Algorithm

**Live demo:** https://algo-pulse-peach.vercel.app

**Algo Pulse** is a high-performance, interactive visualizer designed to demystify complex computational logic. It combines real-time data visualization, auditory sonification, and live code execution tracing.

## ⚡ Core Features

* **📊 Multi-Module Visualizers**: Sorting, searching, pathfinding and binary search trees (full list below).
* **💻 Live Code Trace**: Execution flow visualized through React Syntax Highlighter, synchronized with the current step of the algorithm.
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

A\* and Greedy Best-First let you choose a Manhattan or Euclidean heuristic. Graph and linked-list modules are planned; see [TODO.md](TODO.md).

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
* `src/structures/`: binary search tree generators
* `tests/`: Vitest suites
