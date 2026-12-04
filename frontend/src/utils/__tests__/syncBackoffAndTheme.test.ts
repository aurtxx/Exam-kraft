import { describe, it, expect } from 'vitest';
import { computeJitteredBackoffMs } from '../../hooks/useExamSyncManager';
import { MATERIAL_THEMES } from '../../context/ThemeContext';

describe('computeJitteredBackoffMs', () => {
  it('computes deterministic exponential backoff with injected rng', () => {
    expect(computeJitteredBackoffMs(0, () => 0)).toBe(1000);
    expect(computeJitteredBackoffMs(0, () => 0.999)).toBe(1999);
    expect(computeJitteredBackoffMs(1, () => 0.5)).toBe(2500);
    expect(computeJitteredBackoffMs(2, () => 0.25)).toBe(4250);
  });

  it('clamps negative attempts to 0 and caps base delay at 30000ms', () => {
    expect(computeJitteredBackoffMs(-3, () => 0)).toBe(1000);
    expect(computeJitteredBackoffMs(10, () => 0)).toBe(30000);
    expect(computeJitteredBackoffMs(10, () => 0.999)).toBe(30999);
  });

  it('adds randomized jitter in [0, 1000) when rng is omitted', () => {
    for (let i = 0; i < 20; i += 1) {
      const delay = computeJitteredBackoffMs(0);
      expect(delay).toBeGreaterThanOrEqual(1000);
      expect(delay).toBeLessThan(2000);
    }
  });
});

describe('MATERIAL_THEMES', () => {
  it('exposes cobalt, teal, and indigo Material theme modes', () => {
    expect(MATERIAL_THEMES).toEqual(['cobalt', 'teal', 'indigo']);
  });
});
