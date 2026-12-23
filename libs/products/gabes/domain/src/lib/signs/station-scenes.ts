/**
 * The pictures drawn on a course station's badge (`station-badge.ts`): one
 * flat drawing per kind of crossing, the same climber in each (orange
 * helmet, yellow shirt, blue shorts, a black harness). Each scene is drawn
 * in a circle of radius 100 centred on 0,0; the badge clips and scales it.
 *
 * The owner can put their own picture in place of any of these; the
 * drawings are there so a badge is never empty.
 */

export type StationScene =
  | 'plank-bridge'
  | 'plank-steps'
  | 'net'
  | 'barrel'
  | 'hanging-discs'
  | 'hanging-logs'
  | 'swing-steps'
  | 'sky-bike'
  | 'tube-slide'
  | 'zipline'
  | 'climbing-wall';

export const STATION_SCENES: readonly StationScene[] = [
  'plank-bridge',
  'plank-steps',
  'net',
  'barrel',
  'hanging-discs',
  'hanging-logs',
  'swing-steps',
  'sky-bike',
  'tube-slide',
  'zipline',
  'climbing-wall',
];

type P = readonly [number, number];

const SKIN = '#d98c5f';
const SHIRT = '#f6b51e';
const SHORTS = '#5d7da8';
const HARNESS = '#1c1c1c';
const HELMET = '#f47a20';
const WOOD = '#d07a2c';
const WOOD_DARK = '#9b5517';
const ROPE = '#d9a441';
const WIRE = '#222222';
const NET = '#c79a6c';
const ARROW = '#e3262d';

const n = (v: number) => Math.round(v * 10) / 10;
const pt = ([x, y]: P) => `${n(x)},${n(y)}`;

function line(a: P, b: P, color: string, width: number): string {
  return `<line x1="${n(a[0])}" y1="${n(a[1])}" x2="${n(b[0])}" y2="${n(b[1])}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
}

function chain(points: readonly P[], color: string, width: number): string {
  return `<polyline points="${points.map(pt).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function poly(points: readonly P[], fill: string): string {
  return `<polygon points="${points.map(pt).join(' ')}" fill="${fill}"/>`;
}

const mid = (a: P, b: P, t = 0.5): P => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

/** A red arrow showing which way to go. */
function arrow(from: P, to: P): string {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const base: P = [to[0] - ux * 14, to[1] - uy * 14];
  return (
    line(from, base, ARROW, 3) +
    poly(
      [
        to,
        [base[0] - uy * 7, base[1] + ux * 7],
        [base[0] + ux * 3, base[1] + uy * 3],
        [base[0] + uy * 7, base[1] - ux * 7],
      ],
      ARROW,
    )
  );
}

/** A plank seen from the side and a little above. */
function plank(at: P, length: number, tilt = 0.18): string {
  const [x, y] = at;
  const h = length * tilt;
  return (
    poly(
      [
        [x, y],
        [x + length, y - h * 0.2],
        [x + length + 6, y + 4 - h * 0.2],
        [x + 6, y + 4],
      ],
      WOOD,
    ) +
    poly(
      [
        [x + 6, y + 4],
        [x + length + 6, y + 4 - h * 0.2],
        [x + length + 6, y + 7 - h * 0.2],
        [x + 6, y + 7],
      ],
      WOOD_DARK,
    )
  );
}

/** A log lying from `a` to `b`, `r` thick, its near end showing. */
function log(a: P, b: P, r: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ox = (-dy / len) * r;
  const oy = (dx / len) * r;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    poly(
      [
        [a[0] + ox, a[1] + oy],
        [b[0] + ox, b[1] + oy],
        [b[0] - ox, b[1] - oy],
        [a[0] - ox, a[1] - oy],
      ],
      '#a65e22',
    ) +
    line(
      [a[0] - ox * 0.45, a[1] - oy * 0.45],
      [b[0] - ox * 0.45, b[1] - oy * 0.45],
      '#c97a35',
      r * 0.6,
    ) +
    `<ellipse cx="${n(b[0])}" cy="${n(b[1])}" rx="${n(r * 0.45)}" ry="${n(r)}" transform="rotate(${n(angle)} ${n(b[0])} ${n(b[1])})" fill="#d8873f"/>`
  );
}

