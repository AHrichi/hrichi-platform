import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  TorusGeometry,
  Vector3,
} from 'three';
import type { SceneController, SceneInit } from '@ah/three/engine';
import { createStage, disposeObject } from '@ah/three/engine';
import type {
  ActorFrame,
  DriveFrame,
  Vehicle,
  World,
} from '@ah/products/code-route/domain';
import type { CameraView } from '../../state/progress-store';
import { inScene, Merged } from './mesh-kit';
import { CAR_PAINTS, PAINT } from './palette';
import { trafficLook, vehicleMesh, type VehicleParts } from './vehicle-mesh';
import { worldMesh } from './world-mesh';

export interface DriveSceneParams {
  readonly world: World;
  readonly vehicle: Vehicle;
  readonly view: CameraView;
  /** Read at each picture: the drive runs outside the scene. */
  readonly frame: () => DriveFrame;
  /** Where the driver looks: 1 is left, -1 is right, 0 or none ahead. */
  readonly look?: () => number;
  /** No sway and no rain streaks. */
  readonly calm: boolean;
}

/** Far enough to see down a side road from its line. */
const LOOK = 1.2;

const SKY = { dry: '#bfe0f2', wet: '#a9b3bc' } as const;

export async function createScene({
  canvas,
  tier,
  params: first,
}: SceneInit<DriveSceneParams>): Promise<SceneController<DriveSceneParams>> {
  const stage = createStage({ canvas, tier, fov: 58 });
  const { scene, camera, renderer } = stage;
  camera.near = 0.08;
  camera.far = 420;

  const sky = new HemisphereLight('#ffffff', '#b3a581', 1.9);
  const sun = new DirectionalLight('#fff3da', 2.3);
  scene.add(sky, sun, sun.target);
  if (tier === 'high') {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    const box = sun.shadow.camera;
    box.left = box.bottom = -38;
    box.right = box.top = 38;
    box.near = 1;
    box.far = 140;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
  }

  let params = first;
  let shown = build(first);
  /** How far the head is turned, in radians. */
  let head = 0;
  let ease: { x: number; y: number; heading: number } | null = null;

  function build(from: DriveSceneParams) {
    const { world, vehicle } = from;
    const root = new Group();
    const land = worldMesh(world);
    const colour = vehicle.old
      ? (
          {
            'old-city': '#d9c58b',
            'old-saloon': '#7d9aa8',
            'old-pickup': '#a5563f',
            'old-van': '#c9c9bd',
          } as Record<string, string>
        )[vehicle.id]
      : {
          city: '#e0a32e',
          hatch: '#2f6fb3',
          saloon: '#d9d9d4',
          suv: '#3c8a5b',
          electric: '#f3f3ef',
          louage: '#fbfbf7',
          pickup: '#c23b34',
          van: '#f3f3ef',
          lorry: '#2f6fb3',
        }[vehicle.id as 'city'];
    const middle = vehicle.length / 2 - vehicle.rearOverhang;
    const own = vehicleMesh({
      shape: vehicle.shape,
      length: vehicle.length,
      width: vehicle.width,
      height: vehicle.height,
      mirror: vehicle.mirror,
      wheelRadius: vehicle.wheelRadius,
      frontAxle: vehicle.wheelbase - middle,
      rearAxle: -middle,
      colour: colour ?? CAR_PAINTS[1],
      old: vehicle.old,
    });
    own.group.position.x = middle;
    const cabin = cockpit(vehicle, colour ?? CAR_PAINTS[1]);
    const car = new Group();
    car.rotation.order = 'YZX';
    car.add(own.group, cabin.group);
    root.add(land.group, car);
    const rain =
      world.wet && !from.calm && tier === 'high' ? raindrops() : null;
    if (rain) root.add(rain);
    const tint = new Color(world.wet ? SKY.wet : SKY.dry);
    scene.background = tint;
    scene.fog = new Fog(tint, world.wet ? 45 : 110, world.wet ? 210 : 380);
    sun.intensity = world.wet ? 0.9 : 2.3;
    scene.add(root);
    return {
      root,
      land,
      own,
      cabin,
      car,
      rain,
      actors: new Map<string, Actor>(),
    };
  }

  const drop = (object: Object3D): void => {
    object.removeFromParent();
    disposeObject(object);
  };

  stage.onFrame(({ delta }) => {
    const { world, vehicle, view, calm } = params;
    const frame = params.frame();
    const { car, place, controls } = frame;
    const { road } = world;
    const up = road.height(place.s);
    const along = road.at(place.s).heading;
    const pitch = Math.atan(frame.slope * Math.cos(car.heading - along));
    // A car dips as it brakes and lifts as it pulls away.
    const nod = calm
      ? 0
      : Math.max(-0.02, Math.min(0.015, car.acceleration * 0.0028));
    shown.car.position.copy(inScene(car.x, car.y, up));
    shown.car.rotation.set(0, car.heading, pitch + nod);

    const turned = (params.look?.() ?? 0) * LOOK;
    head += (turned - head) * (calm ? 1 : 1 - Math.exp(-delta * 9));
    if (turned === 0 && Math.abs(head) < 0.01) head = 0;
    // From behind, a look to the side is still the driver's own.
    const seen = view === 'chase' && head !== 0 ? 'cockpit' : view;
    const inside = seen === 'cockpit';
    shown.own.group.visible = !inside;
    shown.cabin.group.visible = inside;
    shown.cabin.wheel.rotation.x = car.wheelAngle * 9;
    const rolled = car.speed * delta * (1 / vehicle.wheelRadius);
    for (const wheel of shown.own.wheels) wheel.rotation.z -= rolled;
    for (const mount of shown.own.frontWheels)
      mount.rotation.y = -car.wheelAngle;
    shown.own.brakeLamps.color.set(
      controls.brake > 0.02 ? PAINT.brakeLampOn : PAINT.brakeLamp,
    );

    frame.lights.forEach((phase, i) => shown.land.setLight(i, phase));
    actors(shown.root, shown.actors, frame, (x, y) => {
      const at = road.place(x, y, place.s);
      return {
        up: road.height(at.s),
        slope: road.slope(at.s),
        heading: road.at(at.s).heading,
      };
    });

    look(seen, frame, vehicle, up, pitch, delta, calm);
    const here = inScene(car.x, car.y, up);
    sun.position.copy(here).add(new Vector3(34, 62, 26));
    sun.target.position.copy(here);
    if (shown.rain) fall(shown.rain, camera.position, delta);
  });

  function look(
    view: CameraView,
    { car }: DriveFrame,
    vehicle: Vehicle,
    up: number,
    pitch: number,
    delta: number,
    calm: boolean,
  ): void {
    const cos = Math.cos(car.heading);
    const sin = Math.sin(car.heading);
    const at = (ahead: number, left: number, high: number): Vector3 =>
      inScene(
        car.x + ahead * cos - left * sin,
        car.y + ahead * sin + left * cos,
        up + high + ahead * Math.tan(pitch),
      );
    const tall = camera.aspect < 1;
    let fov = tall ? 74 : 56;
    camera.up.set(0, 1, 0);
    if (view === 'cockpit') {
      fov = tall ? 84 : 66;
      const eye = shown.cabin.eye;
      camera.position.copy(at(eye.x, eye.left, eye.up));
      // The eyes go into the bend a little before the car does.
      const lead = head + (calm ? 0 : -car.wheelAngle * 0.5);
      camera.lookAt(
        at(
          eye.x + 14 * Math.cos(lead),
          eye.left + 14 * Math.sin(lead),
          eye.up - 1.15,
        ),
      );
    } else if (view === 'top') {
      const high = Math.max(
        17,
        13 + vehicle.length + Math.abs(car.speed) * 0.9,
      );
      const ahead = vehicle.wheelbase / 2 + Math.max(0, car.speed) * 0.55;
      camera.position.copy(at(ahead - 0.01, 0, high));
      camera.up.set(cos, 0, -sin);
      camera.lookAt(at(ahead, 0, 0));
    } else {
      const middle = vehicle.wheelbase / 2;
      ease ??= { x: car.x, y: car.y, heading: car.heading };
      const share = calm || delta === 0 ? 1 : 1 - Math.exp(-delta * 6);
      ease.heading += (car.heading - ease.heading) * share;
      const back = vehicle.length * 0.55 + 5.2;
      const c = Math.cos(ease.heading);
      const s = Math.sin(ease.heading);
      const high = vehicle.height + 1.55;
      camera.position.copy(
        inScene(
          car.x + (middle - back) * c,
          car.y + (middle - back) * s,
          up + high + (middle - back) * Math.tan(pitch),
        ),
      );
      camera.lookAt(
        inScene(
          car.x + (middle + 7) * c,
          car.y + (middle + 7) * s,
          up + 0.7 + (middle + 7) * Math.tan(pitch),
        ),
      );
    }
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  camera.updateProjectionMatrix();
  stage.setAnimating(true);
  stage.renderNow();

  return {
    update(next) {
      const rebuild =
        next.world !== params.world || next.vehicle !== params.vehicle;
      params = next;
      if (rebuild) {
        drop(shown.root);
        ease = null;
        shown = build(next);
      }
      stage.requestRender();
    },
    dispose() {
      drop(shown.root);
      stage.dispose();
    },
  };
}

interface Actor {
  readonly object: Group;
  readonly parts?: VehicleParts;
  readonly legs?: readonly Group[];
}

/** Puts each moving thing where the frame says, and drops the gone ones. */
function actors(
  root: Group,
  known: Map<string, Actor>,
  frame: DriveFrame,
  ground: (
    x: number,
    y: number,
  ) => { up: number; slope: number; heading: number },
): void {
  const seen = new Set<string>();
  for (const actor of frame.actors) {
    seen.add(actor.id);
    let mine = known.get(actor.id);
    if (!mine) {
      mine = makeActor(actor);
      known.set(actor.id, mine);
      root.add(mine.object);
    }
    const { up, slope, heading } = ground(actor.x, actor.y);
    mine.object.visible = true;
    mine.object.position.copy(inScene(actor.x, actor.y, up));
    mine.object.rotation.set(
      0,
      actor.heading,
      Math.atan(slope * Math.cos(actor.heading - heading)),
      'YZX',
    );
    if (actor.kind === 'door') mine.object.scale.x = actor.length;
    mine.parts?.brakeLamps.color.set(
      actor.braking ? PAINT.brakeLampOn : PAINT.brakeLamp,
    );
    const swing =
      actor.speed > 0.1 ? Math.sin((actor.x + actor.y) * 5) * 0.55 : 0;
    mine.legs?.forEach((leg, i) => (leg.rotation.z = i ? swing : -swing));
  }
  for (const [id, actor] of known)
    if (!seen.has(id)) actor.object.visible = false;
}

function makeActor(actor: ActorFrame): Actor {
  const { kind, paint, height, length, width } = actor;
  if (kind === 'car' || kind === 'van' || kind === 'lorry') {
    const parts = vehicleMesh(
      trafficLook(kind, { length, width, height }, paint),
    );
    return { object: parts.group, parts };
  }
  const object = new Group();
  const plain = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
  });
  if (kind === 'ball') {
    object.add(
      new Merged()
        .ball(0.14, '#e8402f', { y: 0.14 })
        .box(0.02, 0.284, 0.02, PAINT.line, { y: 0.14 })
        .mesh(plain),
    );
    return { object };
  }
  if (kind === 'door') {
    object.add(
      new Merged().box(1, 0.95, 0.06, CAR_PAINTS[1], { y: 0.75 }).mesh(plain),
    );
    return { object };
  }
  if (kind === 'dog') {
    const legs = [-0.22, 0.22].map((x) =>
      limb(plain, x, 0.32, 0.05, '#8a6a43'),
    );
    object.add(
      new Merged()
        .box(0.62, 0.2, 0.2, '#9a774c', { y: 0.42 })
        .box(0.22, 0.18, 0.16, '#8a6a43', { x: 0.4, y: 0.56 })
        .box(0.26, 0.05, 0.05, '#8a6a43', { x: -0.4, y: 0.52, turnZ: -0.6 })
        .mesh(plain),
      ...legs,
    );
    return { object, legs };
  }
  // A person, big or small: legs, a coat, a head.
  const h = height;
  const coat = [
    '#c23b34',
    '#2f6fb3',
    '#e0a32e',
    '#3c8a5b',
    '#7a4f94',
    '#d4d0c4',
  ][paint % 6];
  const legs = [-0.07, 0.07].map((z) =>
    limb(plain, 0, h * 0.47, h * 0.055, '#2b3442', z),
  );
  object.add(
    new Merged()
      .cylinder(h * 0.12, h * 0.36, coat, { y: h * 0.64 }, 10, h * 0.1)
      .ball(h * 0.085, '#c99873', { y: h * 0.91 })
      .ball(h * 0.088, '#2a211c', { x: -h * 0.015, y: h * 0.935 })
      .mesh(plain),
    ...legs,
  );
  return { object, legs };
}

