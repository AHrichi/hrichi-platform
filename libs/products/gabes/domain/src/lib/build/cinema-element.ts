import { MAX_AISLE, MAX_BLOCKS, MAX_PER_ROW, MAX_ROWS } from '../site/cinema';
import { sizeOf, turnOf } from './element-shape';
import type { CourseElement, ElementSize, PlanPoint } from './models';

/**
 * The open-air cinema on the site plan (ADR-0037, cinema addendum): the
 * ground it takes, its screen and its chairs, so the plan and the 3D park
 * show where the screenings happen and how the rows sit. The chairs follow
 * the same rule as the website's seat map (ADR-0041): rows of blocks, an
 * aisle between blocks, seat 1 on the left facing the screen. It starts as
 * the park's 50 chairs: 5 rows of two blocks of 5.
 *
 * Its own axes, before its turn: x across (left to right facing the
 * screen), y north; the screen stands along the back (north) side, the
 * chairs face it, and the way in is the front (south), like a building's
 * door.
 */
export interface CinemaSeating {
  readonly rows: number;
  /** Chairs per row in each block, left to right facing the screen. */
  readonly blocks: readonly number[];
  /** The aisle between blocks, in chair widths. */
  readonly aisle: number;
  /** From one chair's middle to the next, across, m. */
  readonly seatM: number;
  /** From one row to the next, m. */
  readonly rowM: number;
  /** From the screen to the first row, m. */
  readonly firstRowM: number;
}

export const DEFAULT_SEATING: CinemaSeating = {
  rows: 5,
  blocks: [5, 5],
  aisle: 1.5,
  seatM: 0.6,
  rowM: 1,
  firstRowM: 4,
};

/** The bounds of each setting. */
export const SEATING_LIMITS = {
  rows: { min: 1, max: MAX_ROWS },
  perBlock: { min: 1, max: MAX_PER_ROW },
  blocks: { min: 1, max: MAX_BLOCKS },
  aisle: { min: 0, max: MAX_AISLE },
  seatM: { min: 0.4, max: 1.5 },
  rowM: { min: 0.6, max: 2.5 },
  firstRowM: { min: 1, max: 20 },
} as const;

/** A chair's seat, square, m: a little narrower than its spacing. */
export const CHAIR_M = 0.45;
/** Clear ground kept round the chairs inside the outline, m. */
const EDGE_M = 0.3;
/** The screen stands this far in from the back side, m. */
const SCREEN_IN_M = 0.4;
/** The screen's lower edge, above the ground, m. */
export const SCREEN_FOOT_M = 1.2;

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const round2 = (v: number) => Math.round(v * 100) / 100 + 0;
const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;
const whole = (v: unknown, fallback: number, min: number, max: number) =>
  clamp(Math.round(num(v, fallback)), min, max);

/** Saved seating, or the default, every setting kept in its bounds. */
export function normalizeSeating(raw: unknown): CinemaSeating {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<
    Record<keyof CinemaSeating, unknown>
  >;
  const L = SEATING_LIMITS;
  const blocks = Array.isArray(s.blocks)
    ? s.blocks
        .slice(0, L.blocks.max)
        .map((b) =>
          whole(
            b,
            DEFAULT_SEATING.blocks[0] ?? 5,
            L.perBlock.min,
            L.perBlock.max,
          ),
        )
    : [...DEFAULT_SEATING.blocks];
  // A row is never wider than the website allows: the last blocks give way.
  let over = blocks.reduce((a, b) => a + b, 0) - MAX_PER_ROW;
  for (let i = blocks.length - 1; over > 0 && i >= 0; i--) {
    const cut = Math.min(over, (blocks[i] ?? 1) - 1);
    blocks[i] = (blocks[i] ?? 1) - cut;
    over -= cut;
  }
  return {
    rows: whole(s.rows, DEFAULT_SEATING.rows, L.rows.min, L.rows.max),
    blocks: blocks.length ? blocks : [...DEFAULT_SEATING.blocks],
    aisle: round2(
      clamp(num(s.aisle, DEFAULT_SEATING.aisle), L.aisle.min, L.aisle.max),
    ),
    seatM: round2(
      clamp(num(s.seatM, DEFAULT_SEATING.seatM), L.seatM.min, L.seatM.max),
    ),
    rowM: round2(
      clamp(num(s.rowM, DEFAULT_SEATING.rowM), L.rowM.min, L.rowM.max),
    ),
    firstRowM: round2(
      clamp(
        num(s.firstRowM, DEFAULT_SEATING.firstRowM),
        L.firstRowM.min,
        L.firstRowM.max,
      ),
    ),
  };
}

