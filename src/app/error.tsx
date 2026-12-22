'use client';

import { useEffect } from 'react';
import Link from 'next/link';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center text-slate-100">
      <h1 className="text-3xl font-black tracking-tight">
        Something went wrong
      </h1>
      <p className="max-w-sm text-sm text-slate-400">
        This view crashed. Try again, or return to the home page.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="cursor-pointer rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-bold text-cyan-400 transition-colors hover:bg-cyan-500/20"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-bold text-slate-300 transition-colors hover:bg-slate-800"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
