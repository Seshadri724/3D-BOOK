import type { Material, Object3D, Texture, WebGLRenderer } from 'three';

interface DisposableGeometry {
  dispose: () => void;
}

interface MeshLike extends Object3D {
  geometry?: DisposableGeometry;
  material?: Material | Material[];
}

function isTexture(value: unknown): value is Texture {
  return (
    typeof value === 'object' &&
    value !== null &&
    'isTexture' in value &&
    (value as { isTexture?: unknown }).isTexture === true
  );
}

export function disposeMaterial(material: Material): void {
  for (const value of Object.values(material)) {
    if (isTexture(value)) {
      value.dispose();
    }
  }
  material.dispose();
}

export function disposeObject3D(root: Object3D): void {
  root.traverse((obj: Object3D) => {
    const candidate = obj as MeshLike;
    if (candidate.geometry !== undefined) {
      candidate.geometry.dispose();
    }
    if (candidate.material !== undefined) {
      if (Array.isArray(candidate.material)) {
        for (const mat of candidate.material) {
          disposeMaterial(mat);
        }
      } else {
        disposeMaterial(candidate.material);
      }
    }
  });
}

export function disposeRenderer(renderer: WebGLRenderer): void {
  renderer.renderLists.dispose();
  renderer.dispose();
  if (renderer.domElement.parentElement !== null) {
    renderer.domElement.parentElement.removeChild(renderer.domElement);
  }
}
