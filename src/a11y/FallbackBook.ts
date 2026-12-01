import { ALPHABET, COPY } from '../app/state';

export interface FallbackBookController {
  dispose: () => void;
}

export function createFallbackBook(container: HTMLElement, reason: string): FallbackBookController {
  container.hidden = false;
  container.replaceChildren();

  const main = document.createElement('main');
  main.className = 'fallback-book';
  main.setAttribute('aria-label', COPY.title);

  const header = document.createElement('header');
  header.className = 'fallback-header';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = COPY.eyebrow;

  const h1 = document.createElement('h1');
  h1.textContent = COPY.title;

  const subtitle = document.createElement('p');
  subtitle.className = 'subtitle';
  subtitle.textContent = COPY.subtitle;

  header.append(eyebrow, h1, subtitle);

  const notice = document.createElement('div');
  notice.className = 'fallback-notice';
  notice.setAttribute('role', 'status');

  const noticeText = document.createElement('span');
  noticeText.textContent = reason;

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className = 'fallback-reload-btn';
  reloadBtn.textContent = 'Reload';
  const onReload = (): void => {
    window.location.reload();
  };
  reloadBtn.addEventListener('click', onReload);
  notice.append(noticeText, reloadBtn);

  const slab = document.createElement('section');
  slab.className = 'fallback-slab';
  slab.setAttribute('aria-label', COPY.paperTitle);

  const slabTitle = document.createElement('h2');
  slabTitle.className = 'fallback-slab-title';
  slabTitle.textContent = COPY.paperTitle;

  const slabSub = document.createElement('p');
  slabSub.className = 'fallback-slab-sub';
  slabSub.textContent = COPY.paperSub;

  const selectionReadout = document.createElement('p');
  selectionReadout.className = 'fallback-selection';
  selectionReadout.setAttribute('aria-live', 'polite');

  const renderSelection = (letter: string | null): void => {
    selectionReadout.replaceChildren();
    const strong = document.createElement('strong');
    if (letter === null) {
      strong.textContent = COPY.defaultLabelPrefix;
      selectionReadout.append(strong, document.createTextNode(COPY.defaultLabelSuffix));
    } else {
      strong.textContent = letter;
      selectionReadout.append(strong, document.createTextNode(COPY.selectedLabelSuffix));
    }
  };
  renderSelection(null);

  const grid = document.createElement('div');
  grid.className = 'fallback-grid';
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Alphabet letters A through Z');

  const buttons: HTMLButtonElement[] = [];
  for (const letter of ALPHABET) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fallback-letter-btn';
    btn.textContent = letter;
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => {
      const wasSelected = btn.getAttribute('aria-pressed') === 'true';
      for (const other of buttons) {
        other.setAttribute('aria-pressed', 'false');
      }
      if (wasSelected) {
        renderSelection(null);
      } else {
        btn.setAttribute('aria-pressed', 'true');
        renderSelection(letter);
      }
    });
    buttons.push(btn);
    grid.appendChild(btn);
  }

  const prose = document.createElement('div');
  prose.className = 'fallback-prose';
  const col1 = document.createElement('div');
  const col2 = document.createElement('div');
  for (const line of COPY.paperProse.slice(0, 4)) {
    const p = document.createElement('p');
    p.textContent = line;
    col1.appendChild(p);
  }
  for (const line of COPY.paperProse.slice(4, 8)) {
    const p = document.createElement('p');
    p.textContent = line;
    col2.appendChild(p);
  }
  prose.append(col1, col2);

  const margins = document.createElement('footer');
  margins.className = 'fallback-margins';
  for (const text of [COPY.paperMarginTopLeft, COPY.paperMarginBottom, COPY.paperMarginTopRight]) {
    const span = document.createElement('span');
    span.textContent = text;
    margins.appendChild(span);
  }

  slab.append(slabTitle, slabSub, selectionReadout, grid, prose, margins);
  main.append(header, notice, slab);
  container.appendChild(main);

  return {
    dispose: () => {
      reloadBtn.removeEventListener('click', onReload);
      container.replaceChildren();
      container.hidden = true;
    },
  };
}

export function disposeFallbackBook(controller: FallbackBookController): void {
  controller.dispose();
}
