import {
  Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Mesh,
} from 'three';
import type { BodyShape } from '@ah/products/code-route/domain';
import { Merged } from './mesh-kit';
import { CAR_PAINTS, PAINT } from './palette';

export interface VehicleLook {
  readonly shape: BodyShape;
  readonly length: number;
  readonly width: number;
  readonly height: number;
  readonly mirror: number;
  readonly wheelRadius: number;
  /** From the middle of the car to each axle, along x. */
  readonly frontAxle: number;
  readonly rearAxle: number;
  readonly colour: string;
  readonly old: boolean;
}

type Outline = readonly (readonly [x: number, up: number])[];

/** Side views on a car one metre long and one high, nose to the right. */
const BODIES: Record<BodyShape, { lower: Outline; cabin: Outline }> = {
  hatch: {
    lower: [
      [-0.5, 0.14],
      [0.5, 0.14],
      [0.5, 0.42],
      [0.47, 0.5],
      [0.22, 0.62],
      [-0.48, 0.64],
      [-0.5, 0.5],
    ],
    cabin: [
      [-0.47, 0.62],
      [0.22, 0.6],
      [0.03, 0.97],
      [-0.36, 0.98],
    ],
  },
  saloon: {
    lower: [
      [-0.5, 0.15],
      [0.5, 0.15],
      [0.5, 0.42],
      [0.47, 0.5],
      [0.22, 0.61],
      [-0.32, 0.63],
      [-0.49, 0.6],
    ],
    cabin: [
      [-0.36, 0.62],
      [0.2, 0.6],
      [0.03, 0.98],
      [-0.2, 0.98],
    ],
  },
  suv: {
    lower: [
      [-0.5, 0.18],
      [0.5, 0.18],
      [0.5, 0.5],
      [0.47, 0.58],
      [0.24, 0.65],
      [-0.49, 0.66],
    ],
    cabin: [
      [-0.48, 0.64],
      [0.23, 0.63],
      [0.08, 0.97],
      [-0.43, 0.98],
    ],
  },
  minibus: {
    lower: [
      [-0.5, 0.13],
      [0.5, 0.13],
      [0.5, 0.36],
      [0.46, 0.46],
      [0.4, 0.52],
      [-0.5, 0.52],
    ],
    cabin: [
      [-0.5, 0.51],
      [0.4, 0.5],
      [0.26, 0.97],
      [-0.49, 0.98],
    ],
  },
  van: {
    lower: [
      [-0.5, 0.13],
      [0.5, 0.13],
      [0.5, 0.36],
      [0.46, 0.44],
      [0.36, 0.52],
      [-0.5, 0.52],
    ],
    cabin: [
      [0.02, 0.51],
      [0.36, 0.5],
      [0.22, 0.95],
      [0.02, 0.97],
    ],
  },
  pickup: {
    lower: [
      [-0.5, 0.2],
      [0.5, 0.2],
      [0.5, 0.48],
      [0.47, 0.56],
      [0.24, 0.61],
      [-0.5, 0.6],
    ],
    cabin: [
      [-0.13, 0.59],
      [0.22, 0.6],
      [0.1, 0.97],
      [-0.1, 0.98],
    ],
  },
  lorry: {
    lower: [
      [0.18, 0.12],
      [0.5, 0.12],
      [0.5, 0.46],
      [0.18, 0.46],
    ],
    cabin: [
      [0.2, 0.45],
      [0.5, 0.45],
      [0.46, 0.8],
      [0.2, 0.82],
    ],
  },
};

export interface VehicleParts {
  readonly group: Group;
  readonly wheels: readonly Mesh[];
  readonly frontWheels: readonly Group[];
  readonly brakeLamps: MeshBasicMaterial;
}

