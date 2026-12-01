import { ALPHABET } from '../app/state';

export interface KeyboardGridCallbacks {
  readonly onSelectLetter: (letter: string) => void;
  readonly onClearSelection: () => void;
}

export interface KeyboardGridController {
  readonly root: HTMLElement;
  syncSelection: (selectedLetter: string | null) => void;
  dispose: () => void;
}

const GRID_COLUMNS = 13;

/**
 * Visually hidden (revealed on keyboard focus) 26-letter button grid with roving tabindex.
 * Allows screen-reader and keyboard users to enumerate, navigate, select, and clear all 26 letters.
 */
export function createKeyboardLetterGrid(
  host: HTMLElement,
  callbacks: KeyboardGridCallbacks,
): KeyboardGridController {
  const nav = document.createElement('nav');
  nav.className = 'sr-letter-grid';
  nav.setAttribute('aria-label', 'Alphabet pillars A through Z');

  const buttons: HTMLButtonElement[] = [];
  let rovingIndex = 0;

  const setRovingFocus = (nextIndex: number): void => {
    const wrapped = ((nextIndex % buttons.length) + buttons.length) % buttons.length;
    const prevBtn = buttons[rovingIndex];
    const nextBtn = buttons[wrapped];
    if (prevBtn !== undefined) {
      prevBtn.tabIndex = -1;
    }
    if (nextBtn !== undefined) {
      nextBtn.tabIndex = 0;
      nextBtn.focus();
    }
    rovingIndex = wrapped;
  };

  for (let i = 0; i < ALPHABET.length; i += 1) {
    const letter = ALPHABET[i];
    if (letter === undefined) {
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sr-letter-btn';
    btn.dataset['letter'] = letter;
    btn.textContent = letter;
    btn.setAttribute('aria-label', `Letter ${letter}`);
    btn.setAttribute('aria-pressed', 'false');
    btn.tabIndex = i === 0 ? 0 : -1;

    btn.addEventListener('click', () => {
      callbacks.onSelectLetter(letter);
    });

    btn.addEventListener('keydown', (event: KeyboardEvent) => {
      switch (event.key) {
        case 'ArrowRight':
          event.preventDefault();
          setRovingFocus(i + 1);
          break;
        case 'ArrowLeft':
          event.preventDefault();
          setRovingFocus(i - 1);
          break;
        case 'ArrowDown':
          event.preventDefault();
          setRovingFocus(i + GRID_COLUMNS);
          break;
        case 'ArrowUp':
          event.preventDefault();
          setRovingFocus(i - GRID_COLUMNS);
          break;
        case 'Home':
          event.preventDefault();
          setRovingFocus(0);
          break;
        case 'End':
          event.preventDefault();
          setRovingFocus(buttons.length - 1);
          break;
        case 'Escape':
          event.preventDefault();
          callbacks.onClearSelection();
          break;
        default:
          break;
      }
    });

    buttons.push(btn);
    nav.appendChild(btn);
  }

  const onGlobalEscape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      callbacks.onClearSelection();
    }
  };

  window.addEventListener('keydown', onGlobalEscape);
  host.appendChild(nav);

  return {
    root: nav,
    syncSelection: (selectedLetter: string | null) => {
      for (const btn of buttons) {
        const isSelected = btn.dataset['letter'] === selectedLetter;
        btn.setAttribute('aria-pressed', String(isSelected));
      }
    },
    dispose: () => {
      window.removeEventListener('keydown', onGlobalEscape);
      nav.remove();
    },
  };
}

export function disposeKeyboardLetterGrid(controller: KeyboardGridController): void {
  controller.dispose();
}
