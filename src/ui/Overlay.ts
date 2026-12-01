import { COPY } from '../app/state';
import type { AppState } from '../app/state';

export interface OverlayCallbacks {
  readonly onToggleAutoRotate: () => void;
  readonly onResetView: () => void;
}

export interface OverlayController {
  update: (state: AppState) => void;
  announce: (message: string) => void;
  dispose: () => void;
}

export function createOverlay(
  container: HTMLElement,
  callbacks: OverlayCallbacks,
): OverlayController {
  container.replaceChildren();

  const header = document.createElement('header');
  header.className = 'title-card';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = COPY.eyebrow;

  const h1 = document.createElement('h1');
  h1.textContent = COPY.title;

  const subtitle = document.createElement('p');
  subtitle.className = 'subtitle';
  subtitle.textContent = COPY.subtitle;

  header.append(eyebrow, h1, subtitle);

  const badge = document.createElement('div');
  badge.className = 'badge';
  const dot = document.createElement('span');
  dot.className = 'badge-dot';
  dot.setAttribute('aria-hidden', 'true');
  badge.append(dot, document.createTextNode(COPY.badge));

  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = COPY.hint;

  const label = document.createElement('div');
  label.className = 'selection-label';
  label.id = 'selected-label';

  const liveRegion = document.createElement('div');
  liveRegion.className = 'sr-only';
  liveRegion.setAttribute('role', 'status');
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('aria-atomic', 'true');

  const controls = document.createElement('div');
  controls.className = 'controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Scene controls');

  const rotateBtn = document.createElement('button');
  rotateBtn.type = 'button';
  rotateBtn.id = 'rotate-button';
  rotateBtn.className = 'control-btn';
  rotateBtn.setAttribute('aria-pressed', 'true');
  rotateBtn.textContent = COPY.autoRotateOn;

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.id = 'reset-button';
  resetBtn.className = 'control-btn';
  resetBtn.textContent = COPY.resetView;

  controls.append(rotateBtn, resetBtn);
  container.append(header, badge, hint, label, liveRegion, controls);

  const renderLabel = (selectedLetter: string | null): void => {
    label.replaceChildren();
    const strong = document.createElement('strong');
    if (selectedLetter === null) {
      strong.textContent = COPY.defaultLabelPrefix;
      label.append(strong, document.createTextNode(COPY.defaultLabelSuffix));
    } else {
      strong.textContent = selectedLetter;
      label.append(strong, document.createTextNode(COPY.selectedLabelSuffix));
    }
  };

  renderLabel(null);

  rotateBtn.addEventListener('click', callbacks.onToggleAutoRotate);
  resetBtn.addEventListener('click', callbacks.onResetView);

  return {
    update: (state: AppState) => {
      renderLabel(state.selected?.letter ?? null);
      rotateBtn.setAttribute('aria-pressed', String(state.autoRotate));
      rotateBtn.textContent = state.autoRotate ? COPY.autoRotateOn : COPY.autoRotateOff;
    },
    announce: (message: string) => {
      liveRegion.textContent = '';
      // Ensure screen readers re-announce consecutive selections cleanly.
      window.requestAnimationFrame(() => {
        liveRegion.textContent = message;
      });
    },
    dispose: () => {
      rotateBtn.removeEventListener('click', callbacks.onToggleAutoRotate);
      resetBtn.removeEventListener('click', callbacks.onResetView);
      container.replaceChildren();
    },
  };
}

export function disposeOverlay(controller: OverlayController): void {
  controller.dispose();
}
