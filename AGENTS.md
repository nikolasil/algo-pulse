# AGENTS.md

## Overview
Algo Pulse is a diagnostic and visualization engine for pathfinding, sorting, searching, tree, graph, and linked-list algorithms. Built with Next.js 16 (App Router), React 19, and Tailwind CSS 4.

## 1. Development Commands
- **Start Development Server**: `npm run dev`
- **Build for Production**: `npm run build`
- **Lint Codebase**: `npm run lint`
- **Type Check**: `npm run typecheck`
- **Production Server**: `npm run start`
- **Node**: 24.x (`engines` in `package.json`)
- **Versions**: Semantic versioning, explained in `CHANGELOG.md`. A pull request that changes what visitors see runs `npm version <major|minor|patch> --no-git-tag-version` and adds a `## <version>` section to `CHANGELOG.md`. After the merge, `.github/workflows/release.yml` creates the tag and GitHub release; do not create tags by hand.
- **CI**: `.github/workflows/ci.yml` runs lint, typecheck, tests, build and `npm audit` on pull requests only, since a merge would repeat the same run. Update a branch that is behind `master` before merging it, so that its run covers the result.

### Testing
Vitest (jsdom + Testing Library) is configured in `vitest.config.ts`. Tests live in `tests/`, with shared setup in `tests/setup.ts`.
- **All tests**: `npm test` (watch mode; `npm test -- --run` for a single pass)
- **Single file**: `npm test -- <path_to_file>` or `npx vitest run <path_to_file>`
- **Coverage**: `npm run test:coverage`

## 2. Code Style & Architecture

### Tech Stack
- **Framework**: Next.js 16 (App Router)
- **State Management**: React Hooks (`useState`, `useReducer`, `useRef`, `useCallback`)
- **Animations**: CSS transitions; `framer-motion` for panels, dialogs and stat cards
- **Icons**: `lucide-react`
- **Styling**: Tailwind CSS 4 (palette tokens in `src/app/globals.css`)
- **React Compiler**: enabled (`reactCompiler` in `next.config.ts`)
- **Syntax Highlighting**: `react-syntax-highlighter`

### Component Guidelines
- Use **functional components** with arrow function syntax.
- Place `'use client';` at the top of files that use hooks or browser APIs.
- Use **PascalCase** for component files and names (e.g., `GridVisualizer.tsx`).
- Keep components small and focused. Move complex logic to custom hooks in `src/hooks/`.

### TypeScript Usage
- **Strict Mode**: Enabled. Avoid `any`.
- **Imports**: Use `import type` for type-only imports.
- **Interfaces**: Prefer `interface` for object definitions and `type` for unions/primitives.
- **Path Aliases**: Use `@/*` for imports from the `src` directory.
- **Shared Types**: Use `VisualState` and `AllStepTypes` from `@/hooks/algorithms/general.ts` for consistency across different algorithm categories.

### Naming Conventions
- **Variables/Functions**: `camelCase` (e.g., `updateGrid`, `currentStepIdx`).
- **Constants**: `UPPER_SNAKE_CASE` (e.g., `BUBBLE_SORT_TRACE_CODE`).
- **Hooks**: `use` prefix (e.g., `useAlgorithm`, `usePathfindingLogic`).
- **Types/Interfaces**: `PascalCase` (e.g., `SortStep`, `VisualState`).
- **Component Files**: `PascalCase.tsx` (e.g., `ControlPanel.tsx`).

### Algorithm Implementation Pattern
Algorithms must be implemented as **Async Generators** to support step-by-step visualization and history tracking.
- File location: `src/hooks/algorithms/`
- Pattern:
  ```typescript
  export async function* myAlgorithm(input: InputType): AsyncGenerator<StepType> {
    // 1. Initial yield with starting state
    yield { line: 1, variables: { status: 'starting' } };
    
    // 2. Main loop yielding at each critical step
    for (let i = 0; i < input.length; i++) {
      yield { line: 2, comparing: [i], action: 'compare', variables: { i } };
      // logic...
      if (condition) {
        yield { line: 3, array: [...newArray], variables: { i, swapped: true } };
      }
    }
  }
  ```