/** A leg that swings from the hip. */
function limb(
  material: MeshStandardMaterial,
  x: number,
  long: number,
  thick: number,
  colour: string,
  z = 0,
): Group {
  const leg = new Group();
  leg.position.set(x, long, z);
  leg.add(
    new Merged()
      .box(thick * 1.6, long, thick * 1.6, colour, { y: -long / 2 })
      .mesh(material),
  );
  return leg;
}

/** What a driver sees of their own car: bonnet, dash, wheel and pillars. */
function cockpit(vehicle: Vehicle, colour: string) {
  const {
    width: W,
    wheelbase,
    length,
    rearOverhang,
    shape,
    eyeHeight,
  } = vehicle;
  const nose = length - rearOverhang;
  const upright = shape === 'lorry' || shape === 'van' || shape === 'minibus';
  const eyeX = upright
    ? nose - (shape === 'lorry' ? 1.15 : 1.75)
    : wheelbase * 0.5;
  // Behind the wheel on the left, as in Tunisia.
  const eye = { x: eyeX, left: W * 0.21, up: eyeHeight };
  const dashX = eyeX + 0.72;
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
  });
  const inside = new Merged();
  const dashUp = eyeHeight - 0.42;
  inside.box(0.42, 0.3, W * 0.94, PAINT.dark, {
    x: dashX + 0.12,
    y: dashUp - 0.08,
  });
  inside.box(0.2, 0.1, 0.42, PAINT.rubber, {
    x: dashX - 0.02,
    y: dashUp + 0.1,
    z: -eye.left,
  });
  const bonnet = nose - dashX - 0.35;
  if (bonnet > 0.3) {
    const low = shape === 'suv' || shape === 'pickup' ? 0.1 : 0.14;
    inside.box(bonnet, 0.05, W * 0.9, colour, {
      x: dashX + 0.35 + bonnet / 2,
      y: dashUp - 0.07 - low / 2,
      turnZ: -Math.atan(low / bonnet) - 0.03,
    });
  }
  for (const side of [-1, 1]) {
    // Thin enough to look round, as in the real thing.
    inside.box(0.05, 0.95, 0.05, PAINT.dark, {
      x: dashX - 0.02,
      y: eyeHeight + 0.1,
      z: side * (W / 2 - 0.05),
      turnZ: upright ? 0.12 : 0.62,
    });
    // The mirrors end where the simulation says the car ends.
    const reach = vehicle.mirror + 0.03;
    inside.box(0.07, vehicle.height > 1.9 ? 0.26 : 0.12, reach, colour, {
      x: dashX + 0.12,
      y: eyeHeight - 0.27,
      z: side * (W / 2 + vehicle.mirror - reach / 2),
    });
  }
  inside.box(0.04, 0.055, 0.2, PAINT.rubber, {
    x: dashX - 0.1,
    y: eyeHeight + 0.29,
    z: 0,
  });
  inside.box(1, 0.05, W, PAINT.dark, { x: eyeX + 0.02, y: eyeHeight + 0.44 });
  const group = new Group();
  group.add(inside.mesh(material, false));

  const wheel = new Group();
  const rim = new Merged()
    .add(new TorusGeometry(0.185, 0.016, 8, 36), PAINT.rubber, {
      turnY: Math.PI / 2,
    })
    .box(0.02, 0.03, 0.35, PAINT.rubber)
    .box(0.02, 0.18, 0.03, PAINT.rubber, { y: -0.09 })
    .cylinder(0.05, 0.04, PAINT.dark, { turnZ: Math.PI / 2 }, 14)
    .mesh(material, false);
  wheel.add(rim);
  const column = new Group();
  column.position.set(dashX - 0.24, dashUp + 0.05, -eye.left);
  column.rotation.z = -0.42;
  column.add(wheel);
  group.add(column);
  return { group, wheel, eye };
}

const DROPS = 420;
function raindrops(): LineSegments {
  const points = new Float32Array(DROPS * 6);
  for (let i = 0; i < DROPS; i++) {
    const [x, y, z] = [
      Math.random() * 24 - 12,
      Math.random() * 9,
      Math.random() * 24 - 12,
    ];
    points.set([x, y, z, x, y + 0.32, z], i * 6);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(points, 3));
  const rain = new LineSegments(
    geometry,
    new LineBasicMaterial({
      color: '#dfe8ee',
      transparent: true,
      opacity: 0.45,
    }),
  );
  rain.frustumCulled = false;
  return rain;
}
function fall(rain: LineSegments, around: Vector3, delta: number): void {
  const position = rain.geometry.getAttribute('position');
  for (let i = 0; i < DROPS; i++) {
    let y = position.getY(i * 2) - delta * 11;
    if (y < -2) y += 9;
    position.setY(i * 2, y);
    position.setY(i * 2 + 1, y + 0.32);
  }
  position.needsUpdate = true;
  rain.position.set(around.x, around.y - 3, around.z);
}
