'use client';

import { Volume2, VolumeX } from 'lucide-react';

interface MuteButtonProps {
  muted: boolean;
  onToggle: () => void;
}

export const MuteButton = ({ muted, onToggle }: MuteButtonProps) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={muted}
    aria-label="Mute sound"
    className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-surface-400 hover:text-surface-100 hover:bg-surface-800 transition-colors touch-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
  >
    {muted ? (
      <VolumeX size={14} aria-hidden="true" />
    ) : (
      <Volume2 size={14} aria-hidden="true" />
    )}
    {muted ? 'Sound off' : 'Sound on'}
  </button>
);
