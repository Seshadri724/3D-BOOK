import { ExtrudeGeometry, Path, Shape, ShapeUtils } from 'three';
import type { Vector2 } from 'three';
import type { Font, PathCommand } from 'opentype.js';

export const GLYPH_TARGET_HEIGHT = 1.6;
export const GLYPH_MAX_WIDTH = 1.15;
export const GLYPH_EXTRUDE_DEPTH = 1;
export const GLYPH_BEVEL_SEGMENTS = 2;
export const GLYPH_BEVEL_SIZE = 0.035;
export const GLYPH_BEVEL_THICKNESS = 0.045;
export const GLYPH_CURVE_SEGMENTS = 8;

const PATH_SAMPLE_DIVISIONS = 14;
const FONT_SAMPLE_SIZE = 1000;

interface ContourRecord {
  readonly path: Path;
  readonly points: Vector2[];
  readonly absArea: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Ray-casting point-in-polygon check used to determine contour nesting depth
 * independently of TrueType (CW outer) vs CFF (CCW outer) winding rules.
 */
function isPointInsidePolygon(point: Vector2, polygon: readonly Vector2[]): boolean {
  let inside = false;
  const n = polygon.length;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const pi = polygon[i];
    const pj = polygon[j];
    if (pi === undefined || pj === undefined) {
      continue;
    }
    const intersects =
      pi.y > point.y !== pj.y > point.y &&
      point.x < ((pj.x - pi.x) * (point.y - pi.y)) / (pj.y - pi.y) + pi.x;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

function buildContoursFromCommands(commands: readonly PathCommand[]): ContourRecord[] {
  const contours: ContourRecord[] = [];
  let current: Path | null = null;

  const finalizeCurrent = (): void => {
    if (current === null || current.curves.length === 0) {
      current = null;
      return;
    }
    const points = current.getPoints(PATH_SAMPLE_DIVISIONS);
    if (points.length >= 3) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const absArea = Math.abs(ShapeUtils.area(points));
      if (absArea > 1e-4) {
        contours.push({
          path: current,
          points,
          absArea,
          minX,
          maxX,
          minY,
          maxY,
        });
      }
    }
    current = null;
  };

  for (const cmd of commands) {
    switch (cmd.type) {
      case 'M':
        finalizeCurrent();
        current = new Path();
        // Flip Y from SVG screen-down coordinates into Three.js Y-up space.
        current.moveTo(cmd.x, -cmd.y);
        break;
      case 'L':
        current?.lineTo(cmd.x, -cmd.y);
        break;
      case 'Q':
        current?.quadraticCurveTo(cmd.x1, -cmd.y1, cmd.x, -cmd.y);
        break;
      case 'C':
        current?.bezierCurveTo(cmd.x1, -cmd.y1, cmd.x2, -cmd.y2, cmd.x, -cmd.y);
        break;
      case 'Z':
        current?.closePath();
        finalizeCurrent();
        break;
      default:
        break;
    }
  }
  finalizeCurrent();
  return contours;
}

/**
 * Extracts closed THREE.Shape contours with explicit holes (counters) for a single glyph.
 * Even containment depth = outer solid shape; odd containment depth = counter hole.
 */
export function extractGlyphShapesFromCommands(commands: readonly PathCommand[]): Shape[] {
  const contours = buildContoursFromCommands(commands);
  // Sort largest-area contours first so enclosing outer paths always precede inner holes.
  contours.sort((a, b) => b.absArea - a.absArea);

  const outerIndices: number[] = [];
  const shapesByContourIndex = new Map<number, Shape>();

  for (let i = 0; i < contours.length; i += 1) {
    const candidate = contours[i];
    if (candidate === undefined) {
      continue;
    }
    const probe = candidate.points[0];
    if (probe === undefined) {
      continue;
    }

    let depth = 0;
    let nearestOuterIndex = -1;

    for (let j = 0; j < i; j += 1) {
      const parent = contours[j];
      if (parent === undefined) {
        continue;
      }
      if (
        probe.x < parent.minX ||
        probe.x > parent.maxX ||
        probe.y < parent.minY ||
        probe.y > parent.maxY
      ) {
        continue;
      }
      if (isPointInsidePolygon(probe, parent.points)) {
        depth += 1;
        if (shapesByContourIndex.has(j)) {
          nearestOuterIndex = j;
        }
      }
    }

    if (depth % 2 === 0) {
      const shape = new Shape();
      shape.curves = [...candidate.path.curves];
      shape.currentPoint.copy(candidate.path.currentPoint);
      shapesByContourIndex.set(i, shape);
      outerIndices.push(i);
    } else if (nearestOuterIndex !== -1) {
      const parentShape = shapesByContourIndex.get(nearestOuterIndex);
      if (parentShape !== undefined) {
        parentShape.holes.push(candidate.path);
      }
    }
  }

  const shapes: Shape[] = [];
  for (const idx of outerIndices) {
    const shape = shapesByContourIndex.get(idx);
    if (shape !== undefined) {
      shapes.push(shape);
    }
  }
  return shapes;
}

export function extractGlyphShapes(font: Font, letter: string): Shape[] {
  const glyph = font.charToGlyph(letter);
  const path = glyph.getPath(0, 0, FONT_SAMPLE_SIZE);
  const shapes = extractGlyphShapesFromCommands(path.commands);
  if (shapes.length === 0) {
    throw new Error(`No renderable outline extracted for letter "${letter}".`);
  }
  return shapes;
}

/**
 * Extrudes real font shapes into a normalized 3D pillar geometry:
 * - height = 1.6 units, width <= 1.15 units (uniform XY scale)
 * - centered on X and Z with base resting cleanly on the page surface.
 */
export function createNormalizedGlyphGeometry(shapes: readonly Shape[]): ExtrudeGeometry {
  const geometry = new ExtrudeGeometry([...shapes], {
    depth: GLYPH_EXTRUDE_DEPTH,
    bevelEnabled: true,
    bevelSegments: GLYPH_BEVEL_SEGMENTS,
    bevelSize: GLYPH_BEVEL_SIZE,
    bevelThickness: GLYPH_BEVEL_THICKNESS,
    curveSegments: GLYPH_CURVE_SEGMENTS,
  });

  // Base centering offset matching the spec's (0, -0.05, -0.5) baseline.
  geometry.translate(0, -0.05, -0.5);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (box === null) {
    throw new Error('Failed to compute bounding box for extruded glyph.');
  }

  const rawWidth = Math.max(1e-4, box.max.x - box.min.x);
  const rawHeight = Math.max(1e-4, box.max.y - box.min.y);
  const rawDepth = Math.max(1e-4, box.max.z - box.min.z);

  const scaleY = GLYPH_TARGET_HEIGHT / rawHeight;
  const scaledWidth = rawWidth * scaleY;
  const scaleX = scaledWidth > GLYPH_MAX_WIDTH ? GLYPH_MAX_WIDTH / rawWidth : scaleY;
  const targetDepth = 0.42;
  const scaleZ = targetDepth / rawDepth;

  const centerX = (box.min.x + box.max.x) * 0.5;
  const centerZ = (box.min.z + box.max.z) * 0.5;

  // Center X/Z, sit bottom flush at y = 0, then apply normalized scale.
  geometry.translate(-centerX, -box.min.y, -centerZ);
  geometry.scale(scaleX, scaleY, scaleZ);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return geometry;
}
