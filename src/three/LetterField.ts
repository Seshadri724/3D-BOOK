import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Raycaster,
  Vector2,
  Vector3,
} from 'three';
import type { Camera } from 'three';
import type { Font } from 'opentype.js';
import { ALPHABET } from '../app/state';
import { disposeObject3D } from '../perf/dispose';
import { createNormalizedGlyphGeometry, extractGlyphShapes } from '../text/glyphs';
import { mulberry32 } from './PageSlab';

export const LAYOUT_COLUMNS = 13;
export const LAYOUT_MIN_X = -7.6;
export const LAYOUT_MAX_X = 7.6;
export const LAYOUT_ROW_Z_NORTH = -2.8;
export const LAYOUT_ROW_Z_SOUTH = 2.8;
export const LAYOUT_SUBROW_OFFSET = 1.25;
export const LAYOUT_PRNG_SEED = 0x26_a1fa_be;
export const TOTAL_PILLARS = 52;

const PILLAR_PALETTE: readonly number[] = [0xd88a4b, 0xe3b06b, 0xf0c487];
export const SELECTED_PILLAR_COLOR = 0xff8c3d;

export interface PillarPlacement {
  readonly letter: string;
  readonly instanceId: number;
  readonly band: 0 | 1;
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly widthScale: number;
  readonly baseColorHex: number;
}

/**
 * Generates 52 deterministic, unique pillar positions:
 * - Two bands centered at z = -2.8 and z = +2.8 (26 letters each, 2 instances per letter)
 * - 13 columns evenly spaced from x = -7.6 to +7.6, split into two sub-ranks per band
 * - Deterministic jitter (±0.04 rad Y-rotation, ±0.01 width scale) from mulberry32.
 */
export function computeLetterLayout(seed: number = LAYOUT_PRNG_SEED): PillarPlacement[] {
  const rand = mulberry32(seed);
  const placements: PillarPlacement[] = [];
  const stepX = (LAYOUT_MAX_X - LAYOUT_MIN_X) / (LAYOUT_COLUMNS - 1);
  const bandCenters: readonly [number, number] = [LAYOUT_ROW_Z_NORTH, LAYOUT_ROW_Z_SOUTH];

  for (let band = 0; band < 2; band += 1) {
    const bandZ = bandCenters[band] ?? 0;
    for (let letterIdx = 0; letterIdx < ALPHABET.length; letterIdx += 1) {
      const letter = ALPHABET[letterIdx];
      if (letter === undefined) {
        continue;
      }
      const subRow = Math.floor(letterIdx / LAYOUT_COLUMNS); // 0 for A-M, 1 for N-Z
      const col = letterIdx % LAYOUT_COLUMNS;
      const x = LAYOUT_MIN_X + col * stepX;
      const z = bandZ + (subRow === 0 ? -LAYOUT_SUBROW_OFFSET : LAYOUT_SUBROW_OFFSET);

      const rotationY = (rand() * 2 - 1) * 0.04;
      const widthScale = 1 + (rand() * 2 - 1) * 0.01;
      const colorIdx = (letterIdx + band) % PILLAR_PALETTE.length;
      const baseColorHex = PILLAR_PALETTE[colorIdx] ?? 0xe3b06b;

      placements.push({
        letter,
        instanceId: band,
        band: band as 0 | 1,
        x,
        z,
        rotationY,
        widthScale,
        baseColorHex,
      });
    }
  }

  return placements;
}

export interface PickResult {
  readonly letter: string;
  readonly instanceId: number;
  readonly x: number;
  readonly z: number;
}

export interface LetterFieldController {
  readonly group: Group;
  readonly placements: readonly PillarPlacement[];
  pick: (ndcX: number, ndcY: number, camera: Camera) => PickResult | null;
  highlightInstance: (letter: string, instanceId: number) => PickResult | null;
  clearHighlight: () => void;
  getPlacement: (letter: string, instanceId?: number) => PillarPlacement | null;
  dispose: () => void;
}

