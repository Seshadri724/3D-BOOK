import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLoadingScreen, FADE_OUT_MS } from '../../src/ui/LoadingScreen';

describe('LoadingScreen — always resolves', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div id="loading-screen" class="loading-screen">
        <div class="loading-track" aria-valuenow="0"><div id="loading-bar"></div></div>
        <p id="loading-detail"></p>
      </div>
    `;
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('tracks determinate stages and removes itself from DOM on success', () => {
    const el = document.getElementById('loading-screen');
    const loader = createLoadingScreen(el);

    loader.markStage('font');
    expect(document.getElementById('loading-bar')?.style.width).toBe('40%');

    loader.markStage('texture');
    expect(document.getElementById('loading-bar')?.style.width).toBe('70%');

    loader.resolveSuccess();
    expect(loader.isResolved()).toBe(true);
    expect(el?.classList.contains('is-fading')).toBe(true);

    vi.advanceTimersByTime(FADE_OUT_MS + 10);
    expect(document.getElementById('loading-screen')).toBeNull();
  });

  it('fires watchdog timeout and removes overlay immediately on failure', () => {
    const el = document.getElementById('loading-screen');
    const loader = createLoadingScreen(el);
    const onTimeout = vi.fn(() => {
      loader.resolveFailure();
    });

    loader.startWatchdog(onTimeout, 8000);
    vi.advanceTimersByTime(8000);

    expect(onTimeout).toHaveBeenCalledTimes(1);
    expect(loader.isResolved()).toBe(true);
    expect(document.getElementById('loading-screen')).toBeNull();
  });
});
