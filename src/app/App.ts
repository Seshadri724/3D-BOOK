import type { Font } from 'opentype.js';
import { createFallbackBook, disposeFallbackBook } from '../a11y/FallbackBook';
import type { FallbackBookController } from '../a11y/FallbackBook';
import { createKeyboardLetterGrid, disposeKeyboardLetterGrid } from '../a11y/keyboard';
import type { KeyboardGridController } from '../a11y/keyboard';
import {
  AdaptiveQualityMonitor,
  detectQualityProfile,
  isSaveDataEnabled,
  prefersReducedMotion,
} from '../perf/quality';
import { loadAlphabetFont } from '../text/font';
import { createCameraRig, disposeCameraRig } from '../three/CameraRig';
import type { CameraRigController } from '../three/CameraRig';
import { createDust, disposeDust } from '../three/Dust';
import type { DustController } from '../three/Dust';
import { createLetterField, disposeLetterField } from '../three/LetterField';
import type { LetterFieldController } from '../three/LetterField';
import { createLighting, disposeLighting } from '../three/Lighting';
import type { LightingController } from '../three/Lighting';
import { createPageSlab, disposePageSlab } from '../three/PageSlab';
import type { PageSlabController } from '../three/PageSlab';
import { createRenderer, detectWebGL2, disposeRendererController } from '../three/Renderer';
import type { RendererController } from '../three/Renderer';
import { createSceneManager, disposeSceneManager } from '../three/SceneManager';
import type { SceneManagerController } from '../three/SceneManager';
import { createSelectionHalo, disposeSelectionHalo } from '../three/SelectionHalo';
import type { SelectionHaloController } from '../three/SelectionHalo';
import { createLoadingScreen, disposeLoadingScreen } from '../ui/LoadingScreen';
import type { LoadingScreenController } from '../ui/LoadingScreen';
import { createOverlay, disposeOverlay } from '../ui/Overlay';
import type { OverlayController } from '../ui/Overlay';
import { COPY, createStateStore } from './state';
import type { StateStore } from './state';

const CLICK_DRAG_THRESHOLD_PX = 5;

export interface AppController {
  boot: () => Promise<void>;
  dispose: () => void;
}

