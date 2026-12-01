# PROJECT.md — The Alphabet · Engineering Notes & Decisions

## Pinned Runtime Dependencies (with justifications)

| Package         | Version   | Justification                                                                                                                                                           |
| --------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `three`         | `0.187.0` | Core WebGL2 3D rendering engine (tree-shaken named imports only; r187).                                                                                                 |
| `opentype.js`   | `2.0.0`   | Extracts real vector glyph outlines and counters from the self-hosted font.                                                                                             |
| `woff2-encoder` | `2.0.0`   | Decompresses the self-hosted `.woff2` subset (`woff2-encoder/decompress` entry only) into SFNT bytes for `opentype.js`, which does not bundle Brotli decoding natively. |

## Architecture & Engineering Decisions

1. **Three.js r187 API Alignment**:
   - Uses `renderer.outputColorSpace = SRGBColorSpace` and `texture.colorSpace = SRGBColorSpace` (no legacy `outputEncoding` / `sRGBEncoding`).
   - Uses `PCFShadowMap` (r186 removed `PCFSoftShadowMap`).
   - Uses `performance.now()` delta timing in `SceneManager` (r183 deprecated `THREE.Clock`).
2. **Self-Hosted Display Serif Font (2.00 KB)**:
   - Bundled `src/assets/fonts/noto-serif-display-az.woff2` (OFL 1.1, subsetted to A–Z via `fontTools.subset` at 2.00 KB — well under the 80 KB ceiling) alongside `src/assets/fonts/OFL.txt`.
   - To substitute _Playfair Display_, _Fraunces_, or _DM Serif Display_, subset the desired `.ttf`/`.otf` to `A-Z` as `.woff2`, drop it into `src/assets/fonts/`, update the import in `src/text/font.ts`, and replace `OFL.txt`.
3. **Geometric Hole Extraction (`src/text/glyphs.ts`)**:
   - Instead of relying on font-specific winding conventions (TrueType CW outer vs. PostScript CFF CCW outer), contours are sorted by descending area and classified by ray-casting point-in-polygon nesting depth (even = outer `THREE.Shape`, odd = counter pushed onto `parentShape.holes`).
   - Verified contour counts on the bundled font: A (2), B (3), D (2), O (2), P (2), Q (2), R (2), I (1).
4. **52-Pillar Layout Reconciliation (`src/three/LetterField.ts`)**:
   - Satisfies both constraints simultaneously: 13 evenly spaced columns from `x = -7.6` to `+7.6` AND 2 instances per letter A–Z (52 unique pillars total, 26 `InstancedMesh` with 2 instances each).
   - Two editorial bands centered at `z = -2.8` and `z = +2.8`, each split into two sub-ranks (`±1.25`) holding A–M and N–Z.
5. **Per-Instance Selection**:
   - Clicking a pillar highlights **only** that specific `(letter, instanceId)` via `InstancedMesh.setColorAt(instanceId, 0xff8c3d)` + `SelectionHalo` at `y = 0.025`, never mutating shared material emissive properties.
6. **Prototype Prose Preserved Verbatim**:
   - All 8 prose lines from `BOOK.html` are preserved verbatim in `src/app/state.ts` and rendered in two columns on the seeded 2048×1280 procedural paper canvas with real UTF-8 em dashes (`—`) and middots (`·`).
7. **Zero Render-Loop Allocations & Clean Teardown**:
   - `CameraRig`, `LetterField`, and `AdaptiveQualityMonitor` reuse pre-allocated `Vector3`, `Spherical`, `Matrix4`, `Quaternion`, `Color`, and `Raycaster` instances.
   - Every `create*` factory has a matching `dispose*` helper; `import.meta.hot.dispose` cleans up geometries, materials, textures, listeners, and the WebGL renderer across HMR reloads.
