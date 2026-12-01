export const WATCHDOG_TIMEOUT_MS = 8000;
export const FADE_OUT_MS = 450;

export type LoadingStage = 'font' | 'texture' | 'frame';

const STAGE_PROGRESS: Record<LoadingStage, number> = {
  font: 40,
  texture: 70,
  frame: 100,
};

const STAGE_LABELS: Record<LoadingStage, string> = {
  font: 'Extracting display glyph outlines…',
  texture: 'Printing seeded rag-paper slab…',
  frame: 'Rendering first frame…',
};

export interface LoadingScreenController {
  setProgress: (percent: number, detail?: string) => void;
  markStage: (stage: LoadingStage) => void;
  startWatchdog: (onTimeout: () => void, timeoutMs?: number) => void;
  resolveSuccess: () => void;
  resolveFailure: () => void;
  isResolved: () => boolean;
  dispose: () => void;
}

export function createLoadingScreen(rootEl: HTMLElement | null): LoadingScreenController {
  const barEl = rootEl?.querySelector<HTMLElement>('#loading-bar') ?? null;
  const trackEl = rootEl?.querySelector<HTMLElement>('.loading-track') ?? null;
  const detailEl = rootEl?.querySelector<HTMLElement>('#loading-detail') ?? null;

  let resolved = false;
  let watchdogId: number | null = null;
  let removeTimerId: number | null = null;

  const clearTimers = (): void => {
    if (watchdogId !== null) {
      window.clearTimeout(watchdogId);
      watchdogId = null;
    }
    if (removeTimerId !== null) {
      window.clearTimeout(removeTimerId);
      removeTimerId = null;
    }
  };

  const setProgress = (percent: number, detail?: string): void => {
    if (resolved) {
      return;
    }
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (barEl !== null) {
      barEl.style.width = `${String(clamped)}%`;
    }
    if (trackEl !== null) {
      trackEl.setAttribute('aria-valuenow', String(clamped));
    }
    if (detail !== undefined && detailEl !== null) {
      detailEl.textContent = detail;
    }
  };

  return {
    setProgress,
    markStage: (stage: LoadingStage) => {
      setProgress(STAGE_PROGRESS[stage], STAGE_LABELS[stage]);
    },
    startWatchdog: (onTimeout: () => void, timeoutMs: number = WATCHDOG_TIMEOUT_MS) => {
      if (resolved) {
        return;
      }
      if (watchdogId !== null) {
        window.clearTimeout(watchdogId);
      }
      watchdogId = window.setTimeout(() => {
        if (resolved) {
          return;
        }
        watchdogId = null;
        onTimeout();
      }, timeoutMs);
    },
    resolveSuccess: () => {
      if (resolved) {
        return;
      }
      resolved = true;
      clearTimers();
      setProgress(100, 'Ready');
      if (rootEl !== null) {
        rootEl.classList.add('is-fading');
        removeTimerId = window.setTimeout(() => {
          removeTimerId = null;
          rootEl.remove();
        }, FADE_OUT_MS);
      }
    },
    resolveFailure: () => {
      if (resolved) {
        return;
      }
      resolved = true;
      clearTimers();
      if (rootEl !== null) {
        rootEl.remove();
      }
    },
    isResolved: () => resolved,
    dispose: () => {
      clearTimers();
    },
  };
}

export function disposeLoadingScreen(controller: LoadingScreenController): void {
  controller.dispose();
}
