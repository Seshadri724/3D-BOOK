import { describe, expect, it } from 'vitest';
import { mulberry32, PAPER_PRNG_SEED } from '../../src/three/PageSlab';

describe('mulberry32 deterministic PRNG', () => {
  it('produces identical sequences for the same seed', () => {
    const a = mulberry32(PAPER_PRNG_SEED);
    const b = mulberry32(PAPER_PRNG_SEED);

    const seqA = Array.from({ length: 100 }, () => a());
    const seqB = Array.from({ length: 100 }, () => b());

    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('produces distinct sequences for different seeds', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    expect(a()).not.toBe(b());
  });
});
