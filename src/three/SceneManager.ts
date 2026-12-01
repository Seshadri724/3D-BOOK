import { Color, FogExp2, Scene } from 'three';
import type { Camera, WebGLRenderer } from 'three';
import { disposeObject3D } from '../perf/dispose';

export const SCENE_BG_HEX = 0x080a10;
export const SCENE_FOG_DENSITY = 0.026;
const MAX_DT_SEC = 0.1;

export type FrameCallback = (dtSec: number, elapsedSec: number, dtMs: number) => void;

export interface SceneManagerController {
  readonly scene: Scene;
  start: (onFrame: FrameCallback, camera: Camera) => void;
  pause: () => void;
  resume: () => void;
  renderOnce: (camera: Camera) => void;
  dispose: () => void;
}

export function createSceneManager(renderer: WebGLRenderer): SceneManagerController {
  const scene = new Scene();
  scene.background = new Color(SCENE_BG_HEX);
  scene.fog = new FogExp2(SCENE_BG_HEX, SCENE_FOG_DENSITY);

  let rafId: number | null = null;
  let paused = false;
  let disposed = false;
  let lastTimestamp = 0;
  let elapsedSec = 0;
  let activeCallback: FrameCallback | null = null;
  let activeCamera: Camera | null = null;

  const tick = (now: number): void => {
    if (disposed || paused || activeCallback === null || activeCamera === null) {
      rafId = null;
      return;
    }

    const dtMs = lastTimestamp === 0 ? 16.67 : Math.max(0, now - lastTimestamp);
    lastTimestamp = now;
    const dtSec = Math.min(MAX_DT_SEC, dtMs / 1000);
    elapsedSec += dtSec;

    activeCallback(dtSec, elapsedSec, dtMs);
    renderer.render(scene, activeCamera);

    rafId = window.requestAnimationFrame(tick);
  };

  const startLoop = (): void => {
    if (disposed || paused || rafId !== null || activeCallback === null || activeCamera === null) {
      return;
    }
    lastTimestamp = 0;
    rafId = window.requestAnimationFrame(tick);
  };

  const stopLoop = (): void => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      stopLoop();
    } else if (!paused && !disposed) {
      startLoop();
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    scene,
    start: (onFrame: FrameCallback, camera: Camera) => {
      activeCallback = onFrame;
      activeCamera = camera;
      paused = false;
      if (!document.hidden) {
        startLoop();
      }
    },
    pause: () => {
      paused = true;
      stopLoop();
    },
    resume: () => {
      paused = false;
      if (!document.hidden) {
        startLoop();
      }
    },
    renderOnce: (camera: Camera) => {
      renderer.render(scene, camera);
    },
    dispose: () => {
      disposed = true;
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      disposeObject3D(scene);
    },
  };
}

export function disposeSceneManager(controller: SceneManagerController): void {
  controller.dispose();
}
