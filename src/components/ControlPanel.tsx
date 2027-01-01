'use client';

import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  useId,
} from 'react';
import { flushSync } from 'react-dom';
import type {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Settings,
  BarChart3,
  Zap,
  Eye,
  RefreshCw,
  Shuffle,
  Grid3X3,
  Wand2,
  Eraser,
} from 'lucide-react';

interface ControlPanelProps {
  size: number;
  minSize?: number;
  maxSize?: number;
  sizeShower: boolean;
  /** What the size counts, shown next to the section title. */
  itemUnit?: string;
  sizeLabel?: string;
  speed: number;
  isPaused: boolean;
  isBenchmarking: boolean;
  hasGenerator: boolean;
  currentArray?: number[];
  isSearch?: boolean;
  targetValue?: number;
  viewMode?: 'Grid' | 'Tree';
  brush?: 'Wall' | 'Mud';
  onBrushChange?: (brush: 'Wall' | 'Mud') => void;
  onGenerateMaze?: () => void;
  onTargetChange?: (val: number) => void;
  onSpeedChange: (speed: number) => void;
  onSizeChange: (size: number) => void;
  onStepBack: () => void;
  onStepForward: () => void;
  /** Label of the `onGenerate` button. */
  randomLabel?: string;
  /** The Shuffle button is hidden without it. */
  onShuffle?: () => void;
  onGenerate: () => void;
  onGeneratePattern: (
    pattern: 'nearly' | 'reversed' | 'sorted' | 'few-unique',
  ) => void;
  onManualUpdate: (input: string) => void;
  onQuickBenchmark?: () => void;
  onVisualRun?: () => void;
  /** Hides the "Compare Algorithms" menu. */
  hideBenchmark?: boolean;
  /** Hides the "Few Unique" pattern. */
  hideFewUnique?: boolean;
  /** Hides all of "Generate Pattern". */
  hidePatterns?: boolean;
  hideManualInput?: boolean;
  /** Defaults to true whenever there is a run to pause. */
  canPause?: boolean;
  onExecute: () => void;
  onStop: () => void;
  onTogglePause: () => void;
  onStartStepByStep: () => void;
}

type SectionKey = 'playback' | 'data' | 'advanced';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400';

const MAX_MANUAL_ITEMS = 200;
const MAX_MANUAL_VALUE = 999;

// Elements that use keys themselves, so shortcuts leave them alone
const KEY_OWNERS =
  'input, select, textarea, a, [contenteditable="true"], [role="grid"], [role="tab"], [role="dialog"], dialog, [role="menu"], [tabindex]:not([tabindex="-1"])';
const OVERLAYS = 'dialog[open], [role="dialog"], [role="menu"]';

const validateManualInput = (input: string): string | null => {
  const message = `Enter 1-${MAX_MANUAL_ITEMS} whole numbers from 0 to ${MAX_MANUAL_VALUE}, e.g. [5, 3, 8]`;
  try {
    const parsed: unknown = JSON.parse(input);
    const isValid =
      Array.isArray(parsed) &&
      parsed.length >= 1 &&
      parsed.length <= MAX_MANUAL_ITEMS &&
      parsed.every(
        (n) =>
          typeof n === 'number' &&
          Number.isInteger(n) &&
          n >= 0 &&
          n <= MAX_MANUAL_VALUE,
      );
    return isValid ? null : message;
  } catch {
    return message;
  }
};

interface SectionHeaderProps {
  id: SectionKey;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  badge?: string;
  isExpanded: boolean;
  onToggle: (id: SectionKey) => void;
}

function SectionHeader({
  id,
  icon: Icon,
  title,
  badge,
  isExpanded,
  onToggle,
}: SectionHeaderProps) {
  return (
    <button
      type="button"
      onClick={() => onToggle(id)}
      aria-expanded={isExpanded}
      className="flex items-center gap-2 w-full p-2 hover:bg-surface-800 transition-colors touch-target first:rounded-t-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-400"
    >
      <Icon size={16} className="text-primary-400" />
      <span className="flex-1 text-left text-sm font-medium text-surface-200">
        {title}
      </span>
      {badge && (
        <span className="text-xs px-2 py-0.5 bg-primary-500/20 text-primary-400 rounded-full">
          {badge}
        </span>
      )}
      {isExpanded ? (
        <ChevronUp size={16} className="text-surface-400" />
      ) : (
        <ChevronDown size={16} className="text-surface-400" />
      )}
    </button>
  );
}

