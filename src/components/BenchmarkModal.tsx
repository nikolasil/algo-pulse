'use client';

import { useId, useLayoutEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { X, RotateCcw, Trophy, TrendingUp } from 'lucide-react';

export interface RawBenchmarkData {
  name: string;
  time: number;
  complexity: string;
  success?: boolean;
  size?: number;
  pathLength?: number;
}

interface BenchmarkModalProps {
  data: RawBenchmarkData[];
  onClose: () => void;
  onReRun: () => void;
}

export const formatMs = (time: number): string => {
  if (time === 0) return '0';
  if (time < 0.001) return '<0.001';
  if (time < 1) return String(Number(time.toPrecision(2)));
  return String(Number(time.toFixed(2)));
};

const formatDelta = (time: number, fastest: number): string => {
  if (time <= fastest) return 'FASTEST';
  // A percentage of zero is undefined, so show the absolute gap
  if (fastest <= 0) return `+${formatMs(time)}ms`;
  const percent = ((time - fastest) / fastest) * 100;
  return percent < 1 ? '+<1%' : `+${percent.toFixed(0)}%`;
};

export function BenchmarkModal({
  data,
  onClose,
  onReRun,
}: BenchmarkModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const hasData = data.length > 0;

  // Layout effect so close() runs while still attached, which restores focus
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => dialog.close?.();
  }, [hasData]);

  const results = useMemo(() => {
    const fastestTime = Math.min(...data.map((r) => r.time));

    return data.map((r) => ({
      ...r,
      isFastest: r.time <= fastestTime,
      delta: formatDelta(r.time, fastestTime),
    }));
  }, [data]);

  if (!data || data.length === 0) return null;

  const maxTime = Math.max(...results.map((r) => r.time));
  const isGrid = data.some((item) => item.pathLength !== undefined);
  const isSearch =
    !isGrid && data.some((item) => typeof item.success === 'boolean');

  const modeTitle = isGrid ? 'Pathfinding' : isSearch ? 'Searching' : 'Sorting';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        // The browser can force-close despite onCancel
        if (dialogRef.current && !dialogRef.current.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[85vh] p-0 bg-surface-900 text-surface-100 border border-surface-700 rounded-2xl shadow-2xl overflow-hidden open:flex open:flex-col animate-scale-in backdrop:bg-surface-950/90 backdrop:backdrop-blur-md"
    >
        {/* Header */}
        <div className="px-6 py-4 border-b border-surface-800 flex items-center justify-between bg-surface-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary-500/10">
              <Trophy size={20} className="text-primary-400" />
            </div>
            <div>
              <h3 id={titleId} className="text-lg font-bold text-surface-100">
                {modeTitle} Diagnostic
              </h3>
              <p className="text-xs text-surface-400">
                Performance comparison results
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-surface-800 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
            aria-label="Close modal"
          >
            <X size={18} className="text-surface-400" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Efficiency Chart */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp size={16} className="text-primary-400" />
              <h4 className="text-sm font-bold text-surface-200 uppercase tracking-wide">
                Efficiency Chart
              </h4>
            </div>
            <div className="space-y-3">
              {results.map((res) => (
                <div key={res.name} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-sm font-medium ${
                        res.isFastest ? 'text-primary-400' : 'text-surface-300'
                      }`}
                    >
                      {res.name}
                    </span>
                    <span className="text-xs font-mono text-surface-400">
                      {formatMs(res.time)}ms
                    </span>
                  </div>
                  <div className="h-2 w-full bg-surface-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(5, maxTime > 0 ? (res.time / maxTime) * 100 : 0)}%` }}
                      transition={{ duration: 0.5, ease: 'easeOut' }}
                      className={`h-full rounded-full transition-all ${
                        res.isFastest
                          ? 'bg-primary-500 shadow-lg shadow-primary-500/30'
                          : 'bg-surface-600'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Results Table */}
          <div>
            <h4 className="text-sm font-bold text-surface-200 uppercase tracking-wide mb-3">
              Engine Data
            </h4>
            <div className="space-y-2">
              {results.map((res) => (
                <div
                  key={res.name}
                  className={`flex items-center justify-between p-3 rounded-lg border transition-all ${
                    res.isFastest
                      ? 'bg-primary-500/5 border-primary-500/30'
                      : 'bg-surface-800/30 border-surface-700/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                        res.isFastest
                          ? 'bg-primary-500 text-surface-950'
                          : 'bg-surface-700 text-surface-400'
                      }`}
                    >
                      {res.name[0]}
                    </div>
                    <div>
                      <h5 className="text-sm font-medium text-surface-200">
                        {res.name}
                      </h5>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            res.isFastest
                              ? 'bg-primary-500/20 text-primary-400'
                              : 'bg-surface-700 text-surface-400'
                          }`}
                        >
                          {res.delta}
                        </span>
                        <span className="text-[10px] text-surface-400 font-mono uppercase">
                          {isGrid
                            ? `Visited: ${res.size ?? 0}`
                            : `Size: ${res.size ?? 0}`}
                        </span>
                        {(isGrid || isSearch) && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              res.success
                                ? 'bg-success-500/10 text-success-400'
                                : 'bg-error-500/10 text-error-400'
                            }`}
                          >
                            {res.success ? 'FOUND' : 'MISS'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-base font-mono font-bold ${
                        res.isFastest ? 'text-primary-400' : 'text-surface-300'
                      }`}
                    >
                      {formatMs(res.time)}ms
                    </div>
                    <div className="text-[10px] text-surface-400 font-mono uppercase">
                      {res.complexity}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-surface-800 flex gap-3 bg-surface-950/50">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-lg bg-surface-800 hover:bg-surface-700 text-surface-200 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
          >
            <X size={16} />
            <span className="text-sm font-medium uppercase">Dismiss</span>
          </button>
          <button
            type="button"
            onClick={onReRun}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-lg bg-primary-600 hover:bg-primary-500 text-surface-950 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
          >
            <RotateCcw size={16} />
            <span className="text-sm font-bold uppercase">Re-Run</span>
          </button>
        </div>
    </dialog>
  );
}
