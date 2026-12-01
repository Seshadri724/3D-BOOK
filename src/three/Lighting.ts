import { DirectionalLight, Group, HemisphereLight, PointLight } from 'three';
import { disposeObject3D } from '../perf/dispose';

const HEMI_SKY_COLOR = 0xbfd8ff;
const HEMI_GROUND_COLOR = 0x28160b;
const HEMI_INTENSITY = 2.1;

const KEY_COLOR = 0xffd6a0;
const KEY_INTENSITY = 4.2;

const RIM_COLOR = 0x789dff;
const RIM_INTENSITY = 1.8;

const WARM_POINT_COLOR = 0xff9a55;
const WARM_POINT_BASE_INTENSITY = 26;
const WARM_POINT_DISTANCE = 20;
const WARM_POINT_DECAY = 2;

const COOL_POINT_COLOR = 0x6ea8ff;
const COOL_POINT_BASE_INTENSITY = 18;
const COOL_POINT_DISTANCE = 18;
const COOL_POINT_DECAY = 2;

const SHADOW_BOUNDS = 15;
const WARM_DRIFT_AMPLITUDE = 1.6;
const COOL_DRIFT_AMPLITUDE = 1.2;

export interface LightingController {
  readonly group: Group;
  readonly keyLight: DirectionalLight;
  update: (elapsedSec: number, reducedMotion: boolean) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

export function createLighting(shadowMapSize: number): LightingController {
  const group = new Group();
  group.name = 'LightingRig';

  const hemi = new HemisphereLight(HEMI_SKY_COLOR, HEMI_GROUND_COLOR, HEMI_INTENSITY);
  group.add(hemi);

  const keyLight = new DirectionalLight(KEY_COLOR, KEY_INTENSITY);
  keyLight.position.set(11, 18, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 48;
  keyLight.shadow.camera.left = -SHADOW_BOUNDS;
  keyLight.shadow.camera.right = SHADOW_BOUNDS;
  keyLight.shadow.camera.top = SHADOW_BOUNDS;
  keyLight.shadow.camera.bottom = -SHADOW_BOUNDS;
  keyLight.shadow.bias = -0.0004;
  group.add(keyLight);

  const rimLight = new DirectionalLight(RIM_COLOR, RIM_INTENSITY);
  rimLight.position.set(-12, 10, -11);
  group.add(rimLight);

  const warmPoint = new PointLight(
    WARM_POINT_COLOR,
    WARM_POINT_BASE_INTENSITY,
    WARM_POINT_DISTANCE,
    WARM_POINT_DECAY,
  );
  warmPoint.position.set(6.5, 5.2, 4.2);
  group.add(warmPoint);

  const coolPoint = new PointLight(
    COOL_POINT_COLOR,
    COOL_POINT_BASE_INTENSITY,
    COOL_POINT_DISTANCE,
    COOL_POINT_DECAY,
  );
  coolPoint.position.set(-7.5, 4.8, -4.6);
  group.add(coolPoint);

  return {
    group,
    keyLight,
    update: (elapsedSec: number, reducedMotion: boolean) => {
      if (reducedMotion) {
        warmPoint.intensity = WARM_POINT_BASE_INTENSITY;
        coolPoint.intensity = COOL_POINT_BASE_INTENSITY;
        return;
      }
      warmPoint.intensity =
        WARM_POINT_BASE_INTENSITY + Math.sin(elapsedSec * 0.7) * WARM_DRIFT_AMPLITUDE;
      coolPoint.intensity =
        COOL_POINT_BASE_INTENSITY + Math.cos(elapsedSec * 0.55 + 1.1) * COOL_DRIFT_AMPLITUDE;
    },
    setShadowsEnabled: (enabled: boolean) => {
      keyLight.castShadow = enabled;
    },
    dispose: () => {
      disposeObject3D(group);
    },
  };
}

export function disposeLighting(controller: LightingController): void {
  controller.dispose();
}
