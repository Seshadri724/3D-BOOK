import { describe, expect, it } from 'vitest';
import { ALPHABET } from '../../src/app/state';
import {
  computeLetterLayout,
  LAYOUT_MAX_X,
  LAYOUT_MIN_X,
  TOTAL_PILLARS,
} from '../../src/three/LetterField';

describe('LetterField 13×2×2 layout', () => {
  it('produces 52 unique deterministic positions with 2 instances per letter A–Z', () => {
    const runA = computeLetterLayout();
    const runB = computeLetterLayout();

    expect(runA).toHaveLength(TOTAL_PILLARS);
    expect(runA).toEqual(runB);

    const uniqueKeys = new Set(runA.map((p) => `${p.x.toFixed(4)}:${p.z.toFixed(4)}`));
    expect(uniqueKeys.size).toBe(TOTAL_PILLARS);

    const counts = new Map<string, number>();
    for (const p of runA) {
      counts.set(p.letter, (counts.get(p.letter) ?? 0) + 1);
      expect(p.x).toBeGreaterThanOrEqual(LAYOUT_MIN_X - 1e-6);
      expect(p.x).toBeLessThanOrEqual(LAYOUT_MAX_X + 1e-6);
      expect(Math.abs(p.rotationY)).toBeLessThanOrEqual(0.04 + 1e-6);
      expect(p.widthScale).toBeGreaterThanOrEqual(0.99 - 1e-6);
      expect(p.widthScale).toBeLessThanOrEqual(1.01 + 1e-6);
    }

    for (const letter of ALPHABET) {
      expect(counts.get(letter)).toBe(2);
    }
  });
});