export interface Pose {
  readonly head: P;
  /** 1: looks right; -1: looks left. */
  readonly facing: 1 | -1;
  readonly neck: P;
  readonly hip: P;
  /** Back arm then front arm: elbow, hand. */
  readonly arms: readonly [readonly [P, P], readonly [P, P]];
  /** Back leg then front leg: knee, foot. */
  readonly legs: readonly [readonly [P, P], readonly [P, P]];
  /** Drawn from behind: no face. */
  readonly back?: boolean;
}

function arm(shoulder: P, elbow: P, hand: P): string {
  return (
    chain([shoulder, elbow, hand], SKIN, 6.5) +
    line(shoulder, mid(shoulder, elbow, 0.45), SHIRT, 9)
  );
}

function leg(hip: P, knee: P, foot: P, facing: 1 | -1): string {
  return (
    chain([hip, knee, foot], SKIN, 7.5) +
    line(hip, mid(hip, knee, 0.75), SHORTS, 12) +
    // The harness's leg loop.
    line(
      [mid(hip, knee, 0.62)[0] - 6, mid(hip, knee, 0.62)[1] - 1],
      [mid(hip, knee, 0.62)[0] + 6, mid(hip, knee, 0.62)[1] + 1],
      HARNESS,
      3.5,
    ) +
    line(foot, [foot[0] + facing * 8, foot[1] + 1], HARNESS, 6.5)
  );
}

/** The climber. */
export function person(p: Pose): string {
  const f = p.facing;
  const [hx, hy] = p.head;
  const shoulderBack: P = [p.neck[0] - f * 5, p.neck[1] + 3];
  const shoulderFront: P = [p.neck[0] + f * 5, p.neck[1] + 3];
  const face = p.back
    ? ''
    : `<path d="M${n(hx + f * 3)},${n(hy - 1)} q${f * 2.5},-1.5 ${f * 4.5},0" fill="none" stroke="#3b2414" stroke-width="1.3" stroke-linecap="round"/>` +
      `<path d="M${n(hx + f * 4)},${n(hy + 5)} q${f * 3},2 ${f * 5.5},-1" fill="none" stroke="#3b2414" stroke-width="1.3" stroke-linecap="round"/>`;
  return [
    leg(p.hip, p.legs[0][0], p.legs[0][1], f),
    arm(shoulderBack, p.arms[0][0], p.arms[0][1]),
    // Shirt, then shorts and the harness's waist belt.
    line(p.neck, mid(p.neck, p.hip, 0.8), SHIRT, 19),
    line(mid(p.neck, p.hip, 0.82), p.hip, SHORTS, 18),
    line(
      [mid(p.neck, p.hip, 0.8)[0] - 9, mid(p.neck, p.hip, 0.8)[1]],
      [mid(p.neck, p.hip, 0.8)[0] + 9, mid(p.neck, p.hip, 0.8)[1]],
      HARNESS,
      4,
    ),
    leg(p.hip, p.legs[1][0], p.legs[1][1], f),
    arm(shoulderFront, p.arms[1][0], p.arms[1][1]),
    // Neck, head, hair under the helmet, chin strap.
    line(p.neck, [hx, hy + 6], SKIN, 6),
    `<circle cx="${n(hx)}" cy="${n(hy)}" r="9" fill="${SKIN}"/>`,
    `<circle cx="${n(hx - f * 4)}" cy="${n(hy + 1)}" r="6" fill="#2b1d14"/>`,
    face,
    line([hx - f * 4, hy - 2], [hx - f * 1, hy + 8], '#555555', 1.8),
    `<path d="M${n(hx - 11)},${n(hy - 1)} a11,10.5 0 0 1 22,0 z" fill="${HELMET}"/>`,
    line([hx - 4, hy - 7], [hx - 2, hy - 4], '#c0561b', 2),
    line([hx + 1, hy - 8], [hx + 2, hy - 4.5], '#c0561b', 2),
    line([hx + 5, hy - 6.5], [hx + 5.5, hy - 3.5], '#c0561b', 2),
  ].join('');
}

