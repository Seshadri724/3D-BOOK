# PLAN — The Alphabet · Production 3D Book Page

## Pinned Dependencies

- `three`: `0.187.0` (exact stable release verified against npm registry, r187)
- `@types/three`: `0.187.0`
- `opentype.js`: `2.0.0`
- `woff2-encoder`: `2.0.0` (decompression-only entry `woff2-encoder/decompress` to decode the self-hosted `.woff2` subset to SFNT for `opentype.js`)

## File Tree

```text
index.html
vite.config.ts
vitest.config.ts
playwright.config.ts
tsconfig.json
eslint.config.js
.prettierrc
.size-limit.json
lighthouserc.json
package.json
public/
  _headers
vercel.json
.github/workflows/
  ci.yml
src/
  main.ts
  app/
    App.ts
    state.ts
  three/
    Renderer.ts
    SceneManager.ts
    CameraRig.ts
    Lighting.ts
    PageSlab.ts
    LetterField.ts
    Dust.ts
    SelectionHalo.ts
  text/
    font.ts
    glyphs.ts
  ui/
    Overlay.ts
    LoadingScreen.ts
  a11y/
    FallbackBook.ts
    keyboard.ts
  perf/
    quality.ts
    dispose.ts
  assets/
    fonts/
      noto-serif-display-az.woff2
      OFL.txt
  styles/
    main.css
tests/
  unit/
    prng.test.ts
    camera.test.ts
    glyphs.test.ts
    layout.test.ts
    loading.test.ts
    state.test.ts
  e2e/
    alphabet.spec.ts
  visual/
    snapshots.spec.ts
PLAN.md
PROJECT.md
README.md
```

## Milestone Checklist

- [x] **M1 — Foundation**: Vite + TypeScript strict (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), ESLint/Prettier, Vitest/Playwright/Lighthouse CI, `LoadingScreen` with determinate progress, 8 s watchdog, and failure fallback path.
- [ ] **M2 — Scene and Camera**: WebGL2 renderer (`ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFShadowMap`), fog, page slab, seeded 2048×1280 paper texture, lighting rig with sinusoidal point-light drift, soft floor, camera rig with damping, clamps, pinch zoom, keyboard controls, and reset.
- [ ] **M3 — Letters**: Self-hosted OFL display serif `.woff2` (A–Z, 2.0 KB), WOFF2 decompression + `opentype.js` glyph extraction with geometric hole nesting, extrusion, bounding-box normalization (height 1.6, width ≤ 1.15), 13×2 deterministic layout (52 pillars), per-instance amber palette, raycast selection (single instance highlight), and pulsing `SelectionHalo`.
- [ ] **M4 — UI, Accessibility, Fallback**: Verbatim overlay copy and controls, visually hidden keyboard-navigable 26-letter grid, `aria-live="polite"`, `FallbackBook` for WebGL failure / `save-data`, and `prefers-reduced-motion` support.
- [ ] **M5 — Performance**: Bundle budgets, DPR caps (2 desktop / 1.5 mobile), adaptive quality downgrade (< 45 FPS for 3 s), `document.hidden` pause, zero render-loop allocations, recursive disposal, and HMR-safe teardown.
- [ ] **M6 — Quality**: Full Vitest unit suite, Playwright E2E + visual regression snapshots (1440×900 & 390×844), Lighthouse CI thresholds, and size-limit gates.
- [ ] **M7 — Ship**: Static hosting headers (`public/_headers`, `vercel.json`), GitHub Actions CI workflow, `README.md`, and `PROJECT.md`.