- **Step Objects**: Should include `line` (matching trace code), `variables` (for the debugger view), and category-specific fields like `comparing`, `pivot`, or `cells` (the grid cells that changed).
- **`action`**: `'compare' | 'move' | 'read'`, the one operation a step performs. It drives bar colors and captions; neither it nor `comparing` carries over to the next step.
- **`work`**: What a comparison run ranks by. Sorting and searching count the steps with an `action` (`countWork` in `src/hooks/benchmark.ts`); pathfinding counts the cells visited.
- **Trace Code**: Every algorithm should have a corresponding `export const [name]TraceCode = \`...\`` string that provides a simplified JavaScript implementation for the `CodeViewer` component.
- **Explanations**: `src/hooks/algorithms/explain.ts` says why a step happens, by trace line. Change it together with the generator and trace code. `quiz.ts` asks about the comparison steps in the same way; `useQuiz` passes `pauseAt` to `runSimulation` to stop there. `caseInputs.ts` holds the best and worst case inputs.
- **Complexity**: `ComplexityChart` draws the `best`, `average` and `worst` strings. A new notation must be added to `NOTATIONS` in `src/hooks/algorithms/growth.ts`, or no chart is shown. The `/complexity` page measures instead: `measureGrowth` in `src/hooks/measure.ts` counts the steps with an `action` at several sizes.

### State Management & Hooks
- **useAlgorithm Hook**: Central logic for running, pausing, and stepping through generators. Use its returned values (`array`, `grid`, `comparing`, `action`, `activeLine`, `variables`) in visualizer components.
- **Memoization**: The React Compiler memoizes components, so page-level handlers need no `useCallback`. Keep it for functions that hooks return and effects depend on.
- **Refs**: Use `useRef` for values that need to be accessed inside asynchronous loops without triggering re-renders (like `pauseRef`, `speedRef`, `sessionRef`).

### UI & Styling
- **Theme**: Dark mode only.
- **Color Palette**: Use the tokens defined in `src/app/globals.css`:
  - `surface-*`: Backgrounds, borders and text.
  - `primary-*` (cyan): Accent, selection and focus.
  - `success-*`: Found, sorted or successful state.
  - `warning-*`: Pivot and special attention state.
  - `error-*`: Errors and Stop.
- **Animations**: Bars in `BarVizualizer` and nodes in `TreeVisualizer` move with CSS transitions, and `GridVisualizer` cells are memoized, so that a step only re-renders what changed. Do not wrap them in `framer-motion`.
- **Responsive Design**: Ensure components like `ControlPanel` and `Sidebar` are usable on different screen sizes.

### Error Handling
- Use standard `try/catch` blocks for asynchronous operations.
- Ensure algorithms check for `undefined` when accessing array indices or grid nodes.
- Log significant errors to the console. `TelemetryLog` only lists the runs of the current session.
- Gracefully handle algorithm interruptions (e.g., when the user clicks 'Reset' while an algorithm is running).

## 3. Directory Structure
- `src/app/`: App router pages and layouts.
- `src/components/`: Reusable UI components. `WorkspacePanels` is the shared page layout for controls, tabs and visualization. `OperationPicker` is the operation button group of the structure pages.
- `src/hooks/`: Custom hooks and algorithm implementations. Comparison runs share `useBenchmarkToken` (`benchmark.ts`, cancellation) and `useBenchmarkPause`.
- `src/structures/`: Logic for specific data structures. `treeAlgorithms.ts` holds the binary search tree generators; the page state is the tree's values in preorder, and `TreeStep` indices refer to that list. `listAlgorithms.ts` and `graphAlgorithms.ts` (with `graphData.ts`) hold the linked-list and graph generators. Their pages keep their own editable data and draw the run's scene over it: `ListStep.list` is a `ListScene` (nodes, links by id, named pointers) and `GraphStep.graph` a `GraphScene` (current node, visited nodes, edge states, notes). `useAlgorithm` returns them as `list` and `graph`, `null` when idle or stopped and kept after a finished run. A step must yield a new scene object, never change one already yielded.
- `src/types/`: Global and shared type definitions.

## 4. Cursor & Copilot Rules
(No project-specific rules found in `.cursorrules` or `.github/`. Follow the guidelines above and standard Next.js best practices.)
