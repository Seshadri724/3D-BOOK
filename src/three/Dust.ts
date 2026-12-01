import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, PointsMaterial } from 'three';
import { disposeObject3D } from '../perf/dispose';
import { mulberry32 } from './PageSlab';

export const DUST_COUNT = 220;
const DUST_SEED = 0x0d05_7220;
const DUST_SPREAD_X = 28;
const DUST_SPREAD_Y = 11;
const DUST_SPREAD_Z = 20;
const DUST_DRIFT_SPEED = 0.08;

export interface DustController {
  readonly points: Points;
  update: (dtSec: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

export function createDust(): DustController {
  const rand = mulberry32(DUST_SEED);
  const positions = new Float32Array(DUST_COUNT * 3);

  for (let i = 0; i < DUST_COUNT; i += 1) {
    const base = i * 3;
    positions[base] = (rand() - 0.5) * DUST_SPREAD_X;
    positions[base + 1] = 0.4 + rand() * DUST_SPREAD_Y;
    positions[base + 2] = (rand() - 0.5) * DUST_SPREAD_Z;
  }

  const geometry = new BufferGeometry();
  const attr = new BufferAttribute(positions, 3);
  geometry.setAttribute('position', attr);

  const material = new PointsMaterial({
    color: 0xf6ead1,
    size: 0.085,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  const points = new Points(geometry, material);
  points.name = 'DustMotes';

  return {
    points,
    update: (dtSec: number, reducedMotion: boolean) => {
      if (reducedMotion) {
        return;
      }
      const arr = attr.array as Float32Array;
      for (let i = 0; i < DUST_COUNT; i += 1) {
        const yIndex = i * 3 + 1;
        const currentY = arr[yIndex] ?? 0.4;
        const nextY = currentY + DUST_DRIFT_SPEED * dtSec;
        arr[yIndex] = nextY > DUST_SPREAD_Y + 0.4 ? 0.4 : nextY;
      }
      attr.needsUpdate = true;
    },
    dispose: () => {
      disposeObject3D(points);
    },
  };
}

export function disposeDust(controller: DustController): void {
  controller.dispose();
}