export function createApp(): AppController {
  const stageEl = document.getElementById('stage');
  const overlayEl = document.getElementById('overlay-root');
  const fallbackEl = document.getElementById('fallback-root');
  const loadingEl = document.getElementById('loading-screen');

  const qualityProfile = detectQualityProfile();
  const store: StateStore = createStateStore({
    qualityTier: qualityProfile.tier,
    reducedMotion: prefersReducedMotion(),
  });

  const loading: LoadingScreenController = createLoadingScreen(loadingEl);
  let fallback: FallbackBookController | null = null;
  let overlay: OverlayController | null = null;
  let keyboardGrid: KeyboardGridController | null = null;
  let rendererCtrl: RendererController | null = null;
  let sceneMgr: SceneManagerController | null = null;
  let cameraRig: CameraRigController | null = null;
  let lighting: LightingController | null = null;
  let pageSlab: PageSlabController | null = null;
  let letterField: LetterFieldController | null = null;
  let dust: DustController | null = null;
  let halo: SelectionHaloController | null = null;
  let unsubscribeState: (() => void) | null = null;
  let loadedFont: Font | null = null;
  let reducedMotionMedia: MediaQueryList | null = null;
  let disposed = false;
  let inFallback = false;

  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerActive = false;

  const teardownWebGL = (): void => {
    if (sceneMgr !== null) {
      disposeSceneManager(sceneMgr);
      sceneMgr = null;
    }
    if (letterField !== null) {
      disposeLetterField(letterField);
      letterField = null;
    }
    if (pageSlab !== null) {
      disposePageSlab(pageSlab);
      pageSlab = null;
    }
    if (lighting !== null) {
      disposeLighting(lighting);
      lighting = null;
    }
    if (dust !== null) {
      disposeDust(dust);
      dust = null;
    }
    if (halo !== null) {
      disposeSelectionHalo(halo);
      halo = null;
    }
    if (cameraRig !== null) {
      disposeCameraRig(cameraRig);
      cameraRig = null;
    }
    if (rendererCtrl !== null) {
      disposeRendererController(rendererCtrl);
      rendererCtrl = null;
    }
  };

  const enterFallback = (reason: string): void => {
    if (inFallback || disposed) {
      return;
    }
    inFallback = true;
    loading.resolveFailure();
    teardownWebGL();
    if (overlay !== null) {
      disposeOverlay(overlay);
      overlay = null;
    }
    if (keyboardGrid !== null) {
      disposeKeyboardLetterGrid(keyboardGrid);
      keyboardGrid = null;
    }
    if (fallbackEl !== null) {
      fallback = createFallbackBook(fallbackEl, reason);
    }
  };

  const onWindowError = (): void => {
    if (!loading.isResolved()) {
      enterFallback('Unable to initialize the 3D scene. Showing the accessible book edition.');
    }
  };

  const onUnhandledRejection = (): void => {
    if (!loading.isResolved()) {
      enterFallback('Unable to load required 3D resources. Showing the accessible book edition.');
    }
  };

  const onReducedMotionChange = (event: MediaQueryListEvent): void => {
    store.setReducedMotion(event.matches);
  };

  const onStagePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    pointerActive = true;
    pointerDownX = event.clientX;
    pointerDownY = event.clientY;
  };

  const onStagePointerMove = (event: PointerEvent): void => {
    if (stageEl === null || letterField === null || cameraRig === null || rendererCtrl === null) {
      return;
    }
    const rect = rendererCtrl.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    const hovered = letterField.pick(ndcX, ndcY, cameraRig.camera);
    stageEl.classList.toggle('is-hovering', hovered !== null);
  };

  const onStagePointerUp = (event: PointerEvent): void => {
    if (!pointerActive) {
      return;
    }
    pointerActive = false;

    const moved = Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY);
    if (moved >= CLICK_DRAG_THRESHOLD_PX) {
      return;
    }
    if (letterField === null || cameraRig === null || rendererCtrl === null) {
      return;
    }

    const rect = rendererCtrl.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    const hit = letterField.pick(ndcX, ndcY, cameraRig.camera);

    if (hit === null) {
      store.clearSelection();
      overlay?.announce('Selection cleared');
    } else {
      store.selectPillar(hit);
      overlay?.announce(`${hit.letter}${COPY.selectedLabelSuffix}`);
    }
  };

  const buildSceneContent = (font: Font): void => {
    if (rendererCtrl === null || sceneMgr === null) {
      return;
    }
    lighting = createLighting(qualityProfile.shadowMapSize);
    sceneMgr.scene.add(lighting.group);

    pageSlab = createPageSlab(rendererCtrl.renderer.capabilities.getMaxAnisotropy());
    sceneMgr.scene.add(pageSlab.group);
    loading.markStage('texture');

    letterField = createLetterField(font);
    sceneMgr.scene.add(letterField.group);

    dust = createDust();
    sceneMgr.scene.add(dust.points);

    halo = createSelectionHalo();
    sceneMgr.scene.add(halo.mesh);
  };

  const boot = async (): Promise<void> => {
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    if (typeof window.matchMedia === 'function') {
      reducedMotionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
      reducedMotionMedia.addEventListener('change', onReducedMotionChange);
    }

    // Immediate fallback for Save-Data or missing WebGL2.
    if (isSaveDataEnabled()) {
      enterFallback('Data-saver mode detected. Showing the lightweight book edition.');
      return;
    }

    if (!detectWebGL2() || stageEl === null || overlayEl === null) {
      enterFallback('WebGL2 is unavailable on this device. Showing the accessible book edition.');
      return;
    }

    loading.startWatchdog(() => {
      enterFallback(
        'The 3D scene took too long to initialize. Showing the accessible book edition.',
      );
    });

    try {
      loading.markStage('font');
      loadedFont = await loadAlphabetFont();
      if (disposed || inFallback) {
        return;
      }

      const initialWidth = Math.max(1, stageEl.clientWidth || window.innerWidth);
      const initialHeight = Math.max(1, stageEl.clientHeight || window.innerHeight);

      cameraRig = createCameraRig(stageEl, initialWidth / initialHeight, {
        onResetRequested: () => {
          cameraRig?.reset();
          store.clearSelection();
        },
        onDragStateChange: (dragging: boolean) => {
          stageEl.classList.toggle('is-dragging', dragging);
        },
      });

      rendererCtrl = createRenderer(stageEl, qualityProfile, {
        onResize: (width: number, height: number) => {
          cameraRig?.setAspect(width / Math.max(1, height));
        },
        onContextLost: () => {
          sceneMgr?.pause();
        },
        onContextRestored: () => {
          if (loadedFont === null || rendererCtrl === null || cameraRig === null) {
            enterFallback('Unable to restore WebGL context.');
            return;
          }
          if (sceneMgr !== null) {
            disposeSceneManager(sceneMgr);
          }
          sceneMgr = createSceneManager(rendererCtrl.renderer);
          buildSceneContent(loadedFont);
          const sel = store.getState().selected;
          if (sel !== null) {
            letterField?.highlightInstance(sel.letter, sel.instanceId);
            halo?.showAt(sel.x, sel.z);
          }
          sceneMgr.start(onFrame, cameraRig.camera);
        },
        onContextRestoreFailed: () => {
          enterFallback(
            'WebGL context could not be restored. Showing the accessible book edition.',
          );
        },
      });

      sceneMgr = createSceneManager(rendererCtrl.renderer);
      buildSceneContent(loadedFont);

      const adaptiveMonitor = new AdaptiveQualityMonitor({
        onDowngradeDpr: (maxDpr: number) => {
          rendererCtrl?.setMaxDpr(maxDpr);
          store.setQualityTier('medium');
        },
        onDisableShadows: () => {
          rendererCtrl?.setShadowsEnabled(false);
          lighting?.setShadowsEnabled(false);
          store.setQualityTier('low');
        },
      });

      const onFrame = (dtSec: number, elapsedSec: number, dtMs: number): void => {
        const state = store.getState();
        adaptiveMonitor.recordFrame(dtMs);
        cameraRig?.update(dtSec, state.autoRotate, state.reducedMotion);
        lighting?.update(elapsedSec, state.reducedMotion);
        dust?.update(dtSec, state.reducedMotion);
        halo?.update(elapsedSec, state.reducedMotion);
      };

      overlay = createOverlay(overlayEl, {
        onToggleAutoRotate: () => {
          store.toggleAutoRotate();
        },
        onResetView: () => {
          cameraRig?.reset();
          store.clearSelection();
          overlay?.announce('View reset');
        },
      });

      keyboardGrid = createKeyboardLetterGrid(overlayEl, {
        onSelectLetter: (letter: string) => {
          const placement = letterField?.getPlacement(letter, 0) ?? null;
          if (placement !== null) {
            store.selectPillar({
              letter: placement.letter,
              instanceId: placement.instanceId,
              x: placement.x,
              z: placement.z,
            });
            overlay?.announce(`${letter}${COPY.selectedLabelSuffix}`);
          }
        },
        onClearSelection: () => {
          store.clearSelection();
          overlay?.announce('Selection cleared');
        },
      });

      unsubscribeState = store.subscribe((state) => {
        overlay?.update(state);
        keyboardGrid?.syncSelection(state.selected?.letter ?? null);
        if (state.selected === null) {
          letterField?.clearHighlight();
          halo?.hide();
        } else {
          letterField?.highlightInstance(state.selected.letter, state.selected.instanceId);
          halo?.showAt(state.selected.x, state.selected.z);
        }
      });

      overlay.update(store.getState());

      stageEl.addEventListener('pointerdown', onStagePointerDown);
      stageEl.addEventListener('pointermove', onStagePointerMove);
      stageEl.addEventListener('pointerup', onStagePointerUp);

      // Render first frame deterministically before resolving the loading overlay.
      sceneMgr.renderOnce(cameraRig.camera);
      loading.markStage('frame');
      sceneMgr.start(onFrame, cameraRig.camera);
      loading.resolveSuccess();
    } catch {
      enterFallback(
        'Unable to initialize the 3D typography scene. Showing the accessible book edition.',
      );
    }
  };

  return {
    boot,
    dispose: () => {
      disposed = true;
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
      if (reducedMotionMedia !== null) {
        reducedMotionMedia.removeEventListener('change', onReducedMotionChange);
        reducedMotionMedia = null;
      }
      if (stageEl !== null) {
        stageEl.removeEventListener('pointerdown', onStagePointerDown);
        stageEl.removeEventListener('pointermove', onStagePointerMove);
        stageEl.removeEventListener('pointerup', onStagePointerUp);
      }
      unsubscribeState?.();
      unsubscribeState = null;
      disposeLoadingScreen(loading);
      if (overlay !== null) {
        disposeOverlay(overlay);
        overlay = null;
      }
      if (keyboardGrid !== null) {
        disposeKeyboardLetterGrid(keyboardGrid);
        keyboardGrid = null;
      }
      if (fallback !== null) {
        disposeFallbackBook(fallback);
        fallback = null;
      }
      teardownWebGL();
    },
  };
}
