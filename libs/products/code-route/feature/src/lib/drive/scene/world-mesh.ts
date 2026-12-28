import {
  type ColorRepresentation,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import {
  LINE_BEFORE,
  type LightPhase,
  type Obstacle,
  seededRandom,
  SIDE_HALF_WIDTH,
  type World,
} from '@ah/products/code-route/domain';
import { inScene, Merged } from './mesh-kit';
import { HOUSE_DOORS, HOUSE_WALLS, PAINT } from './palette';
import { signTexture } from './sign-texture';
import { trafficLook, vehicleMesh } from './vehicle-mesh';

const PAVEMENT = 2.2;
/** How far the ground goes on each side. */
const LAND = 95;

export interface WorldMesh {
  readonly group: Group;
  setLight(index: number, phase: LightPhase): void;
}

export function worldMesh(world: World): WorldMesh {
  const { road, scenery, twoWay } = world;
  const group = new Group();
  const flat = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
  });
  const surface = new MeshStandardMaterial({
    vertexColors: true,
    roughness: world.wet ? 0.35 : 0.92,
  });
  const random = seededRandom(
    Math.round(road.length * 7 + road.halfWidth * 13),
  );
  const start = -60;
  const end = road.length + 90;

  const point = (s: number, d: number, up = 0): Vector3 => {
    const at = road.at(s, d);
    return inScene(at.x, at.y, road.height(s) + up);
  };
  /** How sharply the road turns here, to the left when positive. */
  const curve = (s: number): number =>
    (road.at(s + 2).heading - road.at(s - 2).heading) / 4;

  /** A strip along the road, from one side to the other. */
  const strip = (
    into: Merged,
    from: number,
    to: number,
    right: number,
    left: number,
    up: number,
    colour: ColorRepresentation,
    step = 6,
  ): void => {
    for (let s = from; s < to - 0.01; s += step) {
      const next = Math.min(to, s + step);
      into.patch(
        [
          point(s, right, up),
          point(next, right, up),
          point(next, left, up),
          point(s, left, up),
        ],
        colour,
      );
    }
  };

  const half = road.halfWidth;
  const ground = {
    yard: PAINT.yard,
    town: PAINT.dust,
    country: PAINT.grass,
    hills: PAINT.hill,
  }[scenery];
  const land = new Merged();
  for (let s = start; s < end; s += 8) {
    const k = curve(s + 4);
    // Inside a bend the ground stops short of the bend's centre.
    const reach = (side: number): number =>
      k * side > 0.001 ? Math.min(LAND, 0.85 / Math.abs(k)) : LAND;
    const [a, b] = [s, Math.min(end, s + 8)];
    land.patch(
      [
        point(a, -reach(-1), -0.06),
        point(b, -reach(-1), -0.06),
        point(b, reach(1), -0.06),
        point(a, reach(1), -0.06),
      ],
      ground,
    );
  }
  group.add(land.mesh(flat, false));

  const tarmac = new Merged();
  const asphalt = world.wet ? PAINT.wetAsphalt : PAINT.asphalt;
  strip(tarmac, start, end, -half, half, 0, asphalt, 4);
  for (const { s } of world.junctions) {
    for (const side of [-1, 1]) {
      const [near, far] = [side * half, side * (LAND - 5)];
      strip(
        tarmac,
        s - SIDE_HALF_WIDTH,
        s + SIDE_HALF_WIDTH,
        Math.min(near, far),
        Math.max(near, far),
        0.002,
        asphalt,
      );
    }
  }
  group.add(tarmac.mesh(surface, false));

  const atJunction = (s: number, room: number): boolean =>
    world.junctions.some((j) => Math.abs(j.s - s) < SIDE_HALF_WIDTH + room);

  const lines = new Merged();
  const line = (from: number, to: number, right: number, left: number): void =>
    strip(lines, from, to, right, left, 0.015, PAINT.line, 6);
  if (scenery === 'yard') {
    line(0, road.length, -half - 0.12, -half);
    line(0, road.length, half, half + 0.12);
  } else {
    for (let s = 0; twoWay && s < road.length; s += 9) {
      if (!atJunction(s + 1.5, 4)) line(s, s + 3, -0.06, 0.06);
    }
    if (scenery !== 'town') {
      for (let s = start; s < end; s += 6) {
        if (atJunction(s + 3, 3)) continue;
        line(s, s + 6, -half + 0.15, -half + 0.28);
        line(s, s + 6, half - 0.28, half - 0.15);
      }
    }
  }
  const ours: readonly [number, number] = twoWay
    ? [-half + 0.2, -0.1]
    : [-half, half];
  for (const light of world.lights) line(light.s, light.s + 0.35, ...ours);
  for (const { s, control } of world.junctions) {
    if (control === 'priority-road' || control === 'right-hand') continue;
    const at = s - LINE_BEFORE;
    if (control === 'stop') line(at, at + 0.5, ...ours);
    else
      for (let d = ours[0]; d < ours[1]; d += 0.9)
        line(at, at + 0.4, d, d + 0.5);
  }
  for (const s of world.crossings) {
    for (let d = -half + 0.3; d < half - 0.3; d += 1)
      line(s - 1.6, s + 1.6, d, d + 0.5);
  }
  if (world.bay) {
    const { s, d, length, width, turn } = world.bay;
    const at = road.at(s, d);
    for (const [along, across, l, w] of [
      [0, width / 2, length, 0.1],
      [0, -width / 2, length, 0.1],
      [length / 2, 0, 0.1, width],
      ...(turn === 0 ? [[-length / 2, 0, 0.1, width] as const] : []),
    ] as const) {
      const heading = at.heading + turn;
      lines.box(l, 0.01, w, PAINT.lamp, {
        x: at.x + along * Math.cos(heading) - across * Math.sin(heading),
        y: road.height(s) + 0.02,
        z: -(at.y + along * Math.sin(heading) + across * Math.cos(heading)),
        turnY: heading,
      });
    }
  }
  if (!lines.empty) group.add(lines.mesh(flat, false));

  const things = new Merged();
  const put = (
    s: number,
    d: number,
    draw: (at: { x: number; z: number; up: number; turnY: number }) => void,
  ): void => {
    const at = road.at(s, d);
    draw({ x: at.x, z: -at.y, up: road.height(s), turnY: at.heading });
  };

  if (scenery === 'town') {
    for (let s = start; s < end; s += 5) {
      if (atJunction(s + 2.5, 1)) continue;
      for (const side of [-1, 1]) {
        const [a, b] = [side * half, side * (half + PAVEMENT)];
        strip(
          things,
          s,
          s + 5,
          Math.min(a, b),
          Math.max(a, b),
          0.12,
          PAINT.pavement,
        );
        const [c, d] = [side * (half - 0.02), side * (half + 0.18)];
        strip(
          things,
          s,
          s + 5,
          Math.min(c, d),
          Math.max(c, d),
          0.13,
          PAINT.kerb,
        );
      }
    }
    for (const side of [-1, 1]) {
      for (let s = start; s < end;) {
        const front = 8 + random() * 7;
        const middle = s + front / 2;
        s += front + 0.4;
        if (atJunction(middle, front / 2 + 1)) continue;
        // On the inside of a bend houses would stand in each other.
        if (Math.abs(curve(middle)) > 0.012) continue;
        house(things, put, middle, side, front, half + PAVEMENT, random);
      }
    }
  } else if (scenery !== 'yard') {
    for (let s = start; s < end; s += 11) {
      for (const side of [-1, 1]) {
        const d = side * (half + 4 + random() * 34);
        if (random() < 0.25 || atJunction(s, 6)) continue;
        if (Math.abs(curve(s) * d) > 0.7) continue;
        tree(things, put, s + random() * 8, d, random);
      }
      if (!atJunction(s, 4)) {
        put(s, -half - 0.9, ({ x, z, up }) =>
          things.box(0.1, 0.9, 0.1, PAINT.line, { x, y: up + 0.45, z }),
        );
      }
    }
  } else {
    for (let s = 0; s <= road.length; s += 6) {
      for (const side of [-1, 1]) {
        put(s, side * (half + 1), ({ x, z, up }) => cone(things, x, up, z));
      }
    }
    for (let s = -20; s < road.length + 40; s += 26) {
      for (const side of [-1, 1]) {
        put(s, side * (half + 26), ({ x, z, up, turnY }) =>
          things.box(25, 6, 12, HOUSE_WALLS[Math.abs(Math.round(s)) % 5], {
            x,
            y: up + 3,
            z,
            turnY,
          }),
        );
      }
    }
  }

  for (const thing of world.obstacles) obstacle(group, things, world, thing);

  for (const sign of world.signs) {
    const texture = signTexture(sign.code);
    put(sign.s, sign.d, ({ x, z, up, turnY }) => {
      things.cylinder(0.04, 2.5, PAINT.steel, { x, y: up + 1.25, z }, 8);
      if (!texture) return;
      const plate = new Mesh(
        new PlaneGeometry(0.85, 0.85),
        new MeshBasicMaterial({
          map: texture,
          transparent: true,
          alphaTest: 0.4,
          side: DoubleSide,
        }),
      );
      // It faces the driver, who comes from behind it.
      plate.position.set(x, up + 2.45, z);
      plate.rotation.y = turnY - Math.PI / 2;
      plate.translateZ(0.06);
      group.add(plate);
    });
  }

  const lamps = world.lights.map((light) => {
    const lit: Record<LightPhase, MeshBasicMaterial> = {
      red: new MeshBasicMaterial(),
      amber: new MeshBasicMaterial(),
      green: new MeshBasicMaterial(),
    };
    // One at the line and one across, seen from the first place waiting.
    for (const [ahead, d, tall] of [
      [0.6, -half - 0.6, 2.4],
      [14, -half - 0.6, 3.6],
    ] as const) {
      put(light.s + ahead, d, ({ x, z, up, turnY }) => {
        const post = new Merged()
          .cylinder(0.06, tall, PAINT.dark, { y: tall / 2 }, 8)
          .box(0.24, 0.95, 0.36, PAINT.dark, { y: tall + 0.35 });
        const pole = new Group();
        pole.add(post.mesh(flat));
        (['red', 'amber', 'green'] as const).forEach((phase, i) => {
          const lamp = new Merged()
            .cylinder(0.11, 0.05, '#ffffff', {
              x: -0.14,
              y: tall + 0.65 - i * 0.3,
              turnZ: Math.PI / 2,
            })
            .mesh(lit[phase], false);
          pole.add(lamp);
        });
        pole.position.set(x, up, z);
        pole.rotation.y = turnY;
        group.add(pole);
      });
    }
    return lit;
  });
  if (!things.empty) group.add(things.mesh(flat));

  const COLOURS = {
    red: ['#ff4438', '#3a1512'],
    amber: ['#ffb020', '#3a2a0c'],
    green: ['#3ddc6b', '#0f3a1d'],
  } as const;
  const setLight = (index: number, now: LightPhase): void => {
    const lit = lamps[index];
    if (!lit) return;
    for (const phase of ['red', 'amber', 'green'] as const) {
      lit[phase].color.set(COLOURS[phase][phase === now ? 0 : 1]);
    }
  };
  return { group, setLight };
}

