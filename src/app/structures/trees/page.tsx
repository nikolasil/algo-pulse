import { NavHeader } from '@/components/NavHeader';

export default function TreeTraversalPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-8">
        <NavHeader title="Tree Systems" subtitle="Planned" />
        <p className="text-sm leading-relaxed text-slate-400">
          Tree visualizations are not built yet. Sorting, searching and
          pathfinding are ready to explore from the home page.
        </p>
      </div>
    </main>
  );
}