export function createLetterField(font: Font): LetterFieldController {
  const group = new Group();
  group.name = 'LetterField';

  const placements = computeLetterLayout(LAYOUT_PRNG_SEED);
  const meshes: InstancedMesh[] = [];
  const meshByLetter = new Map<string, InstancedMesh>();
  const placementMap = new Map<string, PillarPlacement>();

  // Pre-allocated scratch helpers (never allocated during interaction/render).
  const scratchMatrix = new Matrix4();
  const scratchPos = new Vector3();
  const scratchQuat = new Quaternion();
  const scratchScale = new Vector3();
  const scratchUp = new Vector3(0, 1, 0);
  const scratchColor = new Color();
  const highlightColor = new Color(SELECTED_PILLAR_COLOR);
  const raycaster = new Raycaster();
  const pointerNdc = new Vector2();

  // Shared PBR material; per-instance tinting is driven solely by InstancedMesh.instanceColor.
  const sharedMaterial = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.18,
  });

  for (const letter of ALPHABET) {
    const shapes = extractGlyphShapes(font, letter);
    const geometry = createNormalizedGlyphGeometry(shapes);
    const instanced = new InstancedMesh(geometry, sharedMaterial, 2);
    instanced.name = `Pillar_${letter}`;
    instanced.userData = { letter };
    instanced.castShadow = true;
    instanced.receiveShadow = true;

    const letterPlacements = placements.filter((p) => p.letter === letter);
    for (const p of letterPlacements) {
      scratchPos.set(p.x, 0.008, p.z);
      scratchQuat.setFromAxisAngle(scratchUp, p.rotationY);
      scratchScale.set(p.widthScale, 1, 1);
      scratchMatrix.compose(scratchPos, scratchQuat, scratchScale);
      instanced.setMatrixAt(p.instanceId, scratchMatrix);

      scratchColor.setHex(p.baseColorHex);
      instanced.setColorAt(p.instanceId, scratchColor);
      placementMap.set(`${p.letter}:${String(p.instanceId)}`, p);
    }

    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor !== null) {
      instanced.instanceColor.needsUpdate = true;
    }
    instanced.computeBoundingSphere();

    meshes.push(instanced);
    meshByLetter.set(letter, instanced);
    group.add(instanced);
  }

  let activeHighlight: { letter: string; instanceId: number } | null = null;

  const restoreActive = (): void => {
    if (activeHighlight === null) {
      return;
    }
    const prevMesh = meshByLetter.get(activeHighlight.letter);
    const prevPlacement = placementMap.get(
      `${activeHighlight.letter}:${String(activeHighlight.instanceId)}`,
    );
    if (prevMesh !== undefined && prevPlacement !== undefined) {
      scratchColor.setHex(prevPlacement.baseColorHex);
      prevMesh.setColorAt(activeHighlight.instanceId, scratchColor);
      if (prevMesh.instanceColor !== null) {
        prevMesh.instanceColor.needsUpdate = true;
      }
    }
    activeHighlight = null;
  };

  return {
    group,
    placements,
    pick: (ndcX: number, ndcY: number, camera: Camera): PickResult | null => {
      pointerNdc.set(ndcX, ndcY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(meshes, false);
      const first = hits[0];
      if (first === undefined || first.instanceId === undefined) {
        return null;
      }
      const letter = (first.object.userData as { letter?: string }).letter;
      if (letter === undefined) {
        return null;
      }
      const placement = placementMap.get(`${letter}:${String(first.instanceId)}`);
      if (placement === undefined) {
        return null;
      }
      return {
        letter: placement.letter,
        instanceId: placement.instanceId,
        x: placement.x,
        z: placement.z,
      };
    },
    highlightInstance: (letter: string, instanceId: number): PickResult | null => {
      restoreActive();
      const mesh = meshByLetter.get(letter);
      const placement = placementMap.get(`${letter}:${String(instanceId)}`);
      if (mesh === undefined || placement === undefined) {
        return null;
      }
      mesh.setColorAt(instanceId, highlightColor);
      if (mesh.instanceColor !== null) {
        mesh.instanceColor.needsUpdate = true;
      }
      activeHighlight = { letter, instanceId };
      return {
        letter: placement.letter,
        instanceId: placement.instanceId,
        x: placement.x,
        z: placement.z,
      };
    },
    clearHighlight: restoreActive,
    getPlacement: (letter: string, instanceId: number = 0): PillarPlacement | null => {
      return placementMap.get(`${letter}:${String(instanceId)}`) ?? null;
    },
    dispose: () => {
      disposeObject3D(group);
      meshByLetter.clear();
      placementMap.clear();
    },
  };
}

export function disposeLetterField(controller: LetterFieldController): void {
  controller.dispose();
}