type Put = (
  s: number,
  d: number,
  draw: (at: { x: number; z: number; up: number; turnY: number }) => void,
) => void;

function house(
  into: Merged,
  put: Put,
  s: number,
  side: number,
  front: number,
  from: number,
  random: () => number,
): void {
  const deep = 9;
  const floors = random() < 0.45 ? 1 : random() < 0.75 ? 2 : 3;
  const tall = floors * 3.1 + 0.4;
  const wall = HOUSE_WALLS[Math.floor(random() * HOUSE_WALLS.length)];
  const door = HOUSE_DOORS[Math.floor(random() * HOUSE_DOORS.length)];
  put(s, side * (from + deep / 2), ({ x, z, up, turnY }) => {
    into.box(front, tall, deep, wall, { x, y: up + tall / 2, z, turnY });
    // A low wall round the flat roof.
    into.box(front + 0.1, 0.35, deep + 0.1, wall, {
      x,
      y: up + tall + 0.15,
      z,
      turnY,
    });
  });
  const face = side * (from - 0.02);
  const openings = Math.max(2, Math.floor(front / 2.8));
  for (let floor = 0; floor < floors; floor++) {
    for (let i = 0; i < openings; i++) {
      const at = s - front / 2 + ((i + 0.5) * front) / openings;
      const isDoor = floor === 0 && i === 0;
      put(at, face, ({ x, z, up, turnY }) =>
        into.box(
          isDoor ? 1.1 : 1,
          isDoor ? 2.1 : 1.25,
          0.08,
          isDoor ? door : i % 2 ? PAINT.glass : door,
          {
            x,
            y: up + floor * 3.1 + (isDoor ? 1.05 : 1.75),
            z,
            turnY,
          },
        ),
      );
    }
  }
}

