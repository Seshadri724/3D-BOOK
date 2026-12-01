import { describe, expect, it } from 'vitest';
import {
  clampPhi,
  clampRadius,
  clampSpherical,
  MAX_PHI,
  MAX_RADIUS,
  MIN_PHI,
  MIN_RADIUS,
} from '../../src/three/CameraRig';

describe('CameraRig clamp math', () => {
  it('clamps phi strictly within [0.28, 1.46]', () => {
    expect(clampPhi(0)).toBe(MIN_PHI);
    expect(clampPhi(0.1)).toBe(MIN_PHI);
    expect(clampPhi(1.12)).toBe(1.12);
    expect(clampPhi(2.5)).toBe(MAX_PHI);
  });

  it('clamps radius strictly within [12, 39]', () => {
    expect(clampRadius(2)).toBe(MIN_RADIUS);
    expect(clampRadius(24)).toBe(24);
    expect(clampRadius(99)).toBe(MAX_RADIUS);
  });

  it('clamps spherical coordinates while preserving theta', () => {
    const res = clampSpherical({ radius: 5, phi: 3, theta: -1.25 });
    expect(res).toEqual({ radius: MIN_RADIUS, phi: MAX_PHI, theta: -1.25 });
  });
});
