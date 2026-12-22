import { renderHook, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useAudio } from '@/hooks/useAudio';

describe('useAudio', () => {
  const created = vi.fn();
  const oscillators = vi.fn();
  const param = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };

  class FakeContext {
    state = 'running';
    currentTime = 0;
    sampleRate = 44100;
    destination = {};
    constructor() {
      created();
    }
    resume = () => Promise.resolve();
    close = () => Promise.resolve();
    createGain = () => ({ gain: param, connect: vi.fn() });
    createBuffer = () => ({});
    createBufferSource = () => ({ connect: vi.fn(), start: vi.fn() });
    createOscillator = () => {
      oscillators();
      return { frequency: param, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('AudioContext', FakeContext);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rate limits tones and respects mute', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { result } = renderHook(() => useAudio());

    act(() => {
      result.current.playTone(10);
      result.current.playTone(20);
    });
    expect(oscillators).toHaveBeenCalledTimes(1);

    now.mockReturnValue(2000);
    act(() => result.current.toggleMute());
    act(() => result.current.playTone(10));
    expect(result.current.muted).toBe(true);
    expect(oscillators).toHaveBeenCalledTimes(1);
    now.mockRestore();
  });

  it('never creates a context after unmount', () => {
    const { result, unmount } = renderHook(() => useAudio());
    unmount();

    result.current.unlock();
    result.current.playTone(10);

    expect(created).not.toHaveBeenCalled();
  });
});