function tree(
  into: Merged,
  put: Put,
  s: number,
  d: number,
  random: () => number,
): void {
  put(s, d, ({ x, z, up }) => {
    if (random() < 0.3) {
      const tall = 5 + random() * 2.5;
      into.cylinder(
        0.2,
        tall,
        PAINT.trunk,
        { x, y: up + tall / 2, z },
        7,
        0.13,
      );
      for (let i = 0; i < 7; i++) {
        const turn = (i * 2 * Math.PI) / 7 + random();
        into.box(2.3, 0.06, 0.45, PAINT.palm, {
          x: x + Math.cos(turn) * 0.95,
          y: up + tall - 0.15,
          z: z - Math.sin(turn) * 0.95,
          turnY: turn,
          turnZ: -0.42,
        });
      }
      return;
    }
    const size = 1.3 + random();
    into.cylinder(0.2, 1.6, PAINT.trunk, { x, y: up + 0.8, z }, 6, 0.14);
    into.ball(size, PAINT.olive, { x, y: up + 1.5 + size * 0.7, z });
    into.ball(size * 0.7, PAINT.olive, {
      x: x + size * 0.7,
      y: up + 1.6 + size * 0.4,
      z: z + 0.3,
    });
  });
}

function cone(into: Merged, x: number, up: number, z: number): void {
  into.cylinder(0.17, 0.7, PAINT.cone, { x, y: up + 0.37, z }, 10, 0.03);
  into.cylinder(0.12, 0.13, PAINT.line, { x, y: up + 0.42, z }, 10, 0.09);
  into.box(0.4, 0.04, 0.4, PAINT.cone, { x, y: up + 0.02, z });
}