function plankBridge(steps: boolean): string {
  const handTop = line([-100, -30], [100, -12], WIRE, 1.6);
  const handLow = line([-100, -16], [100, 4], WIRE, 1.6);
  const footA = line([-100, 42], [100, 74], WIRE, 1.4);
  const footB = line([-100, 52], [100, 86], WIRE, 1.4);
  const planks = steps
    ? [plank([-96, 40], 26), plank([-36, 52], 34), plank([14, 66], 46)].join(
        '',
      ) + line([-55, 40], [-55, 70], WOOD, 6)
    : [-98, -68, -38, -8, 22, 52, 82]
        .map((x) => plank([x, 46 + (x + 100) * 0.16], 24))
        .join('');
  return (
    footA +
    footB +
    planks +
    handLow +
    person({
      head: [8, -70],
      facing: 1,
      neck: [2, -56],
      hip: [-2, -6],
      arms: [
        [
          [-22, -38],
          [-40, -24],
        ],
        [
          [24, -40],
          [44, -22],
        ],
      ],
      legs: [
        [
          [-14, 20],
          [-24, 50],
        ],
        [
          [10, 22],
          [16, 60],
        ],
      ],
    }) +
    handTop
  );
}

function net(): string {
  const parts: string[] = [];
  for (let x = -96; x <= 96; x += 19) {
    parts.push(
      `<path d="M${x},-70 Q${n(x * 0.92)},15 ${n(x * 0.85)},100" fill="none" stroke="${NET}" stroke-width="2.4"/>`,
    );
  }
  for (let y = -70; y <= 96; y += 19) {
    parts.push(
      `<path d="M-100,${y} Q0,${y + 10} 100,${y - 4}" fill="none" stroke="${NET}" stroke-width="2.4"/>`,
    );
  }
  return (
    parts.join('') +
    arrow([-38, -86], [30, -86]) +
    person({
      head: [4, -44],
      facing: 1,
      neck: [0, -31],
      hip: [0, 12],
      arms: [
        [
          [-30, -38],
          [-52, -50],
        ],
        [
          [30, -38],
          [52, -50],
        ],
      ],
      legs: [
        [
          [-24, 36],
          [-38, 66],
        ],
        [
          [26, 34],
          [52, 54],
        ],
      ],
    })
  );
}

function barrel(): string {
  const end = (cx: number, cy: number, rx: number, ry: number, fill: string) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  return (
    end(-88, 18, 16, 34, '#c4731f') +
    end(92, -22, 14, 32, '#c4731f') +
    line([-100, -8], [100, -38], WIRE, 1.4) +
    line([-100, 34], [100, 2], WIRE, 1.4) +
    // The barrel's body, then the climber inside, then its rim in front.
    poly(
      [
        [-34, -32],
        [58, -46],
        [58, 34],
        [-34, 48],
      ],
      '#c8751f',
    ) +
    `<ellipse cx="58" cy="-6" rx="17" ry="40" fill="#a85d1a"/>` +
    `<ellipse cx="-34" cy="8" rx="20" ry="40" fill="#6e3a12"/>` +
    person({
      head: [-46, -24],
      facing: -1,
      neck: [-38, -12],
      hip: [-28, 26],
      arms: [
        [
          [-30, 10],
          [-40, 30],
        ],
        [
          [-56, 4],
          [-74, 14],
        ],
      ],
      legs: [
        [
          [-20, 40],
          [-10, 48],
        ],
        [
          [-18, 42],
          [-8, 50],
        ],
      ],
    }) +
    `<ellipse cx="-34" cy="8" rx="20" ry="40" fill="none" stroke="#d98a3a" stroke-width="5"/>`
  );
}

function hangingDiscs(): string {
  const discs: readonly P[] = [
    [-42, 74],
    [8, 52],
    [52, 36],
  ];
  // Each disc's back rope goes behind the climber, its front rope in front.
  const backRopes = discs
    .map(([x, y]) => line([x - 15, -82], [x - 15, y], ROPE, 3))
    .join('');
  const frontRopes = discs
    .map(([x, y]) => line([x + 14, -80], [x + 14, y - 2], ROPE, 3))
    .join('');
  const plates = discs
    .map(
      ([x, y]) =>
        `<ellipse cx="${x}" cy="${y + 3}" rx="23" ry="9" fill="#7d4f2a"/><ellipse cx="${x}" cy="${y}" rx="23" ry="9" fill="#9a6538"/>`,
    )
    .join('');
  return (
    line([-80, -84], [80, -78], WIRE, 2.6) +
    line([-80, -76], [80, -70], WIRE, 2.6) +
    plates +
    backRopes +
    person({
      head: [16, -40],
      facing: -1,
      neck: [14, -27],
      hip: [16, 14],
      arms: [
        [
          [30, -12],
          [37, -2],
        ],
        [
          [-2, -22],
          [-8, -10],
        ],
      ],
      legs: [
        [
          [22, 32],
          [42, 36],
        ],
        [
          [10, 34],
          [6, 52],
        ],
      ],
    }) +
    frontRopes
  );
}

