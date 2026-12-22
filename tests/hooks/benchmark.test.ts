import { afterEach, describe, expect, it, vi } from 'vitest';
import { countWork, timeRun } from '@/hooks/benchmark';
import type { StepAction } from '@/hooks/algorithms/general';

describe('timeRun', () => {
  afterEach(() => vi.restoreAllMocks());

  it('times batches, so passes shorter than the clock tick still measure', async () => {
    let now = 0;
    let passes = 0;
    // A 0.1 ms clock, and passes that take 0.001 ms
    vi.spyOn(performance, 'now').mockImplementation(
      () => Math.floor(now * 10) / 10,
    );
    const time = await timeRun(
      async function* () {
        passes++;
        now += 0.001;
        yield 1;
      },
      () => false,
    );

    expect(time).toBeCloseTo(0.001, 4);
    expect(passes).toBeGreaterThan(20_000);
  });

  it('inspects the steps and resolves null when cancelled', async () => {
    const seen: number[] = [];
    const create = async function* () {
      yield 7;
    };
    await expect(
      timeRun(
        create,
        () => true,
        (step) => seen.push(step),
      ),
    ).resolves.toBeNull();
    expect(seen).toEqual([7]);
  });
});

describe('countWork', () => {
  it('counts the steps that carry an action in one pass', async () => {
    let passes = 0;
    const create = async function* (): AsyncGenerator<{ action?: StepAction }> {
      passes++;
      yield { action: 'compare' };
      yield {};
      yield { action: 'move' };
      yield { action: 'read' };
    };
    await expect(countWork(create)).resolves.toBe(3);
    expect(passes).toBe(1);
  });
});
