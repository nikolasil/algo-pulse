'use client';

import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, Menu, X } from 'lucide-react';

interface LayoutWrapperProps {
  title: string;
  subtitle: string;
  sidebar: ReactNode;
  main: ReactNode;
  children?: ReactNode;
}

export function LayoutWrapper({ title, subtitle, sidebar, main, children }: LayoutWrapperProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerId = useId();

  useEffect(() => {
    if (!isMobileSheetOpen) return;

    const menuButton = menuButtonRef.current;
    closeButtonRef.current?.focus();

    const close = () => setIsMobileSheetOpen(false);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    // The drawer is hidden on large screens, so it must not stay open there.
    const desktop = window.matchMedia?.('(min-width: 64rem)');
    const handleBreakpoint = () => {
      if (desktop?.matches) close();
    };

    window.addEventListener('keydown', handleKeyDown);
    desktop?.addEventListener('change', handleBreakpoint);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      desktop?.removeEventListener('change', handleBreakpoint);
      menuButton?.focus();
    };
  }, [isMobileSheetOpen]);

  return (
    <div className="flex min-h-screen lg:h-dvh lg:min-h-0 lg:overflow-hidden bg-surface-950 text-surface-100">
      <AnimatePresence>
        {isMobileSheetOpen && (
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-surface-950/80 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setIsMobileSheetOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isMobileSheetOpen && (
          <motion.div
            key="drawer"
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label={`${title} menu`}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 left-0 w-[85vw] max-w-sm bg-surface-900 border-r border-surface-800 z-50 lg:hidden"
          >
            <div className="flex flex-col h-full p-4">
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setIsMobileSheetOpen(false)}
                aria-label="Close menu"
                className="self-end flex items-center justify-center p-2 text-surface-400 hover:text-surface-100 touch-target"
              >
                <X size={20} aria-hidden="true" />
              </button>
              <div className="flex-1 overflow-y-auto">
                {sidebar}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <aside
        inert={!isSidebarOpen || isMobileSheetOpen}
        className={`
          hidden lg:flex flex-col min-h-0 bg-surface-900/50 border-r border-surface-800 transition-all duration-300 ease-in-out
          ${isSidebarOpen ? 'w-80' : 'w-0 overflow-hidden'}
        `}
      >
        <div className={`w-80 flex flex-col h-full overflow-y-auto p-4 custom-scrollbar ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>
          {sidebar}
        </div>
      </aside>

      <main inert={isMobileSheetOpen} className="relative flex-1 flex flex-col min-w-0 lg:min-h-0 lg:pl-8">
        <header className="lg:hidden flex items-center gap-3 p-4 border-b border-surface-800 bg-surface-950/80 backdrop-blur">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setIsMobileSheetOpen(true)}
            aria-label="Open menu"
            aria-expanded={isMobileSheetOpen}
            aria-controls={isMobileSheetOpen ? drawerId : undefined}
            className="flex items-center justify-center p-2 text-surface-400 hover:text-surface-100 touch-target rounded-lg hover:bg-surface-800 transition-colors"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-surface-100">{title}</h1>
            <p className="text-xs text-surface-400 uppercase tracking-wider">{subtitle}</p>
          </div>
        </header>

        <button
          type="button"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className={`
            hidden lg:flex absolute top-4 left-0 z-10 items-center justify-center w-8 h-12
            bg-surface-800 border-y border-r border-surface-700 rounded-r-xl
            text-surface-400 hover:text-surface-100 hover:bg-surface-700
            transition-colors
          `}
          aria-label={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          aria-expanded={isSidebarOpen}
        >
          <ChevronLeft size={16} className={`transition-transform ${isSidebarOpen ? '' : 'rotate-180'}`} />
        </button>

        <div className="flex-1 flex flex-col min-h-0 overflow-hidden lg:overflow-y-auto lg:[&>*]:h-auto lg:[&>*]:min-h-full lg:[&>*]:shrink-0">
          {main}
        </div>
      </main>

      {children}
    </div>
  );
}
