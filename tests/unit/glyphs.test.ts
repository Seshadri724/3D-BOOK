import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALPHABET } from '../../src/app/state';
import { parseFontBuffer } from '../../src/text/font';
import {
  createNormalizedGlyphGeometry,
  extractGlyphShapes,
  GLYPH_MAX_WIDTH,
  GLYPH_TARGET_HEIGHT,
} from '../../src/text/glyphs';

const FONT_PATH = resolve(process.cwd(), 'src/assets/fonts/noto-serif-display-az.woff2');

describe('Typography & glyph extrusion', () => {
  it('extracts valid counters (holes) for A, B, D, O, P, Q, R and 0 holes for I', async () => {
    const raw = readFileSync(FONT_PATH);
    const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const font = await parseFontBuffer(buffer);

    for (const letterWithHole of ['A', 'B', 'D', 'O', 'P', 'Q', 'R']) {
      const shapes = extractGlyphShapes(font, letterWithHole);
      const totalHoles = shapes.reduce((sum, s) => sum + s.holes.length, 0);
      expect(totalHoles, `Expected >= 1 hole for ${letterWithHole}`).toBeGreaterThanOrEqual(1);
    }

    const shapesI = extractGlyphShapes(font, 'I');
    const holesI = shapesI.reduce((sum, s) => sum + s.holes.length, 0);
    expect(holesI).toBe(0);
  });

  it('normalizes all 26 letters A–Z to height 1.6, width <= 1.15, centered on X/Z', async () => {
    const raw = readFileSync(FONT_PATH);
    const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const font = await parseFontBuffer(buffer);

    expect(ALPHABET).toHaveLength(26);

    for (const letter of ALPHABET) {
      const shapes = extractGlyphShapes(font, letter);
      const geometry = createNormalizedGlyphGeometry(shapes);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      expect(box).not.toBeNull();
      if (box !== null) {
        const height = box.max.y - box.min.y;
        const width = box.max.x - box.min.x;
        const centerX = (box.min.x + box.max.x) * 0.5;
        const centerZ = (box.min.z + box.max.z) * 0.5;

        expect(height).toBeCloseTo(GLYPH_TARGET_HEIGHT, 3);
        expect(width).toBeLessThanOrEqual(GLYPH_MAX_WIDTH + 1e-3);
        expect(Math.abs(centerX)).toBeLessThan(1e-3);
        expect(Math.abs(centerZ)).toBeLessThan(1e-3);
        expect(box.min.y).toBeCloseTo(0, 3);
      }
      geometry.dispose();
    }
  });
});