function hangingLogs(): string {
  const ropes = [-80, -52, -28, 24, 52, 80]
    .map((x, i) =>
      line(
        [x, -60 + i * -3],
        [x + (i % 2 === 0 ? 6 : -6), i < 3 ? 70 - i * 8 : 36 - (i - 3) * 8],
        ROPE,
        3.4,
      ),
    )
    .join('');
  return (
    line([-100, -44], [100, -78], WIRE, 1.6) +
    line([-100, -30], [100, -62], WIRE, 1.6) +
    log([-100, 92], [-6, 64], 9) +
    log([4, 60], [96, 30], 9) +
    ropes +
    person({
      head: [4, -48],
      facing: 1,
      neck: [0, -35],
      hip: [-2, 10],
      arms: [
        [
          [-22, -24],
          [-28, -38],
        ],
        [
          [22, -22],
          [26, -38],
        ],
      ],
      legs: [
        [
          [-18, 34],
          [-30, 58],
        ],
        [
          [18, 30],
          [42, 36],
        ],
      ],
    })
  );
}

function swingSteps(): string {
  const swing = (x: number, top: number, bottom: number, w: number) =>
    line([x, top], [x, bottom], ROPE, 3) +
    line([x + w, top], [x + w, bottom], ROPE, 3) +
    `<rect x="${x - 2}" y="${bottom}" width="${w + 4}" height="6" rx="2" fill="${WOOD}"/>`;
  return (
    line([-70, -84], [80, -76], WIRE, 2) +
    line([-80, -74], [70, -66], WIRE, 2) +
    swing(-70, -76, 74, 42) +
    swing(-36, -74, 50, 40) +
    swing(4, -72, 34, 36) +
    swing(40, -70, 16, 30) +
    person({
      head: [-10, -44],
      facing: -1,
      neck: [-8, -31],
      hip: [-6, 12],
      arms: [
        [
          [10, -16],
          [18, -6],
        ],
        [
          [-28, -22],
          [-36, -10],
        ],
      ],
      legs: [
        [
          [4, 32],
          [24, 32],
        ],
        [
          [-8, 34],
          [-14, 50],
        ],
      ],
    })
  );
}

function skyBike(): string {
  const wheel = (cx: number) =>
    `<circle cx="${cx}" cy="40" r="25" fill="none" stroke="#333" stroke-width="3.5"/>` +
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 8;
      return line(
        [cx + Math.cos(a) * 23, 40 + Math.sin(a) * 23],
        [cx - Math.cos(a) * 23, 40 - Math.sin(a) * 23],
        '#9a9a9a',
        0.8,
      );
    }).join('');
  return (
    line([-80, -64], [82, -76], WIRE, 2) +
    line([-80, 66], [82, 70], WIRE, 2) +
    line([-46, -64], [-46, 12], '#9b9fa4', 5) +
    line([-6, -68], [-4, -50], '#c0392b', 2.5) +
    wheel(-38) +
    wheel(46) +
    chain(
      [
        [-38, 40],
        [-6, 40],
        [36, 2],
        [-14, 6],
        [-38, 40],
      ],
      '#c8302c',
      4,
    ) +
    line([-6, 40], [-14, 2], '#c8302c', 4) +
    line([36, 2], [46, 40], '#c8302c', 4) +
    line([32, -8], [40, -10], '#555', 4) +
    `<rect x="-24" y="-2" width="18" height="6" rx="3" fill="#222"/>` +
    person({
      head: [2, -44],
      facing: 1,
      neck: [-2, -31],
      hip: [-12, 2],
      arms: [
        [
          [12, -18],
          [32, -10],
        ],
        [
          [14, -16],
          [36, -10],
        ],
      ],
      legs: [
        [
          [10, 8],
          [0, 40],
        ],
        [
          [14, 10],
          [4, 42],
        ],
      ],
    })
  );
}

