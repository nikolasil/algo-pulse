'use client';
import { useState, useRef, useEffect, useCallback } from 'react';

const MIN_TONE_GAP_MS = 30;
const TONE_SECONDS = 0.05;

interface AudioWindow {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

export const useAudio = () => {
  const audioCtx = useRef<AudioContext | null>(null);
  const mountedRef = useRef(true);
  const mutedRef = useRef(false);
  const lastToneRef = useRef(-Infinity);
  const [muted, setMuted] = useState(false);

  const getContext = useCallback(() => {
    if (!mountedRef.current) return null;
    if (!audioCtx.current) {
      const { AudioContext: Ctor, webkitAudioContext } =
        window as unknown as AudioWindow;
      const Context = Ctor ?? webkitAudioContext;
      if (!Context) return null;
      audioCtx.current = new Context();
    }
    return audioCtx.current;
  }, []);

  const resume = useCallback((ctx: AudioContext) => {
    // iOS also reports a non-standard 'interrupted' state.
    if (ctx.state !== 'running' && ctx.state !== 'closed') {
      ctx.resume().catch((error: unknown) => {
        console.error('Audio resume failed:', error);
      });
    }
  }, []);

  /**
   * Call synchronously from a click/tap handler: iOS only starts audio from
   * inside a user gesture.
   */
  const unlock = useCallback(() => {
    try {
      const ctx = getContext();
      if (!ctx) return;
      resume(ctx);

      // Playing an empty buffer inside the gesture unlocks older iOS.
      const source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      source.connect(ctx.destination);
      source.start();
    } catch (error) {
      console.error('Audio unlock failed:', error);
    }
  }, [getContext, resume]);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (!mutedRef.current) unlock();
  }, [unlock]);

  const playTone = useCallback(
    (value: number) => {
      if (mutedRef.current) return;
      const now = performance.now();
      if (now - lastToneRef.current < MIN_TONE_GAP_MS) return;

      try {
        const ctx = getContext();
        if (!ctx) return;
        // Tones scheduled on a stopped clock would all fire at once later.
        if (ctx.state !== 'running') {
          resume(ctx);
          return;
        }
        lastToneRef.current = now;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        // Ensure value is finite to avoid NaN frequencies
        const safeValue = Number.isFinite(value) ? value : 0;
        const freq = 200 + safeValue * 6;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        // Smooth volume envelope to prevent clicking sounds
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + TONE_SECONDS);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + TONE_SECONDS);
      } catch (error) {
        console.error('Audio playback failed:', error);
      }
    },
    [getContext, resume],
  );

  // Cleanup context on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (audioCtx.current && audioCtx.current.state !== 'closed') {
        audioCtx.current.close();
      }
      audioCtx.current = null;
    };
  }, []);

  return { playTone, unlock, muted, toggleMute };
};
