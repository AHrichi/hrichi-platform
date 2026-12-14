import type { EquipmentDraft } from '../equipment';
import {
  type CourseElement,
  ELEMENT_STAGES,
  type ElementKind,
  type ElementStage,
  type PlanLine,
  type PlanPoint,
  SITE_KINDS,
} from './models';
import type { PalmState } from './palms';
import { blockingPalms } from './palms';
import type { BillLine } from './stock';

/** The element form, as typed. */
export interface ElementDraft {
  readonly id: string | null;
  readonly code: string;
  readonly name: string;
  readonly kind: ElementKind;
  readonly stage: ElementStage;
  readonly palmIds: readonly string[];
  readonly plan: readonly { itemId: string; quantity: string }[];
  readonly note: string;
}

export function elementDraftOf(e: CourseElement | null): ElementDraft {
  return e
    ? {
        id: e.id,
        code: e.code,
        name: e.name,
        kind: e.kind,
        stage: e.stage,
        palmIds: e.palmIds,
        plan: e.plan.map((p) => ({
          itemId: p.itemId,
          quantity: String(p.quantity),
        })),
        note: e.note,
      }
    : {
        id: null,
        code: '',
        name: '',
        kind: 'platform',
        stage: 'planned',
        palmIds: [],
        plan: [],
        note: '',
      };
}

export type ElementProblem = 'missing-code' | 'duplicate-code' | 'bad-plan';

const CODE = /^[\p{L}\p{N}][\p{L}\p{N} ._/-]{0,23}$/u;

export function elementProblems(
  d: ElementDraft,
  others: Iterable<CourseElement>,
): ElementProblem[] {
  const problems: ElementProblem[] = [];
  const code = d.code.trim();
  if (!CODE.test(code)) problems.push('missing-code');
  else {
    for (const o of others) {
      if (o.id !== d.id && o.code.toLowerCase() === code.toLowerCase()) {
        problems.push('duplicate-code');
        break;
      }
    }
  }
  if (
    d.plan.some((p) => {
      const q = Number(p.quantity.trim().replace(',', '.'));
      return !p.itemId || !Number.isFinite(q) || q <= 0;
    })
  ) {
    problems.push('bad-plan');
  }
  return problems;
}

export function elementFromDraft(
  d: ElementDraft,
  id: string,
  photoIds: readonly string[] = [],
  at: PlanPoint | null = null,
): CourseElement {
  const plan: PlanLine[] = d.plan.map((p) => ({
    itemId: p.itemId,
    quantity: Number(p.quantity.trim().replace(',', '.')),
  }));
  return {
    id,
    code: d.code.trim(),
    name: d.name.trim(),
    kind: d.kind,
    stage: d.stage,
    palmIds: [...new Set(d.palmIds)],
    plan,
    note: d.note.trim(),
    photoIds,
    at,
  };
}

/** Why an element can't be handed over to the park yet. */
export type HandoverBlocker =
  | 'not-checked'
  | 'palms-not-signed'
  | 'materials-missing'
  /** A pour into it hasn't passed its 28-day cubes. */
  | 'concrete-not-passed'
  | 'already-handed-over';

export function handoverBlockers(
  element: CourseElement,
  palmStates: ReadonlyMap<string, PalmState>,
  bill: readonly BillLine[],
  /** False while a pour into it hasn't passed at 28 days. */
  concreteOk = true,
): HandoverBlocker[] {
  if (element.stage === 'handed-over') return ['already-handed-over'];
  const out: HandoverBlocker[] = [];
  if (element.stage !== 'checked') out.push('not-checked');
  if (blockingPalms(element, palmStates).length > 0)
    out.push('palms-not-signed');
  if (bill.some((l) => l.toGo > 0)) out.push('materials-missing');
  if (!concreteOk) out.push('concrete-not-passed');
  return out;
}

/** The next stage forward, or null at the end. */
export function nextStage(stage: ElementStage): ElementStage | null {
  const i = ELEMENT_STAGES.indexOf(stage);
  return i >= 0 && i < ELEMENT_STAGES.length - 2
    ? (ELEMENT_STAGES[i + 1] as ElementStage)
    : null;
}

/**
 * The register entry a handed-over element starts with: its code as the
 * tag, and the check interval left for the owner to fill in from the
 * course designer's maintenance plan (never guessed here).
 */
export function equipmentDraftForHandover(
  element: CourseElement,
): EquipmentDraft {
  return {
    id: null,
    kind: 'other',
    label: element.code.slice(0, 24),
    activityId: null,
    checkEveryDays: '',
    checkEveryRides: '',
    retireOn: '',
  };
}

/** Elements by stage, for the progress bar on the build home. */
export function progress(
  elements: Iterable<CourseElement>,
): Record<ElementStage, number> {
  const counts: Record<ElementStage, number> = {
    planned: 0,
    building: 0,
    built: 0,
    checked: 0,
    'handed-over': 0,
  };
  for (const e of elements) if (!SITE_KINDS.has(e.kind)) counts[e.stage] += 1;
  return counts;
}
