import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';
import {
  type ArenaPlan,
  BASE_M,
  DOOR_M,
  type Point,
  type Side,
  sideLength,
  SIDES,
  WALL_M,
} from '@ah/products/lasertag/domain';
import {
  createStage,
  disposeObject,
  type SceneController,
  type SceneInit,
} from '@ah/three/engine';
import { OrbitControls } from './addons';

export interface ArenaSceneParams {
  readonly plan: ArenaPlan;
}

/** The view is about four units across, whatever the arena's size. */
const VIEW = 4;
const LOW_M = 1;
const PERSON_M = 1.75;

const paint = (color: string) =>
  new MeshStandardMaterial({ color, roughness: 0.85 });

/** Turns a plane laid along +x so it closes a side, seen from inside only. */
const FACING: Readonly<Record<Side, number>> = {
  n: 0,
  s: Math.PI,
  w: Math.PI / 2,
  e: -Math.PI / 2,
};

/** The fence between the ways out: start and length along each side. */
function fenceRuns(plan: ArenaPlan, side: Side): [number, number][] {
  const doors = plan.doors
    .filter((d) => d.side === side)
    .map((d) => d.at)
    .sort((a, b) => a - b);
  const runs: [number, number][] = [];
  let from = 0;
  for (const at of doors) {
    if (at > from) runs.push([from, at - from]);
    from = at + DOOR_M;
  }
  const whole = sideLength(plan, side);
  if (whole > from) runs.push([from, whole - from]);
  return runs;
}

/** A point on a side, so many metres from its west or north end. */
function onSide(plan: ArenaPlan, side: Side, along: number): Point {
  switch (side) {
    case 'n':
      return { x: along, y: 0 };
    case 's':
      return { x: along, y: plan.lengthM };
    case 'w':
      return { x: 0, y: along };
    case 'e':
      return { x: plan.widthM, y: along };
  }
}

/**
 * The arena in metres: x along the width, z along the length, y up. The
 * fence shows its inside only, so whoever turns the view sees over the near
 * side of it.
 */
function arena(plan: ArenaPlan): Group {
  const group = new Group();
  const add = (mesh: Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const { widthM: w, lengthM: l, wallM: high } = plan;
  const cloth = paint('#2b3440');
  const wall = paint('#5b6b7f');
  const tower = paint('#8593a5');
  const drum = paint('#d97706');
  const out = paint('#16a34a');
  const teams = { red: paint('#dc2626'), blue: paint('#2563eb') };

  add(
    new Mesh(new BoxGeometry(w, 0.05, l), paint('#9aa5b1')),
    w / 2,
    -0.03,
    l / 2,
  );

  for (const side of SIDES) {
    for (const [from, length] of fenceRuns(plan, side)) {
      const at = onSide(plan, side, from + length / 2);
      const run = add(
        new Mesh(new PlaneGeometry(length, high), cloth),
        at.x,
        high / 2,
        at.y,
      );
      run.rotation.y = FACING[side];
    }
  }
  for (const door of plan.doors) {
    const flat = door.side === 'n' || door.side === 's';
    for (const end of [0, DOOR_M]) {
      const at = onSide(plan, door.side, door.at + end);
      add(new Mesh(new BoxGeometry(0.1, high, 0.1), out), at.x, high / 2, at.y);
    }
    const at = onSide(plan, door.side, door.at + DOOR_M / 2);
    add(
      new Mesh(
        new BoxGeometry(flat ? DOOR_M : 0.1, 0.1, flat ? 0.1 : DOOR_M),
        out,
      ),
      at.x,
      high,
      at.y,
    );
  }

  for (const { kind, x, y, turn } of plan.pieces) {
    if (kind === 'wall') {
      const flat = turn === 'h';
      add(
        new Mesh(
          new BoxGeometry(flat ? WALL_M : 0.08, high, flat ? 0.08 : WALL_M),
          wall,
        ),
        x + (flat ? WALL_M / 2 : 0),
        high / 2,
        y + (flat ? 0 : WALL_M / 2),
      );
    } else if (kind === 'tower') {
      add(
        new Mesh(new BoxGeometry(1, high, 1), tower),
        x + 0.5,
        high / 2,
        y + 0.5,
      );
    } else {
      for (const dx of [0.25, 0.75]) {
        add(
          new Mesh(new CylinderGeometry(0.24, 0.24, LOW_M, 14), drum),
          x + dx,
          LOW_M / 2,
          y + 0.5,
        );
      }
    }
  }

  // Two people in each base: they give the size of everything else.
  for (const team of ['red', 'blue'] as const) {
    const at = plan[team];
    add(
      new Mesh(new BoxGeometry(BASE_M, 0.03, BASE_M), teams[team]),
      at.x + BASE_M / 2,
      0.015,
      at.y + BASE_M / 2,
    );
    for (const d of [0.6, 1.4]) {
      add(
        new Mesh(new CapsuleGeometry(0.2, PERSON_M - 0.4, 3, 10), teams[team]),
        at.x + d,
        PERSON_M / 2,
        at.y + d,
      );
    }
  }
  return group;
}

/** The drawing standing up: turn it, walk round it, look for hiding places. */
export async function createScene({
  canvas,
  tier,
  params,
}: SceneInit<ArenaSceneParams>): Promise<SceneController<ArenaSceneParams>> {
  const stage = createStage({ canvas, tier, fov: 38 });
  stage.scene.add(new HemisphereLight('#ffffff', '#6b7280', 2.4));
  const sun = new DirectionalLight('#ffffff', 1.8);
  sun.position.set(3, 6, 2);
  stage.scene.add(sun);

  let shown: Group | null = null;
  const build = (plan: ArenaPlan) => {
    if (shown) {
      stage.scene.remove(shown);
      disposeObject(shown);
    }
    shown = arena(plan);
    const scale = VIEW / Math.max(plan.widthM, plan.lengthM);
    shown.scale.setScalar(scale);
    shown.position.set(
      (-plan.widthM * scale) / 2,
      0,
      (-plan.lengthM * scale) / 2,
    );
    stage.scene.add(shown);
  };

  stage.camera.position.set(1.6, 3.4, 4.2);
  const controls = new OrbitControls(stage.camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 1;
  controls.maxDistance = 9;
  // Never from under the floor.
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.addEventListener('change', () => stage.requestRender());
  stage.track(controls);

  build(params.plan);
  controls.update();
  stage.renderNow();

  return {
    update(next) {
      build(next.plan);
      stage.requestRender();
    },
    dispose() {
      if (shown) {
        stage.scene.remove(shown);
        disposeObject(shown);
      }
      stage.dispose();
    },
  };
}
