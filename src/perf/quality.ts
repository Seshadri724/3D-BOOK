import type { QualityTier } from '../app/state';

export const DESKTOP_MAX_DPR = 2;
export const MOBILE_MAX_DPR = 1.5;
export const DOWNGRADED_DPR = 1.25;
export const HIGH_SHADOW_MAP_SIZE = 2048;
export const LOW_SHADOW_MAP_SIZE = 1024;
export const MOBILE_BREAKPOINT_PX = 650;
export const FPS_DOWNGRADE_THRESHOLD = 45;
export const FPS_WINDOW_MS = 3000;

export interface QualityProfile {
  readonly tier: QualityTier;
  readonly maxDpr: number;
  readonly shadowMapSize: number;
  readonly shadowsEnabled: boolean;
}

interface NetworkInfoLike {
  readonly saveData?: boolean;
}

interface NavigatorWithConnection extends Navigator {
  readonly connection?: NetworkInfoLike;
  readonly deviceMemory?: number;
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return window.innerWidth <= MOBILE_BREAKPOINT_PX;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isSaveDataEnabled(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const nav = navigator as NavigatorWithConnection;
  return nav.connection?.saveData === true;
}

export function detectQualityProfile(): QualityProfile {
  const mobile = isMobileViewport();
  const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithConnection) : undefined;
  const cores = nav?.hardwareConcurrency ?? 4;
  const memory = nav?.deviceMemory ?? 4;

  const isLow = mobile || cores <= 4 || memory <= 4;
  const tier: QualityTier = isLow ? 'low' : 'high';

  return {
    tier,
    maxDpr: mobile ? MOBILE_MAX_DPR : DESKTOP_MAX_DPR,
    shadowMapSize: tier === 'high' ? HIGH_SHADOW_MAP_SIZE : LOW_SHADOW_MAP_SIZE,
    shadowsEnabled: true,
  };
}

export interface AdaptiveQualityCallbacks {
  readonly onDowngradeDpr: (maxDpr: number) => void;
  readonly onDisableShadows: () => void;
}

/**
 * Tracks rolling average FPS over 3-second windows without per-frame allocations.
 * Steps down once to DPR 1.25, then disables shadows; never steps back up.
 */
export class AdaptiveQualityMonitor {
  private elapsedMs = 0;
  private frames = 0;
  private downgradeStage: 0 | 1 | 2 = 0;
  private readonly callbacks: AdaptiveQualityCallbacks;

  public constructor(callbacks: AdaptiveQualityCallbacks) {
    this.callbacks = callbacks;
  }

  public recordFrame(dtMs: number): void {
    if (this.downgradeStage >= 2 || dtMs <= 0 || dtMs > 500) {
      return;
    }

    this.elapsedMs += dtMs;
    this.frames += 1;

    if (this.elapsedMs < FPS_WINDOW_MS) {
      return;
    }

    const avgFps = (this.frames * 1000) / this.elapsedMs;
    this.elapsedMs = 0;
    this.frames = 0;

    if (avgFps < FPS_DOWNGRADE_THRESHOLD) {
      if (this.downgradeStage === 0) {
        this.downgradeStage = 1;
        this.callbacks.onDowngradeDpr(DOWNGRADED_DPR);
      } else if (this.downgradeStage === 1) {
        this.downgradeStage = 2;
        this.callbacks.onDisableShadows();
      }
    }
  }

  public getStage(): 0 | 1 | 2 {
    return this.downgradeStage;
  }
}
