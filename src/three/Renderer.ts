import { ACESFilmicToneMapping, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from 'three';
import { disposeRenderer } from '../perf/dispose';
import type { QualityProfile } from '../perf/quality';

export const TONE_MAPPING_EXPOSURE = 1.08;
export const CONTEXT_RESTORE_TIMEOUT_MS = 3000;

export function detectWebGL2(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    return gl !== null;
  } catch {
    return false;
  }
}

export interface RendererCallbacks {
  readonly onResize: (width: number, height: number) => void;
  readonly onContextLost: () => void;
  readonly onContextRestored: () => void;
  readonly onContextRestoreFailed: () => void;
}

export interface RendererController {
  readonly renderer: WebGLRenderer;
  setMaxDpr: (maxDpr: number) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  resize: () => void;
  dispose: () => void;
}

export function createRenderer(
  container: HTMLElement,
  quality: QualityProfile,
  callbacks: RendererCallbacks,
): RendererController {
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });

  // Three.js r187 standard color space, tone mapping, and shadow map APIs.
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = TONE_MAPPING_EXPOSURE;
  renderer.shadowMap.enabled = quality.shadowsEnabled;
  renderer.shadowMap.type = PCFShadowMap;

  container.appendChild(renderer.domElement);

  let maxDpr = quality.maxDpr;
  let restoreTimer: number | null = null;
  let bannerEl: HTMLDivElement | null = null;
  let dprMediaQuery: MediaQueryList | null = null;

  const applySize = (): void => {
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    callbacks.onResize(width, height);
  };

  const watchDprChanges = (): void => {
    if (typeof window.matchMedia !== 'function') {
      return;
    }
    if (dprMediaQuery !== null) {
      dprMediaQuery.removeEventListener('change', onDprChange);
    }
    const currentDpr = window.devicePixelRatio || 1;
    dprMediaQuery = window.matchMedia(`(resolution: ${String(currentDpr)}dppx)`);
    dprMediaQuery.addEventListener('change', onDprChange);
  };

  const onDprChange = (): void => {
    applySize();
    watchDprChanges();
  };

  const showRestoringBanner = (): void => {
    if (bannerEl !== null) {
      return;
    }
    bannerEl = document.createElement('div');
    bannerEl.className = 'context-lost-banner';
    bannerEl.setAttribute('role', 'status');
    bannerEl.setAttribute('aria-live', 'polite');
    bannerEl.textContent = 'Restoring…';
    document.body.appendChild(bannerEl);
  };

  const hideRestoringBanner = (): void => {
    if (bannerEl !== null) {
      bannerEl.remove();
      bannerEl = null;
    }
  };

  const onContextLost = (event: Event): void => {
    event.preventDefault();
    showRestoringBanner();
    callbacks.onContextLost();

    if (restoreTimer !== null) {
      window.clearTimeout(restoreTimer);
    }
    restoreTimer = window.setTimeout(() => {
      restoreTimer = null;
      hideRestoringBanner();
      callbacks.onContextRestoreFailed();
    }, CONTEXT_RESTORE_TIMEOUT_MS);
  };

  const onContextRestored = (): void => {
    if (restoreTimer !== null) {
      window.clearTimeout(restoreTimer);
      restoreTimer = null;
    }
    hideRestoringBanner();
    applySize();
    callbacks.onContextRestored();
  };

  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

  const resizeObserver = new ResizeObserver(() => {
    applySize();
  });
  resizeObserver.observe(container);

  applySize();
  watchDprChanges();

  return {
    renderer,
    setMaxDpr: (nextMaxDpr: number) => {
      maxDpr = Math.min(maxDpr, nextMaxDpr);
      applySize();
    },
    setShadowsEnabled: (enabled: boolean) => {
      renderer.shadowMap.enabled = enabled;
      renderer.shadowMap.needsUpdate = true;
    },
    resize: applySize,
    dispose: () => {
      if (restoreTimer !== null) {
        window.clearTimeout(restoreTimer);
        restoreTimer = null;
      }
      hideRestoringBanner();
      resizeObserver.disconnect();
      if (dprMediaQuery !== null) {
        dprMediaQuery.removeEventListener('change', onDprChange);
        dprMediaQuery = null;
      }
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored, false);
      disposeRenderer(renderer);
    },
  };
}

export function disposeRendererController(controller: RendererController): void {
  controller.dispose();
}
