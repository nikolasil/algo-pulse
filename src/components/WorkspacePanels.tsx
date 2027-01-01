'use client';

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactNode } from 'react';
import { Pause, Play, SkipBack, SkipForward, Square } from 'lucide-react';
import {
  getMobilePanelId,
  getMobileTabId,
  MobileTabs,
} from '@/components/MobileTabs';
import type { MobileTabId } from '@/components/MobileTabs';

interface WorkspacePanelsProps {
  controls: ReactNode;
  code: ReactNode;
  stats: ReactNode;
  history: ReactNode;
  /** Small screens: keeps Pause and Stop in reach during a run. */
  run?: {
    active: boolean;
    isPaused: boolean;
    canPause: boolean;
    onTogglePause: () => void;
    onStop: () => void;
    /** Shows the step buttons. */
    canStep?: boolean;
    onStepBack?: () => void;
    onStepForward?: () => void;
  };
  /** The visualization: above the tabs on small screens, else below. */
  children: ReactNode;
}

const RUN_BUTTON =
  'flex flex-1 items-center justify-center gap-2 rounded-lg text-sm font-bold uppercase touch-target disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400';

const STEP_BUTTON =
  'flex items-center justify-center rounded-lg bg-surface-800 border border-surface-700 text-surface-200 touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400';

const panelProps = (tab: MobileTabId) => ({
  role: 'tabpanel',
  id: getMobilePanelId(tab),
  'aria-labelledby': getMobileTabId(tab),
});

// Below the `lg` breakpoint; false where matchMedia is missing
const COMPACT_QUERY = '(max-width: 63.999rem)';

const subscribeToCompact = (onChange: () => void) => {
  const query = window.matchMedia?.(COMPACT_QUERY);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
};
const getCompact = () => window.matchMedia?.(COMPACT_QUERY).matches ?? false;
const getServerCompact = () => false;

export const WorkspacePanels = ({
  controls,
  code,
  stats,
  history,
  run,
  children,
}: WorkspacePanelsProps) => {
  const [activeTab, setActiveTab] = useState<MobileTabId>('controls');
  const panels = { code, stats, history };
  const isCompact = useSyncExternalStore(
    subscribeToCompact,
    getCompact,
    getServerCompact,
  );
  // On small screens the controls are below the visualization, so the bar is
  // needed on every tab. Large screens hide it with CSS.
  const showRunBar =
    run?.active === true && (isCompact || activeTab !== 'controls');

  /** Set when the run bar disappears while one of its buttons has focus. */
  const focusLostRef = useRef(false);
  // The ref cleanup runs before the bar leaves the page
  const trackBar = useCallback((bar: HTMLDivElement | null) => {
    if (!bar) return;
    return () => {
      if (bar.contains(document.activeElement)) focusLostRef.current = true;
    };
  }, []);

  useLayoutEffect(() => {
    if (!focusLostRef.current) return;
    focusLostRef.current = false;
    const start =
      activeTab === 'controls' &&
      document
        .getElementById(getMobilePanelId('controls'))
        ?.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)');
    (start || document.getElementById(getMobileTabId(activeTab)))?.focus();
  }, [showRunBar, activeTab]);

  return (
    <div
      className={`flex-1 flex flex-col lg:block overflow-y-auto lg:overflow-visible ${showRunBar ? 'pb-20 lg:pb-0' : ''}`}
    >
      <MobileTabs activeTab={activeTab} onChange={setActiveTab} />
      {/* Stays mounted: always shown on large screens and keeps its state */}
      <div
        {...panelProps('controls')}
        className={`p-4 lg:p-0 ${activeTab === 'controls' ? '' : 'hidden lg:block'}`}
      >
        {controls}
      </div>
      {activeTab !== 'controls' && (
        <div {...panelProps(activeTab)} className="p-4 lg:hidden">
          {panels[activeTab]}
        </div>
      )}
      <div className="order-first lg:order-none p-4 lg:p-6">{children}</div>
      {showRunBar && (
        <div
          ref={trackBar}
          className="fixed inset-x-0 bottom-0 z-30 flex gap-2 p-3 bg-surface-900 border-t border-surface-800 lg:hidden"
        >
          {run.canStep && (
            <>
              <button
                type="button"
                onClick={run.onStepBack}
                className={STEP_BUTTON}
                aria-label="Previous step"
              >
                <SkipBack size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={run.onStepForward}
                className={STEP_BUTTON}
                aria-label="Next step"
              >
                <SkipForward size={16} aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            data-run-pause
            onClick={run.onTogglePause}
            disabled={!run.canPause}
            className={`${RUN_BUTTON} ${run.isPaused ? 'bg-amber-500 text-surface-950' : 'bg-surface-700 text-surface-200'}`}
          >
            {run.isPaused ? (
              <Play size={16} aria-hidden="true" />
            ) : (
              <Pause size={16} aria-hidden="true" />
            )}
            {run.isPaused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            data-run-stop
            onClick={run.onStop}
            className={`${RUN_BUTTON} bg-error-500 text-surface-950`}
          >
            <Square size={16} aria-hidden="true" />
            Stop
          </button>
        </div>
      )}
    </div>
  );
};