/** A cinema's seating; null for anything else. */
export function seatingOf(
  e: Pick<CourseElement, 'kind' | 'seating'>,
): CinemaSeating | null {
  return e.kind === 'cinema' ? normalizeSeating(e.seating) : null;
}

/** The cinema with new seating settings, kept in bounds. */
export function reseatElement(
  e: CourseElement,
  change: Partial<CinemaSeating>,
): CourseElement {
  const now = seatingOf(e);
  if (!now) return e;
  return { ...e, seating: normalizeSeating({ ...now, ...change }) };
}

/** How many chairs. */
export function chairCount(s: CinemaSeating): number {
  return s.rows * s.blocks.reduce((a, b) => a + b, 0);
}

/** The ground the chairs and the screen need, before any margin, m. */
export function seatingNeeds(s: CinemaSeating): {
  widthM: number;
  depthM: number;
} {
  const perRow = s.blocks.reduce((a, b) => a + b, 0);
  const across = (perRow + s.aisle * (s.blocks.length - 1)) * s.seatM;
  return {
    widthM: round2(across + 2 * EDGE_M),
    depthM: round2(
      SCREEN_IN_M + s.firstRowM + (s.rows - 1) * s.rowM + CHAIR_M / 2 + EDGE_M,
    ),
  };
}

/** One chair, in the cinema's own axes (before its turn), m. */
export interface CinemaChair {
  /** "A3": the row's letter, then the seat counted across the whole row. */
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

export interface CinemaLayout {
  readonly size: ElementSize;
  readonly seating: CinemaSeating;
  readonly chairs: readonly CinemaChair[];
  /** The screen's ends, in the cinema's own axes, and how high its top is. */
  readonly screen: {
    readonly x0: number;
    readonly x1: number;
    readonly y: number;
  };
  readonly screenTopM: number;
  /** Every chair inside the outline, with its margin. */
  readonly fits: boolean;
}

/** Where the screen and every chair go, in the cinema's own axes. */
export function cinemaLayout(
  e: Pick<CourseElement, 'kind' | 'size' | 'seating'>,
): CinemaLayout | null {
  const seating = seatingOf(e);
  const size = sizeOf(e);
  if (!seating || !size) return null;
  const hw = size.widthM / 2;
  const hd = size.depthM / 2;
  const screenY = hd - SCREEN_IN_M;
  const perRow = seating.blocks.reduce((a, b) => a + b, 0);
  const cols = perRow + seating.aisle * (seating.blocks.length - 1);
  const chairs: CinemaChair[] = [];
  for (let r = 0; r < seating.rows; r++) {
    const letter = String.fromCharCode(65 + r);
    const y = round2(screenY - seating.firstRowM - r * seating.rowM);
    let col = 0;
    let n = 0;
    seating.blocks.forEach((count, b) => {
      if (b > 0) col += seating.aisle;
      for (let i = 0; i < count; i++) {
        n++;
        chairs.push({
          label: `${letter}${n}`,
          x: round2((col + 0.5 - cols / 2) * seating.seatM),
          y,
        });
        col++;
      }
    });
  }
  const half = CHAIR_M / 2;
  const fits = chairs.every(
    (c) =>
      Math.abs(c.x) + half <= hw - EDGE_M + 1e-6 &&
      c.y - half >= -hd + EDGE_M - 1e-6,
  );
  const screenHalf = round2(
    Math.max(1, Math.min(hw - 0.5, (cols * seating.seatM) / 2 + 0.5)),
  );
  return {
    size,
    seating,
    chairs,
    screen: { x0: -screenHalf, x1: screenHalf, y: round2(screenY) },
    screenTopM: size.heightM,
    fits,
  };
}

/** A point of the cinema's own axes on the plan, turned about its centre. */
export function cinemaToPlan(
  e: Pick<CourseElement, 'turnDeg'>,
  at: PlanPoint,
  p: { x: number; y: number },
): PlanPoint {
  const a = (turnOf(e) * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return {
    x: round2(at.x + p.x * c - p.y * s),
    y: round2(at.y + p.x * s + p.y * c),
  };
}

/**
 * The size that holds the seating with room around it: the outline grown
 * (never shrunk) to fit, the screen's height kept.
 */
export function fitCinemaSize(
  e: Pick<CourseElement, 'kind' | 'size' | 'seating'>,
): ElementSize | null {
  const s = seatingOf(e);
  const size = sizeOf(e);
  if (!s || !size) return null;
  const need = seatingNeeds(s);
  return {
    widthM: round2(Math.max(size.widthM, need.widthM + 1)),
    depthM: round2(Math.max(size.depthM, need.depthM + 1)),
    heightM: size.heightM,
  };
}
