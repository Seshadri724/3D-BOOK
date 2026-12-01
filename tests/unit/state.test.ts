import { describe, expect, it } from 'vitest';
import { createStateStore } from '../../src/app/state';

describe('App state store', () => {
  it('defaults autoRotate off when reducedMotion is true', () => {
    const store = createStateStore({ qualityTier: 'high', reducedMotion: true });
    expect(store.getState().autoRotate).toBe(false);
  });

  it('selects and clears a single pillar instance cleanly', () => {
    const store = createStateStore({ qualityTier: 'high', reducedMotion: false });
    store.selectPillar({ letter: 'A', instanceId: 0, x: -7.6, z: -4.05 });
    expect(store.getState().selected?.letter).toBe('A');
    expect(store.getState().selected?.instanceId).toBe(0);

    store.clearSelection();
    expect(store.getState().selected).toBeNull();
  });
});
