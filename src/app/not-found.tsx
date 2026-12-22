import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center text-slate-100">
      <p className="font-mono text-sm tracking-widest text-cyan-400">404</p>
      <h1 className="text-3xl font-black tracking-tight">Page not found</h1>
      <p className="max-w-sm text-sm text-slate-400">
        There is nothing at this address.
      </p>
      <Link
        href="/"
        className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-bold text-cyan-400 transition-colors hover:bg-cyan-500/20"
      >
        Back to home
      </Link>
    </main>
  );
}
