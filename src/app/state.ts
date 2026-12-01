export type QualityTier = 'high' | 'medium' | 'low';

export interface SelectedPillar {
  readonly letter: string;
  readonly instanceId: number;
  readonly x: number;
  readonly z: number;
}

export interface AppState {
  readonly selected: SelectedPillar | null;
  readonly autoRotate: boolean;
  readonly qualityTier: QualityTier;
  readonly reducedMotion: boolean;
}

export type StateListener = (state: AppState) => void;

export const ALPHABET: readonly string[] = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const COPY = {
  eyebrow: 'An interactive study',
  title: 'The Alphabet',
  subtitle:
    'A quiet world built letter by letter, where every character stands as a pillar upon the written page.',
  badge: '360° World',
  hint: 'Drag to orbit · Scroll to zoom · Click a letter',
  defaultLabelPrefix: 'Select a pillar',
  defaultLabelSuffix: ' to reveal its identity',
  selectedLabelSuffix: ' · A pillar raised in ink',
  autoRotateOn: 'Pause Rotation',
  autoRotateOff: 'Auto Rotate',
  resetView: 'Reset View',
  loaderTitle: 'OPENING THE PAGE',
  paperTitle: 'THE BOOK OF LETTERS',
  paperSub: 'A pillar for every name',
  paperMarginTopLeft: 'FORM · LIGHT · SILENCE',
  paperMarginTopRight: 'A WORLD OF TWENTY-SIX',
  paperMarginBottom: 'A—Z',
  paperProse: [
    'IN THE BEGINNING WAS THE WORD, A SHAPE UNFOLDING',
    'BENEATH THE LIGHT, WHERE FORM BECOMES STONE.',
    'LETTERS ARE NOT MERELY MARKS ON PAPER, BUT',
    'THE ARCHITECTS OF THOUGHT, RAISED IN TWO ROWS.',
    'FROM A TO Z, EACH CHARACTER STANDS ALONE',
    'AND TOGETHER THEY BUILD THE HOUSE OF KNOWLEDGE.',
    'READ CAREFULLY, FOR THE PILLARS SPEAK IN TURN.',
    'A—Z: THE COMPLETE ALPHABET IN THREE DIMENSIONS.',
  ] as readonly string[],
} as const;

export interface StateStore {
  getState: () => AppState;
  subscribe: (listener: StateListener) => () => void;
  selectPillar: (pillar: SelectedPillar | null) => void;
  clearSelection: () => void;
  setAutoRotate: (enabled: boolean) => void;
  toggleAutoRotate: () => void;
  setQualityTier: (tier: QualityTier) => void;
  setReducedMotion: (reduced: boolean) => void;
  reset: () => void;
}

export function createStateStore(initial: {
  qualityTier: QualityTier;
  reducedMotion: boolean;
}): StateStore {
  let state: AppState = {
    selected: null,
    autoRotate: !initial.reducedMotion,
    qualityTier: initial.qualityTier,
    reducedMotion: initial.reducedMotion,
  };

  const listeners = new Set<StateListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  return {
    getState: () => state,
    subscribe: (listener: StateListener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    selectPillar: (pillar: SelectedPillar | null) => {
      if (
        state.selected?.letter === pillar?.letter &&
        state.selected?.instanceId === pillar?.instanceId
      ) {
        return;
      }
      state = { ...state, selected: pillar };
      notify();
    },
    clearSelection: () => {
      if (state.selected === null) {
        return;
      }
      state = { ...state, selected: null };
      notify();
    },
    setAutoRotate: (enabled: boolean) => {
      if (state.autoRotate === enabled) {
        return;
      }
      state = { ...state, autoRotate: enabled };
      notify();
    },
    toggleAutoRotate: () => {
      state = { ...state, autoRotate: !state.autoRotate };
      notify();
    },
    setQualityTier: (tier: QualityTier) => {
      if (state.qualityTier === tier) {
        return;
      }
      state = { ...state, qualityTier: tier };
      notify();
    },
    setReducedMotion: (reduced: boolean) => {
      const nextAutoRotate = reduced ? false : state.autoRotate;
      if (state.reducedMotion === reduced && state.autoRotate === nextAutoRotate) {
        return;
      }
      state = { ...state, reducedMotion: reduced, autoRotate: nextAutoRotate };
      notify();
    },
    reset: () => {
      state = {
        ...state,
        selected: null,
      };
      notify();
    },
  };
}
