import {
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Vector3,
} from 'three';
import {
  BAYS,
  placement,
  SHELL_COLORS,
  SHELL_PARTS,
  type ShellPartId,
  type ShellSizes,
} from '@ah/products/lasertag/domain/gear';
import {
  createStage,
  disposeObject,
  type SceneController,
  type SceneInit,
} from '@ah/three/engine';
import { OrbitControls } from './addons';
import { partMesh } from './shell-geometry';

export interface ShellSceneParams {
  readonly sizes: ShellSizes;
  /** From 0 (closed) to 1 (its parts apart, to look inside). */
  readonly spread: number;
  /** A model from a file, shown instead of the shell. */
  readonly model: Object3D | null;
}

/** Scene units per millimetre. */
const SCALE = 0.01;
/** Where each part goes when the shell is opened up, in millimetres. */
const APART: Readonly<Partial<Record<ShellPartId, readonly number[]>>> = {
  left: [0, 0, -60],
  right: [0, 0, 60],
  'lens-tube': [70, 0, 0],
  'led-cap': [15, 0, 0],
  trigger: [18, 0, 0],
};

/** How much further the camera stands once the shell is fully open. */
const STEP_BACK = 0.5;

/** Stand-ins for what must fit inside, to see the room they take. */
function insides(s: ShellSizes): Group {
  const group = new Group();
  const box = (
    bay: (typeof BAYS)[keyof typeof BAYS],
    y: number,
    color: string,
  ) => {
    const mesh = new Mesh(
      new BoxGeometry(bay.length, bay.height, bay.depth),
      new MeshStandardMaterial({ color, roughness: 0.6 }),
    );
    mesh.position.set(
      s.wallMm + 2 + bay.length / 2,
      y + bay.height / 2,
      s.thicknessMm / 2,
    );
    group.add(mesh);
  };
  const floor = s.wallMm + 0.5;
  box(BAYS.battery, floor, '#3b82f6');
  box(BAYS.board, floor + BAYS.battery.height + 1, '#15803d');
  return group;
}

/** The shell in the studio: turn it, open it up, or look at a model. */
export async function createScene({
  canvas,
  tier,
  params,
}: SceneInit<ShellSceneParams>): Promise<SceneController<ShellSceneParams>> {
  const stage = createStage({ canvas, tier, fov: 32 });
  stage.scene.add(new HemisphereLight('#ffffff', '#8a8f98', 2.2));
  for (const [x, y, z, power] of [
    [3, 5, 4, 2.4],
    [-4, 2, -3, 1.2],
  ]) {
    const light = new DirectionalLight('#ffffff', power);
    light.position.set(x, y, z);
    stage.scene.add(light);
  }

  const holder = new Group();
  stage.scene.add(holder);
  let parts = new Map<ShellPartId, Group>();
  let shown: ShellSceneParams | null = null;
  let stepped = 1;

  const clear = () => {
    // A model belongs to the page: it may show it again.
    if (shown?.model) holder.remove(shown.model);
    for (const child of [...holder.children]) {
      holder.remove(child);
      disposeObject(child);
    }
    parts = new Map();
  };

  const centre = (what: Object3D, scale: number) => {
    holder.scale.setScalar(scale);
    holder.position.set(0, 0, 0);
    holder.updateMatrixWorld(true);
    const middle = new Box3().setFromObject(what).getCenter(new Vector3());
    holder.position.copy(middle).negate();
  };

  const build = (next: ShellSceneParams) => {
    clear();
    if (next.model) {
      holder.scale.setScalar(1);
      holder.position.set(0, 0, 0);
      holder.add(next.model);
      holder.updateMatrixWorld(true);
      const size = new Box3().setFromObject(next.model).getSize(new Vector3());
      // Any unit: a file in metres or millimetres fills the view the same.
      centre(next.model, 2.2 / Math.max(size.x, size.y, size.z, 1e-6));
      return;
    }
    const material = new MeshStandardMaterial({
      color: new Color(SHELL_COLORS[next.sizes.color]),
      roughness: 0.55,
    });
    const shell = new Group();
    for (const part of SHELL_PARTS) {
      const at = placement(next.sizes, part);
      if (!at) continue;
      const placed = partMesh(next.sizes, part, material);
      placed.applyMatrix4(new Matrix4().fromArray([...at]));
      const slider = new Group();
      slider.add(placed);
      parts.set(part, slider);
      shell.add(slider);
    }
    shell.add(insides(next.sizes));
    holder.add(shell);
    centre(shell, SCALE);
  };

  const open = (spread: number) => {
    for (const [part, group] of parts) {
      const [x, y, z] = APART[part] ?? [0, 0, 0];
      group.position.set(x * spread, y * spread, z * spread);
    }
  };

  /** Opened, the shell is longer: keep all of it in view, at their zoom. */
  const follow = (spread: number) => {
    const shell = holder.children[0];
    if (shell) centre(shell, SCALE);
    const back = 1 + spread * STEP_BACK;
    stage.camera.position.multiplyScalar(back / stepped);
    stepped = back;
  };

  const update = (next: ShellSceneParams) => {
    if (next.sizes !== shown?.sizes || next.model !== shown?.model) {
      build(next);
    }
    open(next.spread);
    if (!next.model) follow(next.spread);
    shown = next;
    controls.update();
    stage.requestRender();
  };

  stage.camera.position.set(2.2, 1.3, 3.6);
  const controls = new OrbitControls(stage.camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 2;
  controls.maxDistance = 9;
  controls.addEventListener('change', () => stage.requestRender());
  stage.track(controls);

  update(params);
  controls.update();
  stage.renderNow();

  return {
    update,
    dispose() {
      clear();
      stage.dispose();
    },
  };
}
