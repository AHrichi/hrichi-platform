import { type RopeConstruction, ropeWeightKgPerM } from './rope';

/**
 * Checks between a calculator's values, shown under the value they are
 * about while typing (ADR-0037). An `error` can't be right (a low anchor
 * under its own ground); a `warn` is unusual enough to look at again (a
 * beam laid flat). They never change a value: the owner does.
 */
export interface InputIssue {
  readonly id: InputIssueId;
  readonly severity: 'error' | 'warn';
  /** Numbers the message needs, e.g. the largest value allowed. */
  readonly args: readonly number[];
}

export type InputIssueId =
  | 'below-own-ground'
  | 'sag-too-deep'
  | 'at-least-one'
  | 'weight-unlike-rope'
  | 'feet-on-ground'
  | 'laid-flat'
  | 'ratio-low'
  | 'high-for-timber'
  | 'e-unusual'
  | 'thin-throat'
  | 'too-short'
  | 'beta-range'
  | 'fu-unusual'
  | 'wc-unusual'
  | 'whole-number'
  | 'turn-back-short'
  | 'hollow-too-big'
  | 'wider-higher'
  | 'attach-above-palm'
  | 'lean-too-big'
  | 'deep-footing'
  | 'angle-range'
  | 'cover-needs-soil'
  | 'friction-unusual'
  | 'unit-weight-unusual';

type Values = Readonly<Record<string, number | null | undefined>>;
export type InputIssues = Readonly<Record<string, InputIssue>>;

const err = (id: InputIssueId, ...args: number[]): InputIssue => ({
  id,
  severity: 'error',
  args,
});
const warn = (id: InputIssueId, ...args: number[]): InputIssue => ({
  id,
  severity: 'warn',
  args,
});
const has = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v);
const round2 = (n: number) => Math.round(n * 100) / 100;

export function cableIssues(
  v: Values,
  rope?: { construction: RopeConstruction | null; diameterMm: number | null },
): InputIssues {
  const out: Record<string, InputIssue> = {};
  const { span, high, drop, sag, hang, dynamic, required, weight } = v;
  const groundDrop = has(v['groundDrop']) ? v['groundDrop'] : 0;
  if (has(high) && has(drop) && drop >= high + groundDrop) {
    // The low anchor would be at or under its own ground.
    out['drop'] = err('below-own-ground', round2(high + groundDrop));
  }
  if (has(span) && has(sag) && sag >= span / 2) {
    out['sag'] = err('sag-too-deep', round2(span / 2));
  }
  if (has(hang) && has(high) && hang >= high) {
    out['hang'] = err('feet-on-ground', round2(high));
  }
  if (has(dynamic) && dynamic < 1) out['dynamic'] = err('at-least-one');
  if (has(required) && required > 0 && required < 1) {
    out['required'] = err('at-least-one');
  }
  if (has(weight) && rope?.construction && has(rope.diameterMm)) {
    const est = ropeWeightKgPerM(rope.construction, rope.diameterMm);
    // Off by more than a quarter: the wrong row of the datasheet, or kg/100 m.
    if (est && Math.abs(weight - est) / est > 0.25) {
      out['weight'] = warn('weight-unlike-rope', round2(est));
    }
  }
  return out;
}

export function clipIssues(v: Values): InputIssues {
  const out: Record<string, InputIssue> = {};
  const { count, turnBack, saddle } = v;
  if (has(count) && (!Number.isInteger(count) || count < 2)) {
    out['count'] = err('whole-number', 2);
  }
  if (has(turnBack) && has(saddle) && turnBack <= 2 * saddle) {
    out['turnBack'] = err('turn-back-short', round2(2 * saddle));
  }
  return out;
}

export function timberIssues(v: Values): InputIssues {
  const out: Record<string, InputIssue> = {};
  const { width, depth, ratio, allowable, e, shear } = v;
  if (has(width) && has(depth) && depth < width) {
    out['depth'] = warn('laid-flat');
  }
  // Span over 100 sags more than anything walked on; 0.003 was meant as 300.
  if (has(ratio) && ratio < 100) out['ratio'] = warn('ratio-low', 100);
  if (has(allowable) && allowable > 60) {
    out['allowable'] = warn('high-for-timber', 60);
  }
  if (has(shear) && shear > 10) out['shear'] = warn('high-for-timber', 10);
  if (has(e) && (e < 4000 || e > 25000))
    out['e'] = warn('e-unusual', 4000, 25000);
  return out;
}

export function weldIssues(v: Values): InputIssues {
  const out: Record<string, InputIssue> = {};
  const { leg, length, betaW, gamma, fu } = v;
  if (has(leg)) {
    const throat = leg * Math.SQRT1_2;
    if (throat < 3) out['leg'] = warn('thin-throat', round2(3 / Math.SQRT1_2));
    if (has(length)) {
      const min = Math.max(30, 6 * throat);
      if (length < min) out['length'] = warn('too-short', round2(min));
    }
  }
  if (has(betaW) && (betaW < 0.8 || betaW > 1)) {
    out['betaW'] = err('beta-range', 0.8, 1);
  }
  if (has(gamma) && gamma < 1) out['gamma'] = err('at-least-one');
  if (has(fu) && (fu < 300 || fu > 800))
    out['fu'] = warn('fu-unusual', 300, 800);
  return out;
}

export function anchorIssues(v: Values): InputIssues {
  const out: Record<string, InputIssue> = {};
  const { angle, cover, soil, friction, concrete, factor } = v;
  if (has(angle) && (angle < 0 || angle > 90))
    out['angle'] = err('angle-range', 0, 90);
  if (has(cover) && cover > 0 && !(has(soil) && soil > 0))
    out['soil'] = err('cover-needs-soil');
  if (has(friction) && (friction < 0.2 || friction > 0.8))
    out['friction'] = warn('friction-unusual', 0.2, 0.8);
  if (has(concrete) && (concrete < 20 || concrete > 26))
    out['concrete'] = warn('unit-weight-unusual', 20, 26);
  if (has(soil) && soil > 0 && (soil < 14 || soil > 22))
    out['soil'] = warn('unit-weight-unusual', 14, 22);
  if (has(factor) && factor < 1) out['factor'] = err('at-least-one');
  return out;
}

export function concreteIssues(v: Values): InputIssues {
  const out: Record<string, InputIssue> = {};
  const { water, size, depth } = v;
  if (has(water) && (water < 0.35 || water > 0.7)) {
    out['water'] = warn('wc-unusual', 0.35, 0.7);
  }
  if (has(size) && has(depth) && depth > 6 * size) {
    out['depth'] = warn('deep-footing', round2(6 * size));
  }
  return out;
}

export function palmIssues(v: Values): InputIssues {
  const out: Record<string, InputIssue> = {};
  const { circBase, circAttach, hollow, attach, height, lean, gamma } = v;
  if (has(circBase) && has(hollow) && hollow >= circBase / Math.PI) {
    out['hollow'] = err('hollow-too-big', round2(circBase / Math.PI));
  }
  if (has(circBase) && has(circAttach) && circAttach > circBase * 1.2) {
    out['circAttach'] = warn('wider-higher');
  }
  if (has(attach) && has(height) && attach > height) {
    out['attach'] = err('attach-above-palm', round2(height));
  }
  if (has(lean) && lean > 30) out['lean'] = err('lean-too-big', 30);
  if (has(gamma) && gamma < 1) out['gamma'] = err('at-least-one');
  return out;
}