function obstacle(
  group: Group,
  into: Merged,
  world: World,
  thing: Obstacle,
): void {
  const at = world.road.at(thing.s, thing.d);
  const up = world.road.height(thing.s);
  const turnY = at.heading + (thing.turn ?? 0);
  const { x } = at;
  const z = -at.y;
  const { length, width, height, kind } = thing;
  if (kind === 'car' || kind === 'van' || kind === 'lorry') {
    // Its body is exactly as wide as the space it takes in the simulation.
    const look = trafficLook(
      kind,
      { length: Math.min(length, 5.6), width, height },
      thing.paint ?? 0,
    );
    const { group: car } = vehicleMesh({ ...look, mirror: 0.001 });
    car.position.set(x, up, z);
    car.rotation.y = turnY;
    group.add(car);
    return;
  }
  if (kind === 'cone') return cone(into, x, up, z);
  if (kind === 'bollard') {
    into.cylinder(width / 2, height, PAINT.steel, { x, y: up + height / 2, z });
    return;
  }
  const colour = kind === 'skip' ? PAINT.skip : PAINT.wall;
  into.box(length, height, width, colour, { x, y: up + height / 2, z, turnY });
  into.box(
    length + 0.02,
    0.16,
    width + 0.02,
    kind === 'skip' ? PAINT.dark : PAINT.cone,
    {
      x,
      y: up + height - 0.2,
      z,
      turnY,
    },
  );
}