export const ControlPanel = ({
  size,
  minSize = 5,
  maxSize = 100,
  speed,
  isPaused,
  isBenchmarking,
  hasGenerator,
  currentArray = [],
  isSearch = false,
  targetValue,
  viewMode,
  brush,
  onBrushChange,
  onGenerateMaze,
  onTargetChange,
  onSpeedChange,
  onSizeChange,
  sizeShower,
  itemUnit = 'items',
  sizeLabel = 'Data Size',
  onStepBack,
  onStepForward,
  onShuffle,
  randomLabel = 'Random',
  onGenerate,
  onGeneratePattern,
  onManualUpdate,
  onQuickBenchmark,
  onVisualRun,
  onExecute,
  onStop,
  onTogglePause,
  onStartStepByStep,
  hideBenchmark = false,
  hideFewUnique = false,
  hidePatterns = false,
  hideManualInput = false,
  canPause: canPauseProp,
}: ControlPanelProps) => {
  const [expandedSections, setExpandedSections] = useState<Set<SectionKey>>(
    new Set(['playback']),
  );
  const [showBenchmarkMenu, setShowBenchmarkMenu] = useState(false);
  // A draft is shown only while the field has focus or the data is unchanged
  const [manualDraft, setManualDraft] = useState<{
    text: string;
    base: string;
  } | null>(null);
  const [isManualFocused, setIsManualFocused] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [targetDraft, setTargetDraft] = useState<string | null>(null);

  const serializedArray = `[${currentArray.join(',')}]`;
  const isDraftLive =
    manualDraft !== null &&
    (isManualFocused || manualDraft.base === serializedArray);
  const manualInput = isDraftLive ? manualDraft.text : serializedArray;
  const visibleError = isDraftLive ? manualError : null;

  const showManualInput = viewMode !== 'Grid' && !hideManualInput;
  const showPatterns = viewMode !== 'Grid' && !hidePatterns;
  const hasAdvanced = !hideBenchmark || showManualInput || showPatterns;

  const id = useId();
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isLocked = hasGenerator || isBenchmarking;
  // Between the runs of a comparison there is nothing to pause by default
  const canPause = canPauseProp ?? !(isBenchmarking && !hasGenerator);
  const actionsRef = useRef<HTMLDivElement>(null);
  /** Set when the focused control is about to disappear. */
  const focusLostRef = useRef(false);

  // The ref cleanup runs before the button leaves the page
  const trackFocus = useCallback((node: HTMLButtonElement | null) => {
    if (!node) return;
    return () => {
      if (document.activeElement === node) focusLostRef.current = true;
    };
  }, []);

  // Start and Pause/Stop replace each other, so focus is moved by hand
  useLayoutEffect(() => {
    if (!focusLostRef.current) return;
    focusLostRef.current = false;
    const actions = actionsRef.current;
    if (!actions) return;
    // Small screens hide Pause and Stop here; the run bar has its own
    const hidden = getComputedStyle(actions).display === 'none';
    const next = hidden
      ? document.querySelector<HTMLButtonElement>(
          // The first in the page: Pause, unless there is nothing to pause
          '[data-run-pause]:not(:disabled), [data-run-stop]',
        )
      : actions.querySelector<HTMLButtonElement>(
          '[data-autofocus]:not(:disabled)',
        );
    next?.focus();
  }, [isLocked]);

  // The run started from the Target field must see the value just committed
  const executeRef = useRef(onExecute);
  useLayoutEffect(() => {
    executeRef.current = onExecute;
  });

  const handleTargetKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key !== 'Enter' || event.repeat || isLocked) return;
    event.preventDefault();
    const text = targetDraft ?? '';
    // Renders before returning, so executeRef holds a handler with the value
    flushSync(() => {
      if (text !== '' && Number.isFinite(Number(text)))
        onTargetChange?.(Number(text));
      setTargetDraft(null);
    });
    focusLostRef.current = true;
    executeRef.current();
  };

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const { key, target } = event;
      if (event.defaultPrevented || event.repeat) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      if (target instanceof Element && target.closest(KEY_OWNERS)) {
        // A slider only needs the arrows, and a locked grid cannot be painted
        const passesThrough =
          (key === ' ' || key === 'Escape') &&
          (target.matches('input[type="range"]') ||
            (isLocked && target.closest('[role="grid"]') !== null));
        if (!passesThrough) return;
      }
      if (showBenchmarkMenu || document.querySelector(OVERLAYS)) return;

      let action: (() => void) | undefined;
      if (key === ' ') {
        // A focused button already reacts to Space
        if (target instanceof Element && target.closest('button')) return;
        if (!isLocked) action = onExecute;
        else if (canPause) action = onTogglePause;
      } else if (key === 'Escape') {
        if (isLocked) action = onStop;
      } else if (hasGenerator && isPaused && !isBenchmarking) {
        if (key === 'ArrowLeft') action = onStepBack;
        if (key === 'ArrowRight') action = onStepForward;
      }
      if (!action) return;
      event.preventDefault();
      action();
    };

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node))
        setShowBenchmarkMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!showBenchmarkMenu) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setShowBenchmarkMenu(false);
      menuTriggerRef.current?.focus();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [showBenchmarkMenu]);

  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLocked) return;
    const error = validateManualInput(manualInput);
    setManualError(error);
    if (error) {
      setManualDraft({ text: manualInput, base: serializedArray });
      return;
    }
    onManualUpdate(manualInput);
    setManualDraft(null);
  };

  const toggleSection = (section: SectionKey) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  const closeAll = () => {
    setShowBenchmarkMenu(false);
  };

  return (
    // REMOVED overflow-hidden from main container
    <div className="bg-surface-900/50 border border-surface-800 rounded-xl relative">
      {/* Playback Controls Section */}
      <div className="border-b border-surface-800">
        <SectionHeader
          id="playback"
          icon={Play}
          title="Playback"
          badge={hasGenerator ? (isPaused ? 'Paused' : 'Running') : undefined}
          isExpanded={expandedSections.has('playback')}
          onToggle={toggleSection}
        />
        <AnimatePresence initial={false}>
          {expandedSections.has('playback') && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="p-4 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-4">
                {/* Step Controls */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onStepBack}
                    disabled={!hasGenerator || !isPaused || isBenchmarking}
                    className="p-2 rounded-lg border border-surface-700 hover:bg-surface-800 disabled:opacity-30 disabled:cursor-not-allowed touch-target transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                    title="Previous Step"
                    aria-label="Previous step"
                  >
                    <SkipBack size={18} className="text-surface-300" />
                  </button>
                  <button
                    type="button"
                    onClick={onStepForward}
                    disabled={!hasGenerator || !isPaused || isBenchmarking}
                    className="p-2 rounded-lg border border-surface-700 hover:bg-surface-800 disabled:opacity-30 disabled:cursor-not-allowed touch-target transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                    title="Next Step"
                    aria-label="Next step"
                  >
                    <SkipForward size={18} className="text-surface-300" />
                  </button>
                </div>

                {/* Target Input */}
                {(isSearch || viewMode === 'Tree') && (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-800 rounded-lg border border-surface-700">
                    <label
                      htmlFor={`${id}-target`}
                      className="text-xs text-surface-400"
                    >
                      Target:
                    </label>
                    <input
                      id={`${id}-target`}
                      type="number"
                      value={targetDraft ?? targetValue ?? ''}
                      disabled={isLocked}
                      onChange={(e) => {
                        const text = e.target.value;
                        setTargetDraft(text);
                        if (text !== '' && Number.isFinite(Number(text)))
                          onTargetChange?.(Number(text));
                      }}
                      onKeyDown={handleTargetKeyDown}
                      onBlur={() => setTargetDraft(null)}
                      className={`w-16 bg-transparent text-sm font-bold text-primary-400 rounded disabled:opacity-30 ${FOCUS_RING}`}
                    />
                  </div>
                )}

                {/* Speed Control */}
                <div className="flex-1 sm:min-w-56 flex items-center gap-3 px-4 py-2 bg-surface-800/50 rounded-lg border border-surface-700/50">
                  <span className="text-xs text-surface-400 uppercase tracking-wide">
                    Delay
                  </span>
                  <input
                    type="range"
                    min="1"
                    max="1000"
                    step="1"
                    aria-label="Delay per step"
                    aria-valuetext={`${speed} milliseconds`}
                    value={speed}
                    disabled={isBenchmarking}
                    onChange={(e) => onSpeedChange(Number(e.target.value))}
                    className="flex-1 min-w-0 accent-primary-500 h-1.5 cursor-pointer disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                  />
                  <span className="text-xs font-mono text-amber-400 w-12 text-right">
                    {speed}ms
                  </span>
                </div>

                {/* Main Action Buttons */}
                <div
                  ref={actionsRef}
                  // The run bar replaces Pause and Stop on small screens
                  className={`order-first sm:order-none sm:ml-auto items-center gap-2 ${isLocked ? 'hidden lg:flex' : 'flex'}`}
                >
                  {!hasGenerator && !isBenchmarking ? (
                    <>
                      <button
                        key="step"
                        ref={trackFocus}
                        type="button"
                        onClick={onStartStepByStep}
                        className="px-4 py-2 rounded-lg border border-emerald-700 text-emerald-400 hover:bg-emerald-900/20 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                      >
                        <span className="text-xs font-bold uppercase">
                          Step
                        </span>
                      </button>
                      <button
                        key="start"
                        ref={trackFocus}
                        data-autofocus
                        type="button"
                        onClick={onExecute}
                        className="flex items-center gap-2 px-6 py-2 rounded-lg bg-primary-500 hover:bg-primary-400 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                      >
                        <Play size={16} className="text-surface-950" />
                        <span className="text-sm font-bold text-surface-950 uppercase">
                          Start
                        </span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        key="pause"
                        ref={trackFocus}
                        data-autofocus
                        type="button"
                        onClick={onTogglePause}
                        disabled={!canPause}
                        className={`disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 flex items-center gap-2 px-4 py-2 rounded-lg font-bold uppercase text-sm transition-all touch-target ${
                          isPaused
                            ? 'bg-amber-500 text-surface-950'
                            : 'bg-surface-700 text-surface-200'
                        }`}
                      >
                        {isPaused ? (
                          <>
                            <Play size={16} />
                            Resume
                          </>
                        ) : (
                          <>
                            <Pause size={16} />
                            Pause
                          </>
                        )}
                      </button>
                      <button
                        key="stop"
                        ref={trackFocus}
                        data-autofocus
                        type="button"
                        onClick={onStop}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-error-500 hover:bg-error-400 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                      >
                        <Square size={16} className="text-surface-950" />
                        <span className="text-sm font-bold text-surface-950 uppercase">
                          Stop
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="hidden lg:block px-4 pb-3 -mt-2 text-[10px] text-surface-400">
                Space: start or pause · ← →: step when paused · Esc: stop
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Data Controls Section */}
      <div className="border-b border-surface-800 last:border-b-0">
        <SectionHeader
          id="data"
          icon={Grid3X3}
          title="Data"
          badge={sizeShower ? `${size} ${itemUnit}` : undefined}
          isExpanded={expandedSections.has('data')}
          onToggle={toggleSection}
        />
        <AnimatePresence initial={false}>
          {expandedSections.has('data') && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="p-4 space-y-4">
                {/* Size Slider */}
                {sizeShower && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`${id}-size`}
                        className="text-xs font-medium text-surface-400 uppercase tracking-wide"
                      >
                        {sizeLabel}
                      </label>
                      <span className="text-sm font-mono text-primary-400">
                        {size}
                      </span>
                    </div>
                    <input
                      id={`${id}-size`}
                      type="range"
                      min={minSize}
                      max={maxSize}
                      value={size}
                      step={1}
                      disabled={isLocked}
                      onChange={(e) => onSizeChange(Number(e.target.value))}
                      className={`w-full accent-primary-500 h-11 lg:h-2 cursor-pointer disabled:opacity-30 ${FOCUS_RING}`}
                    />
                  </div>
                )}

                {/* Brush Selection for Grid */}
                {viewMode === 'Grid' && (
                  <div
                    role="group"
                    aria-labelledby={`${id}-brush`}
                    className="space-y-2"
                  >
                    <span
                      id={`${id}-brush`}
                      className="block text-xs font-medium text-surface-400 uppercase tracking-wide"
                    >
                      Brush Type
                    </span>
                    <div className="flex gap-2">
                      <button
                    type="button"
                        onClick={() => onBrushChange?.('Wall')}
                        aria-pressed={brush === 'Wall'}
                        className={`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors ${
                          brush === 'Wall'
                            ? 'bg-surface-700 text-surface-100'
                            : 'bg-surface-800 text-surface-400 hover:bg-surface-700'
                        }`}
                      >
                        <div className="w-3 h-3 bg-surface-500 rounded-sm" />
                        Wall
                      </button>
                      <button
                    type="button"
                        onClick={() => onBrushChange?.('Mud')}
                        aria-pressed={brush === 'Mud'}
                        className={`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors ${
                          brush === 'Mud'
                            ? 'bg-amber-700/50 text-amber-300'
                            : 'bg-surface-800 text-surface-400 hover:bg-surface-700'
                        }`}
                      >
                        <div className="w-3 h-3 bg-amber-700 rounded-sm" />
                        Mud
                      </button>
                    </div>
                  </div>
                )}

                {/* Data Generation Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {onShuffle && (
                    <button
                      type="button"
                      onClick={onShuffle}
                      disabled={isLocked}
                      className="flex items-center justify-center gap-2 py-2 rounded-lg bg-surface-800 hover:bg-surface-700 disabled:opacity-30 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                    >
                      <Shuffle size={14} className="text-primary-400" />
                      <span className="text-xs font-medium">Shuffle</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onGenerate}
                    disabled={isLocked}
                    className="flex items-center justify-center gap-2 py-2 rounded-lg bg-surface-800 hover:bg-surface-700 disabled:opacity-30 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                  >
                    {randomLabel === 'Random' ? (
                      <RefreshCw size={14} className="text-primary-400" />
                    ) : (
                      <Eraser size={14} className="text-primary-400" />
                    )}
                    <span className="text-xs font-medium">{randomLabel}</span>
                  </button>
                  {viewMode === 'Grid' && (
                    <button
                    type="button"
                      onClick={() => {
                        onGenerateMaze?.();
                        closeAll();
                      }}
                      disabled={isLocked}
                      className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                    >
                      <Wand2 size={14} className="text-white" />
                      <span className="text-xs font-medium text-white">
                        Maze
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Advanced Section */}
      {hasAdvanced && (
        <div className="relative">
          <SectionHeader
            id="advanced"
            icon={Settings}
            title="Advanced"
            isExpanded={expandedSections.has('advanced')}
            onToggle={toggleSection}
          />
          <AnimatePresence initial={false}>
            {expandedSections.has('advanced') && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                // REMOVED overflow-hidden from this specific motion div to allow the absolute menu to escape
                className="z-10"
              >
                <div className="p-4 space-y-4">
                  {/* Benchmark Menu */}
                  {!hideBenchmark && (
                    <div className="relative" ref={menuRef}>
                      <button
                        type="button"
                        ref={menuTriggerRef}
                        aria-expanded={showBenchmarkMenu}
                        onClick={() => {
                          closeAll();
                          setShowBenchmarkMenu(!showBenchmarkMenu);
                        }}
                        disabled={isLocked}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-lg border border-indigo-500/50 text-indigo-400 hover:bg-indigo-900/20 disabled:opacity-30 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                      >
                        <BarChart3 size={16} />
                        <span className="text-sm font-bold uppercase">
                          Compare Algorithms
                        </span>
                      </button>
                      <AnimatePresence>
                        {showBenchmarkMenu && (
                          <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            // Added z-[110] and shifted it upwards/sideways if needed
                            className="absolute bottom-full left-0 right-0 mb-2 bg-surface-800 border border-surface-700 rounded-xl shadow-2xl overflow-hidden z-[110] min-w-[240px]"
                          >
                            <button
                        type="button"
                              onClick={() => {
                                focusLostRef.current = true;
                                onQuickBenchmark?.();
                                setShowBenchmarkMenu(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                            >
                              <Zap size={16} className="text-amber-400" />
                              <div className="text-left">
                                <span className="text-sm font-bold text-surface-200 block">
                                  Quick Comparison
                                </span>
                                <span className="text-xs text-surface-400">
                                  Run without visualization
                                </span>
                              </div>
                            </button>
                            <button
                        type="button"
                              onClick={() => {
                                focusLostRef.current = true;
                                onVisualRun?.();
                                setShowBenchmarkMenu(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                            >
                              <Eye size={16} className="text-primary-400" />
                              <div className="text-left">
                                <span className="text-sm font-bold text-surface-200 block">
                                  Visual Comparison
                                </span>
                                <span className="text-xs text-surface-400">
                                  Watch algorithms compete
                                </span>
                              </div>
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}

                  {/* Manual Input for Arrays */}
                  {showManualInput && (
                    <form
                      onSubmit={handleManualSubmit}
                      noValidate
                      className="space-y-2"
                    >
                      <label
                        htmlFor={`${id}-manual`}
                        className="text-xs font-medium text-surface-400 uppercase tracking-wide"
                      >
                        Manual Input
                      </label>
                      <div className="flex gap-2">
                        <input
                          id={`${id}-manual`}
                          value={manualInput}
                          onChange={(e) => {
                            setManualDraft({
                              text: e.target.value,
                              base: serializedArray,
                            });
                            setManualError(null);
                          }}
                          onFocus={() => setIsManualFocused(true)}
                          onBlur={() => setIsManualFocused(false)}
                          aria-invalid={visibleError !== null}
                          aria-describedby={
                            visibleError ? `${id}-manual-error` : undefined
                          }
                          className={`flex-1 min-w-0 bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm font-mono text-primary-400 focus:border-primary-500 ${FOCUS_RING}`}
                          placeholder="[1, 2, 3, ...]"
                        />
                        <button
                          type="submit"
                          disabled={isLocked}
                          className="px-4 py-2 rounded-lg bg-primary-700 hover:bg-primary-800 disabled:opacity-30 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                        >
                          <span className="text-sm font-bold text-white uppercase">
                            Set
                          </span>
                        </button>
                      </div>
                      {visibleError && (
                        <p
                          id={`${id}-manual-error`}
                          role="alert"
                          className="text-xs text-error-400"
                        >
                          {visibleError}
                        </p>
                      )}
                    </form>
                  )}

                  {/* Pattern Generation */}
                  {showPatterns && (
                    <div
                      role="group"
                      aria-labelledby={`${id}-pattern`}
                      className="space-y-2"
                    >
                      <span
                        id={`${id}-pattern`}
                        className="block text-xs font-medium text-surface-400 uppercase tracking-wide"
                      >
                        Generate Pattern
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { key: 'sorted', label: 'Sorted' },
                          { key: 'reversed', label: 'Reversed' },
                          { key: 'nearly', label: 'Nearly Sorted' },
                          { key: 'few-unique', label: 'Few Unique' },
                        ]
                          .filter(
                            (p) => !hideFewUnique || p.key !== 'few-unique',
                          )
                          .map((pattern) => (
                          <button
                      type="button"
                            key={pattern.key}
                            onClick={() =>
                              onGeneratePattern(
                                pattern.key as
                                  | 'nearly'
                                  | 'reversed'
                                  | 'sorted'
                                  | 'few-unique',
                              )
                            }
                            disabled={isLocked}
                            className="py-2 rounded-lg bg-surface-800 hover:bg-surface-700 disabled:opacity-30 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                          >
                            <span className="text-xs font-medium text-surface-300">
                              {pattern.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
