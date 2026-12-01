import { PerspectiveCamera, Spherical, Vector3 } from 'three';

export const CAMERA_FOV = 42;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 120;

export const INITIAL_RADIUS = 24;
export const INITIAL_PHI = 1.12;
export const INITIAL_THETA = 0.72;
export const CAMERA_TARGET_Y = 2.2;

export const MIN_PHI = 0.28;
export const MAX_PHI = 1.46;
export const MIN_RADIUS = 12;
export const MAX_RADIUS = 39;

export const AUTO_ROTATE_SPEED_RAD = 0.085;
const DAMPING_RATE = 8.5;
const DRAG_SENSITIVITY = 0.0065;
const WHEEL_ZOOM_SENSITIVITY = 0.012;
const PINCH_ZOOM_SENSITIVITY = 0.045;
const KEYBOARD_ORBIT_STEP = 0.16;
const KEYBOARD_ZOOM_STEP = 1.8;

export function clampPhi(phi: number): number {
  return Math.min(MAX_PHI, Math.max(MIN_PHI, phi));
}

export function clampRadius(radius: number): number {
  return Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, radius));
}

export interface SphericalCoords {
  readonly radius: number;
  readonly phi: number;
  readonly theta: number;
}

export function clampSpherical(coords: SphericalCoords): SphericalCoords {
  return {
    radius: clampRadius(coords.radius),
    phi: clampPhi(coords.phi),
    theta: coords.theta,
  };
}

export interface CameraRigCallbacks {
  readonly onResetRequested: () => void;
  readonly onDragStateChange: (dragging: boolean) => void;
}

export interface CameraRigController {
  readonly camera: PerspectiveCamera;
  readonly target: Vector3;
  setAspect: (aspect: number) => void;
  reset: () => void;
  update: (dtSec: number, autoRotate: boolean, reducedMotion: boolean) => void;
  getSpherical: () => SphericalCoords;
  dispose: () => void;
}

export function createCameraRig(
  domElement: HTMLElement,
  initialAspect: number,
  callbacks: CameraRigCallbacks,
): CameraRigController {
  const camera = new PerspectiveCamera(CAMERA_FOV, initialAspect, CAMERA_NEAR, CAMERA_FAR);
  const target = new Vector3(0, CAMERA_TARGET_Y, 0);

  // Reusable spherical & vector instances — zero allocations in update().
  const current = new Spherical(INITIAL_RADIUS, INITIAL_PHI, INITIAL_THETA);
  const desired = new Spherical(INITIAL_RADIUS, INITIAL_PHI, INITIAL_THETA);
  const scratchOffset = new Vector3();

  const activePointers = new Map<number, { x: number; y: number }>();
  let isDragging = false;
  let lastPinchDist: number | null = null;

  const syncCamera = (): void => {
    scratchOffset.setFromSpherical(current);
    camera.position.copy(target).add(scratchOffset);
    camera.lookAt(target);
  };

  syncCamera();

  const computePinchDistance = (): number | null => {
    if (activePointers.size < 2) {
      return null;
    }
    const iter = activePointers.values();
    const first = iter.next().value;
    const second = iter.next().value;
    if (first === undefined || second === undefined) {
      return null;
    }
    return Math.hypot(second.x - first.x, second.y - first.y);
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size === 1) {
      isDragging = true;
      callbacks.onDragStateChange(true);
    } else if (activePointers.size === 2) {
      lastPinchDist = computePinchDistance();
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    const prev = activePointers.get(event.pointerId);
    if (prev === undefined) {
      return;
    }
    const dx = event.clientX - prev.x;
    const dy = event.clientY - prev.y;
    prev.x = event.clientX;
    prev.y = event.clientY;

    if (activePointers.size === 1 && isDragging) {
      desired.theta -= dx * DRAG_SENSITIVITY;
      desired.phi = clampPhi(desired.phi - dy * DRAG_SENSITIVITY);
    } else if (activePointers.size >= 2) {
      const dist = computePinchDistance();
      if (dist !== null && lastPinchDist !== null) {
        const delta = lastPinchDist - dist;
        desired.radius = clampRadius(desired.radius + delta * PINCH_ZOOM_SENSITIVITY);
      }
      lastPinchDist = dist;
    }
  };

  const onPointerUp = (event: PointerEvent): void => {
    activePointers.delete(event.pointerId);
    if (activePointers.size < 2) {
      lastPinchDist = null;
    }
    if (activePointers.size === 0 && isDragging) {
      isDragging = false;
      callbacks.onDragStateChange(false);
    }
  };

  const onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    desired.radius = clampRadius(desired.radius + event.deltaY * WHEEL_ZOOM_SENSITIVITY);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    // Do not hijack arrow keys when user is navigating the accessible letter grid.
    const activeEl = document.activeElement;
    if (activeEl !== null && activeEl.closest('.sr-letter-grid') !== null) {
      return;
    }

    switch (event.key) {
      case 'ArrowLeft':
        desired.theta += KEYBOARD_ORBIT_STEP;
        break;
      case 'ArrowRight':
        desired.theta -= KEYBOARD_ORBIT_STEP;
        break;
      case 'ArrowUp':
        desired.phi = clampPhi(desired.phi - KEYBOARD_ORBIT_STEP * 0.6);
        break;
      case 'ArrowDown':
        desired.phi = clampPhi(desired.phi + KEYBOARD_ORBIT_STEP * 0.6);
        break;
      case '+':
      case '=':
        desired.radius = clampRadius(desired.radius - KEYBOARD_ZOOM_STEP);
        break;
      case '-':
      case '_':
        desired.radius = clampRadius(desired.radius + KEYBOARD_ZOOM_STEP);
        break;
      case 'r':
      case 'R':
        callbacks.onResetRequested();
        break;
      default:
        break;
    }
  };

  domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  domElement.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);

  return {
    camera,
    target,
    setAspect: (aspect: number) => {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    },
    reset: () => {
      desired.set(INITIAL_RADIUS, INITIAL_PHI, INITIAL_THETA);
    },
    update: (dtSec: number, autoRotate: boolean, reducedMotion: boolean) => {
      if (autoRotate && !reducedMotion && !isDragging) {
        desired.theta += AUTO_ROTATE_SPEED_RAD * dtSec;
      }

      // Exponential frame-rate-independent inertia damping: alpha = 1 - e^(-k * dt)
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-DAMPING_RATE * dtSec);
      current.radius += (desired.radius - current.radius) * alpha;
      current.phi += (desired.phi - current.phi) * alpha;
      current.theta += (desired.theta - current.theta) * alpha;

      syncCamera();
    },
    getSpherical: () => ({
      radius: current.radius,
      phi: current.phi,
      theta: current.theta,
    }),
    dispose: () => {
      domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      activePointers.clear();
    },
  };
}

export function disposeCameraRig(controller: CameraRigController): void {
  controller.dispose();
}
