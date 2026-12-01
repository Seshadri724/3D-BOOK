import { parse } from 'opentype.js';
import type { Font } from 'opentype.js';
import decompressWoff2 from 'woff2-encoder/decompress';
import fontAssetUrl from '../assets/fonts/noto-serif-display-az.woff2?url';

const WOFF2_SIGNATURE = 0x774f4632; // 'wOF2'

function isWoff2Buffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) {
    return false;
  }
  const view = new DataView(buffer);
  return view.getUint32(0, false) === WOFF2_SIGNATURE;
}

export async function parseFontBuffer(rawBuffer: ArrayBuffer): Promise<Font> {
  let sfntBuffer: ArrayBuffer;
  if (isWoff2Buffer(rawBuffer)) {
    const decompressed = await decompressWoff2(new Uint8Array(rawBuffer));
    sfntBuffer = decompressed.buffer.slice(
      decompressed.byteOffset,
      decompressed.byteOffset + decompressed.byteLength,
    );
  } else {
    sfntBuffer = rawBuffer;
  }

  // @types/opentype.js types parse() against `any`; the ESM build exports it by name.
  const font = parse(sfntBuffer);
  if (font.numGlyphs <= 0) {
    throw new Error('Parsed font contains no glyphs.');
  }
  return font;
}

export async function loadAlphabetFont(url: string = fontAssetUrl): Promise<Font> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch bundled font (${String(response.status)}).`);
  }
  const buffer = await response.arrayBuffer();
  return parseFontBuffer(buffer);
}