/** A vehicle by its middle, nose along x, wheels on the ground. */
export function vehicleMesh(look: VehicleLook): VehicleParts {
  const { length: L, width: W, height: H, shape, colour, old } = look;
  const paint = new MeshStandardMaterial({
    vertexColors: true,
    roughness: old ? 0.8 : 0.42,
    metalness: old ? 0.02 : 0.12,
  });
  const sized = (outline: Outline): Outline =>
    outline.map(([x, up]) => [x * L, up * H] as const);
  const { lower, cabin } = BODIES[shape];
  const body = new Merged();
  body.profile(sized(lower), W, colour, 0.02);
  // Windows all round, and a painted roof over them.
  const glass = sized(cabin);
  body.profile(glass, W * 0.93, PAINT.glass, W * 0.07);
  const top = Math.max(...cabin.map(([, up]) => up));
  const roof = cabin.filter(([, up]) => up > top - 0.04).map(([x]) => x * L);
  const [from, to] = [Math.min(...roof), Math.max(...roof)];
  body.box(to - from + 0.12, 0.05, W * 0.8, colour, {
    x: (from + to) / 2,
    y: top * H,
  });
  if (shape === 'van') {
    body.box(L * 0.52, H * 0.47, W * 0.97, colour, {
      x: -L * 0.24,
      y: H * 0.74,
    });
  }
  if (shape === 'lorry') {
    body.box(L * 0.66, 0.16, W * 0.86, PAINT.dark, {
      x: -L * 0.17,
      y: H * 0.24,
    });
    body.box(L * 0.64, H * 0.66, W, PAINT.kerb, { x: -L * 0.18, y: H * 0.64 });
  }
  if (shape === 'pickup') {
    body.box(L * 0.34, 0.03, W * 0.82, PAINT.dark, {
      x: -L * 0.31,
      y: H * 0.605,
    });
  }
  if (shape === 'minibus') {
    // The louage's stripe.
    body.box(L * 0.9, 0.12, W + 0.01, '#c23b34', { x: -L * 0.03, y: H * 0.42 });
  }
  const nose = L / 2;
  const lampUp = H * (shape === 'lorry' ? 0.24 : 0.4);
  for (const side of [-1, 1]) {
    body.box(0.05, 0.13, W * 0.2, PAINT.lamp, {
      x: nose,
      y: lampUp,
      z: side * W * 0.36,
    });
    const mirrorAt = shape === 'lorry' ? L * 0.44 : L * 0.17;
    body.box(
      0.12,
      look.height > 1.9 ? 0.32 : 0.15,
      look.mirror + 0.03,
      colour,
      {
        x: mirrorAt,
        y: H * 0.64,
        z: side * (W / 2 + look.mirror / 2),
      },
    );
  }
  body.box(0.05, 0.14, W * 0.94, PAINT.dark, { x: nose, y: H * 0.2 });
  body.box(0.05, 0.14, W * 0.94, PAINT.dark, { x: -nose, y: H * 0.2 });
  body.box(0.02, 0.11, 0.5, PAINT.line, { x: -nose - 0.03, y: H * 0.27 });
  if (old) {
    // Rust where it starts: the sills and one wing.
    body.box(L * 0.3, 0.05, W + 0.012, '#8a4b2a', {
      x: -L * 0.05,
      y: H * 0.17,
    });
    body.box(0.4, 0.2, 0.012, '#9a5a35', {
      x: L * 0.36,
      y: H * 0.36,
      z: W / 2,
    });
  }
  const group = new Group();
  group.add(body.mesh(paint));

  const brakeLamps = new MeshBasicMaterial({ color: PAINT.brakeLamp });
  const lamps = new Merged();
  for (const side of [-1, 1]) {
    lamps.box(0.05, 0.16, W * 0.13, '#ffffff', {
      x: -nose - 0.01,
      y: H * 0.42,
      z: side * W * 0.41,
    });
  }
  group.add(lamps.mesh(brakeLamps, false));

  const tyre = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const wheels: Mesh[] = [];
  const frontWheels: Group[] = [];
  const r = look.wheelRadius;
  for (const [axle, front] of [
    [look.frontAxle, true],
    [look.rearAxle, false],
  ] as const) {
    for (const side of [-1, 1]) {
      const wheel = new Merged()
        .cylinder(r, 0.2, PAINT.rubber, { turnX: Math.PI / 2 }, 20)
        .cylinder(
          r * 0.6,
          0.21,
          old ? '#8d8d88' : PAINT.chrome,
          { turnX: Math.PI / 2 },
          8,
        )
        .mesh(tyre);
      const mount = new Group();
      mount.position.set(axle, r, side * (W / 2 - 0.12));
      mount.add(wheel);
      group.add(mount);
      wheels.push(wheel);
      if (front) frontWheels.push(mount);
    }
  }
  return { group, wheels, frontWheels, brakeLamps };
}

/** The other cars, by the size of the space they take. */
export function trafficLook(
  kind: 'car' | 'van' | 'lorry',
  size: { length: number; width: number; height: number },
  paint: number,
): VehicleLook {
  const shapes = {
    car: (['hatch', 'saloon', 'suv'] as const)[paint % 3],
    van: 'van',
    lorry: 'lorry',
  } as const;
  return {
    shape: shapes[kind],
    ...size,
    mirror: 0.12,
    wheelRadius: kind === 'lorry' ? 0.46 : 0.31,
    frontAxle: size.length * 0.31,
    rearAxle: -size.length * 0.31,
    colour: CAR_PAINTS[paint % CAR_PAINTS.length],
    old: false,
  };
}
