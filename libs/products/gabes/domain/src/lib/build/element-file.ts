import type { BuildState } from './events';
import type {
  CourseElement,
  Handover,
  Palm,
  Permit,
  Reading,
  SavedCalc,
  SignOff,
} from './models';
import { currentSignOff } from './palms';
import {
  type Inspection,
  inspectionsOf,
  type Pour,
  pourView,
  type PourView,
} from './site-records';
import { upkeepOf, type UpkeepView } from './upkeep';

/**
 * Everything recorded about one element, in one place: the file handed to
 * the assessor, the insurer or the authorities at handover (EN 15567-1
 * expects the build to be documented). It only gathers what was recorded;
 * an empty section says so rather than being left out.
 */
export interface ElementFile {
  readonly element: CourseElement;
  readonly palms: readonly {
    readonly palm: Palm;
    readonly signOff: SignOff | null;
  }[];
  /** Newest first. */
  readonly calcs: readonly SavedCalc[];
  readonly readings: readonly Reading[];
  readonly pours: readonly PourView[];
  readonly inspections: readonly Inspection[];
  readonly upkeep: readonly UpkeepView[];
  readonly permits: readonly Permit[];
  readonly handover: Handover | null;
  /** Every photo of the element and its records, without repeats. */
  readonly photoIds: readonly string[];
}

export function elementFile(
  state: BuildState,
  elementId: string,
  now: Date,
): ElementFile | null {
  const element = state.elements.get(elementId);
  if (!element) return null;
  const palms = element.palmIds.flatMap((id) => {
    const palm = state.palms.get(id);
    return palm
      ? [{ palm, signOff: currentSignOff(state.signOffs.values(), id) }]
      : [];
  });
  const mine = <T extends { readonly elementId: string | null }>(
    values: Iterable<T>,
  ): T[] => [...values].filter((v) => v.elementId === elementId);
  const calcs = mine(state.calcs.values()).sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  const readings = mine(state.readings.values()).sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  const pours = mine<Pour>(state.pours.values())
    .sort((a, b) => b.pouredOn.localeCompare(a.pouredOn))
    .map((p) => pourView(p, now));
  const inspections = inspectionsOf(elementId, state.inspections.values());
  const upkeep = upkeepOf(
    element,
    state.upkeep.values(),
    state.upkeepDone.values(),
    now,
  );
  const permits = mine(state.permits.values()).sort((a, b) =>
    b.startsAt.localeCompare(a.startsAt),
  );
  const photoIds = [
    ...new Set([
      ...element.photoIds,
      ...pours.flatMap((p) => p.pour.photoIds),
      ...inspections.flatMap((i) => i.photoIds),
      ...upkeep.flatMap((u) => u.history.flatMap((d) => d.photoIds)),
    ]),
  ];
  return {
    element,
    palms,
    calcs,
    readings,
    pours,
    inspections,
    upkeep,
    permits,
    handover: state.handovers.get(elementId) ?? null,
    photoIds,
  };
}
