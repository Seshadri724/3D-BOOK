import {
  BoxGeometry,
  CanvasTexture,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { COPY } from '../app/state';
import { disposeObject3D } from '../perf/dispose';

export const PAPER_TEXTURE_WIDTH = 2048;
export const PAPER_TEXTURE_HEIGHT = 1280;
export const PAPER_PRNG_SEED = 0x51a7_b00d;
export const MAX_ANISOTROPY = 8;

const SLAB_WIDTH = 24;
const SLAB_HEIGHT = 0.28;
const SLAB_DEPTH = 15;
const SLAB_Y = -0.16;
const SLAB_COLOR = 0x795332;

const PAPER_WIDTH = 23.6;
const PAPER_DEPTH = 14.6;
const PAPER_Y = 0.008;

const EDGE_OPACITY = 0.42;
const FLOOR_SIZE = 80;
const FLOOR_Y = -0.32;
const FLOOR_COLOR = 0x0b0d14;

/**
 * Deterministic 32-bit mulberry32 PRNG.
 * Guarantees pixel-identical procedural paper grain and pillar jitter across reloads.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): readonly string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    if (word === undefined) {
      continue;
    }
    const candidate = current.length === 0 ? word : `${current} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth || current.length === 0) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current.length > 0) {
    lines.push(current);
  }
  return lines;
}

export function buildPaperCanvas(seed: number = PAPER_PRNG_SEED): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAPER_TEXTURE_WIDTH;
  canvas.height = PAPER_TEXTURE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx === null) {
    throw new Error('Failed to acquire 2D canvas context for paper texture.');
  }

  const rand = mulberry32(seed);

  // Warm parchment base
  ctx.fillStyle = '#f6ead1';
  ctx.fillRect(0, 0, PAPER_TEXTURE_WIDTH, PAPER_TEXTURE_HEIGHT);

  // Deterministic gum-paper grain & soft fibers
  const grainCount = 18_000;
  for (let i = 0; i < grainCount; i += 1) {
    const x = rand() * PAPER_TEXTURE_WIDTH;
    const y = rand() * PAPER_TEXTURE_HEIGHT;
    const size = 1 + rand() * 2.4;
    const alpha = 0.015 + rand() * 0.04;
    ctx.fillStyle =
      rand() > 0.5
        ? `rgba(120, 86, 52, ${alpha.toFixed(4)})`
        : `rgba(255, 250, 238, ${alpha.toFixed(4)})`;
    ctx.fillRect(x, y, size, size);
  }

  // Subtle vignette at paper edges
  const grad = ctx.createRadialGradient(
    PAPER_TEXTURE_WIDTH * 0.5,
    PAPER_TEXTURE_HEIGHT * 0.5,
    PAPER_TEXTURE_HEIGHT * 0.25,
    PAPER_TEXTURE_WIDTH * 0.5,
    PAPER_TEXTURE_HEIGHT * 0.5,
    PAPER_TEXTURE_WIDTH * 0.62,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(92, 62, 34, 0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PAPER_TEXTURE_WIDTH, PAPER_TEXTURE_HEIGHT);

  // Double border rules
  ctx.strokeStyle = 'rgba(72, 48, 28, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 52, PAPER_TEXTURE_WIDTH - 112, PAPER_TEXTURE_HEIGHT - 104);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 68, PAPER_TEXTURE_WIDTH - 144, PAPER_TEXTURE_HEIGHT - 136);

  // Top & bottom margin notes
  ctx.fillStyle = 'rgba(72, 48, 28, 0.65)';
  ctx.font = '600 18px Georgia, "Times New Roman", serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(COPY.paperMarginTopLeft, 108, 96);
  ctx.textAlign = 'right';
  ctx.fillText(COPY.paperMarginTopRight, PAPER_TEXTURE_WIDTH - 108, 96);

  // Centered editorial title & subtitle
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(48, 32, 18, 0.88)';
  ctx.font = '700 50px Georgia, "Times New Roman", serif';
  ctx.fillText(COPY.paperTitle, PAPER_TEXTURE_WIDTH * 0.5, 138);

  ctx.fillStyle = 'rgba(84, 58, 36, 0.76)';
  ctx.font = 'italic 24px Georgia, "Times New Roman", serif';
  ctx.fillText(COPY.paperSub, PAPER_TEXTURE_WIDTH * 0.5, 202);

  // Decorative center rule
  ctx.strokeStyle = 'rgba(92, 62, 34, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAPER_TEXTURE_WIDTH * 0.5 - 220, 246);
  ctx.lineTo(PAPER_TEXTURE_WIDTH * 0.5 + 220, 246);
  ctx.stroke();

  // Two columns of prose (4 lines per column = 8 lines total)
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(58, 40, 24, 0.56)';
  ctx.font = '400 22px Georgia, "Times New Roman", serif';

  const columnWidth = 780;
  const leftColX = 148;
  const rightColX = PAPER_TEXTURE_WIDTH - 148 - columnWidth;
  const lineHeight = 34;
  const startY = 890;

  const leftEntries = COPY.paperProse.slice(0, 4);
  const rightEntries = COPY.paperProse.slice(4, 8);

  let leftY = startY;
  for (let i = 0; i < leftEntries.length; i += 1) {
    const entry = leftEntries[i];
    if (entry === undefined) {
      continue;
    }
    const wrapped = wrapLines(ctx, entry, columnWidth);
    for (let j = 0; j < wrapped.length; j += 1) {
      const line = wrapped[j];
      if (line !== undefined) {
        ctx.fillText(line, leftColX, leftY);
      }
      leftY += lineHeight;
    }
    leftY += 10;
  }

  let rightY = startY;
  for (let i = 0; i < rightEntries.length; i += 1) {
    const entry = rightEntries[i];
    if (entry === undefined) {
      continue;
    }
    const wrapped = wrapLines(ctx, entry, columnWidth);
    for (let j = 0; j < wrapped.length; j += 1) {
      const line = wrapped[j];
      if (line !== undefined) {
        ctx.fillText(line, rightColX, rightY);
      }
      rightY += lineHeight;
    }
    rightY += 10;
  }

  // Bottom folio
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(72, 48, 28, 0.65)';
  ctx.font = '600 20px Georgia, "Times New Roman", serif';
  ctx.fillText(COPY.paperMarginBottom, PAPER_TEXTURE_WIDTH * 0.5, PAPER_TEXTURE_HEIGHT - 108);

  return canvas;
}

export interface PageSlabController {
  readonly group: Group;
  readonly texture: CanvasTexture;
  dispose: () => void;
}

export function createPageSlab(maxRendererAnisotropy: number): PageSlabController {
  const group = new Group();
  group.name = 'PageSlab';

  const paperCanvas = buildPaperCanvas(PAPER_PRNG_SEED);
  const texture = new CanvasTexture(paperCanvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(MAX_ANISOTROPY, Math.max(1, maxRendererAnisotropy));
  texture.needsUpdate = true;

  // Slab body
  const slabGeo = new BoxGeometry(SLAB_WIDTH, SLAB_HEIGHT, SLAB_DEPTH);
  const slabMat = new MeshStandardMaterial({
    color: SLAB_COLOR,
    roughness: 0.88,
    metalness: 0.04,
  });
  const slabMesh = new Mesh(slabGeo, slabMat);
  slabMesh.position.set(0, SLAB_Y, 0);
  slabMesh.receiveShadow = true;
  slabMesh.castShadow = true;
  group.add(slabMesh);

  // Subtle edge lines at 42% opacity
  const edgesGeo = new EdgesGeometry(slabGeo);
  const edgesMat = new LineBasicMaterial({
    color: 0xf6ead1,
    transparent: true,
    opacity: EDGE_OPACITY,
  });
  const edges = new LineSegments(edgesGeo, edgesMat);
  edges.position.copy(slabMesh.position);
  group.add(edges);

  // Printed paper surface plane
  const paperGeo = new PlaneGeometry(PAPER_WIDTH, PAPER_DEPTH);
  const paperMat = new MeshStandardMaterial({
    map: texture,
    roughness: 0.92,
    metalness: 0.0,
  });
  const paperMesh = new Mesh(paperGeo, paperMat);
  paperMesh.rotation.x = -Math.PI * 0.5;
  paperMesh.position.set(0, PAPER_Y, 0);
  paperMesh.receiveShadow = true;
  group.add(paperMesh);

  // Soft dark floor
  const floorGeo = new PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE);
  const floorMat = new MeshStandardMaterial({
    color: FLOOR_COLOR,
    roughness: 0.96,
    metalness: 0.02,
  });
  const floorMesh = new Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI * 0.5;
  floorMesh.position.set(0, FLOOR_Y, 0);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  return {
    group,
    texture,
    dispose: () => {
      disposeObject3D(group);
    },
  };
}

export function disposePageSlab(controller: PageSlabController): void {
  controller.dispose();
}
