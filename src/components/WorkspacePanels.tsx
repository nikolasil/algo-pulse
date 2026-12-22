'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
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
  /** The visualization, shown under every tab. */
  children: ReactNode;
}

const panelProps = (tab: MobileTabId) => ({
  role: 'tabpanel',
  id: getMobilePanelId(tab),
  'aria-labelledby': getMobileTabId(tab),
});

export const WorkspacePanels = ({
  controls,
  code,
  stats,
  history,
  children,
}: WorkspacePanelsProps) => {
  const [activeTab, setActiveTab] = useState<MobileTabId>('controls');
  const panels = { code, stats, history };

  return (
    <>
      <MobileTabs activeTab={activeTab} onChange={setActiveTab} />
      <div className="flex-1 overflow-y-auto lg:overflow-visible">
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
        <div className="flex-1 p-4 lg:p-6 lg:mt-auto">{children}</div>
      </div>
    </>
  );
};