function tubeSlide(): string {
  const tube = (opacity: number) =>
    `<path d="M46,-34 L-24,30 Q-46,52 -22,80 L-14,96" fill="none" stroke="#2f6fd6" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
  return (
    `<rect x="40" y="-62" width="8" height="160" fill="#8a5a2b"/>` +
    `<rect x="78" y="-62" width="8" height="160" fill="#8a5a2b"/>` +
    poly(
      [
        [30, -62],
        [64, -84],
        [100, -62],
      ],
      '#3b3b3b',
    ) +
    `<rect x="36" y="-38" width="60" height="6" fill="#a8713a"/>` +
    [52, 62, 72, 82, 92]
      .map(
        (x) => `<rect x="${x}" y="-32" width="5" height="28" fill="#a8713a"/>`,
      )
      .join('') +
    `<rect x="34" y="-50" width="26" height="30" rx="3" fill="#2f6fd6"/>` +
    tube(1) +
    `<path d="M42,-38 L-20,20" stroke="#5a92ec" stroke-width="8" stroke-linecap="round"/>` +
    person({
      head: [26, -26],
      facing: -1,
      neck: [18, -18],
      hip: [-2, 4],
      arms: [
        [
          [6, -16],
          [12, -8],
        ],
        [
          [8, -12],
          [16, -6],
        ],
      ],
      legs: [
        [
          [-18, 18],
          [-32, 26],
        ],
        [
          [-14, 24],
          [-26, 34],
        ],
      ],
    }) +
    tube(0.28) +
    `<ellipse cx="-14" cy="92" rx="18" ry="10" fill="#1f56b3"/>`
  );
}

function zipline(): string {
  return (
    line([-100, -64], [100, -50], '#9a9a9a', 2.5) +
    `<path d="M-6,-62 q14,-14 30,0 q-6,8 -15,8 q-9,0 -15,-8 z" fill="#5c78a6"/>` +
    line([9, -54], [-2, 18], '#2f7fd6', 2.6) +
    `<circle cx="-2" cy="20" r="5" fill="none" stroke="#2f7fd6" stroke-width="2.4"/>` +
    arrow([24, 0], [84, 0]) +
    person({
      head: [-26, -36],
      facing: 1,
      neck: [-22, -22],
      hip: [-8, 22],
      arms: [
        [
          [-10, -46],
          [6, -52],
        ],
        [
          [-6, -44],
          [10, -54],
        ],
      ],
      legs: [
        [
          [22, 30],
          [46, 46],
        ],
        [
          [24, 36],
          [48, 54],
        ],
      ],
    })
  );
}

function climbingWall(): string {
  const boards = Array.from({ length: 12 }, (_, i) =>
    line([-100, -88 + i * 16], [100, -82 + i * 16], '#b9774f', 0.8),
  ).join('');
  const hold = (x: number, y: number, color: string, turn: number) =>
    `<path d="M${x},${y} q8,-9 16,-2 q4,8 -6,12 q-9,3 -10,-10 z" fill="${color}" transform="rotate(${turn} ${x} ${y})"/>`;
  return (
    `<circle cx="0" cy="0" r="100" fill="#f6d7ae"/>` +
    boards +
    hold(-30, -80, '#c62128', 10) +
    hold(18, -62, '#f2e33b', -20) +
    hold(-86, -26, '#f2e33b', 30) +
    hold(66, -28, '#2fa3df', 0) +
    hold(-50, 2, '#f2a13b', -30) +
    hold(70, 18, '#c62128', 20) +
    hold(-80, 52, '#c62128', 0) +
    hold(0, 52, '#2fa3df', 15) +
    hold(54, 70, '#f2a13b', 0) +
    hold(-22, 82, '#f2e33b', 0) +
    person({
      head: [-6, -42],
      facing: 1,
      neck: [-6, -29],
      hip: [-2, 14],
      back: true,
      arms: [
        [
          [-36, -24],
          [-70, -26],
        ],
        [
          [16, -42],
          [24, -60],
        ],
      ],
      legs: [
        [
          [-28, 38],
          [-24, 70],
        ],
        [
          [32, 34],
          [62, 58],
        ],
      ],
    })
  );
}

/** The scene's drawing, in a circle of radius 100 centred on 0,0. */
export function sceneDrawing(scene: StationScene): string {
  switch (scene) {
    case 'plank-bridge':
      return plankBridge(false);
    case 'plank-steps':
      return plankBridge(true);
    case 'net':
      return net();
    case 'barrel':
      return barrel();
    case 'hanging-discs':
      return hangingDiscs();
    case 'hanging-logs':
      return hangingLogs();
    case 'swing-steps':
      return swingSteps();
    case 'sky-bike':
      return skyBike();
    case 'tube-slide':
      return tubeSlide();
    case 'zipline':
      return zipline();
    case 'climbing-wall':
      return climbingWall();
  }
}
