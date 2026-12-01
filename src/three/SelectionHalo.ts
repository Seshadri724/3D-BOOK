import { DoubleSide, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { disposeObject3D } from '../perf/dispose';

const HALO_INNER_RADIUS = 0.36;
const HALO_OUTER_RADIUS = 0.43;
const HALO_SEGMENTS = 48;
const HALO_Y = 0.025;
const HALO_COLOR = 0xe6a65c;
const HALO_BASE_OPACITY = 0.72;
const HALO_PULSE_AMPLITUDE = 0.24;
const HALO_PULSE_SPEED = 3.2;

export interface SelectionHaloController {
  readonly mesh: Mesh;
  showAt: (x: number, z: number) => void;
  hide: () => void;
  update: (elapsedSec: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

export function createSelectionHalo(): SelectionHaloController {
  const geometry = new RingGeometry(HALO_INNER_RADIUS, HALO_OUTER_RADIUS, HALO_SEGMENTS);
  const material = new MeshBasicMaterial({
    color: HALO_COLOR,
    transparent: true,
    opacity: HALO_BASE_OPACITY,
    side: DoubleSide,
    depthWrite: false,
  });

  const mesh = new Mesh(geometry, material);
  mesh.name = 'SelectionHalo';
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.set(0, HALO_Y, 0);
  mesh.visible = false;

  return {
    mesh,
    showAt: (x: number, z: number) => {
      mesh.position.set(x, HALO_Y, z);
      mesh.visible = true;
      material.opacity = HALO_BASE_OPACITY;
    },
    hide: () => {
      mesh.visible = false;
    },
    update: (elapsedSec: number, reducedMotion: boolean) => {
      if (!mesh.visible) {
        return;
      }
      if (reducedMotion) {
        material.opacity = HALO_BASE_OPACITY;
        return;
      }
      material.opacity =
        HALO_BASE_OPACITY + Math.sin(elapsedSec * HALO_PULSE_SPEED) * HALO_PULSE_AMPLITUDE;
    },
    dispose: () => {
      disposeObject3D(mesh);
    },
  };
}

export function disposeSelectionHalo(controller: SelectionHaloController): void {
  controller.dispose();
}
