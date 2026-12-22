'use client';

import type { KeyboardEvent } from 'react';
import { Activity, BarChart2, Code, Zap } from 'lucide-react';

export type MobileTabId = 'controls' | 'code' | 'stats' | 'history';

const TABS = [
  { id: 'controls', icon: Zap, label: 'Controls' },
  { id: 'code', icon: Code, label: 'Code' },
  { id: 'stats', icon: Activity, label: 'Stats' },
  { id: 'history', icon: BarChart2, label: 'History' },
] as const;

export const getMobileTabId = (tab: MobileTabId, idPrefix = 'mobile') =>
  `${idPrefix}-tab-${tab}`;

export const getMobilePanelId = (tab: MobileTabId, idPrefix = 'mobile') =>
  `${idPrefix}-panel-${tab}`;

interface MobileTabsProps {
  activeTab: MobileTabId;
  onChange: (tab: MobileTabId) => void;
  idPrefix?: string;
  className?: string;
}

export const MobileTabs = ({
  activeTab,
  onChange,
  idPrefix = 'mobile',
  className = '',
}: MobileTabsProps) => {
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const current = TABS.findIndex((tab) => tab.id === activeTab);
    const targets: Record<string, number> = {
      ArrowLeft: (current - 1 + TABS.length) % TABS.length,
      ArrowRight: (current + 1) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    };
    const next = targets[e.key];
    if (next === undefined) return;

    e.preventDefault();
    onChange(TABS[next].id);
    e.currentTarget
      .querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Panels"
      onKeyDown={handleKeyDown}
      className={`lg:hidden flex items-center gap-1 p-2 bg-surface-900 border-b border-surface-800 ${className}`}
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={getMobileTabId(tab.id, idPrefix)}
            aria-selected={isActive}
            aria-controls={
              isActive ? getMobilePanelId(tab.id, idPrefix) : undefined
            }
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={`flex flex-1 min-w-0 flex-col xs:flex-row items-center justify-center gap-1 xs:gap-2 min-h-11 px-1 xs:px-3 py-2 rounded-lg text-xs xs:text-sm font-medium whitespace-nowrap transition-colors ${
              isActive
                ? 'bg-primary-500/20 text-primary-400'
                : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800'
            }`}
          >
            <tab.icon size={14} aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};
