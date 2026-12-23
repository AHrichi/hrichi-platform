import type { BuildEventKind } from './events';

/**
 * The crew (`build.record`) record what they see and do on site; decisions
 * stay with the owner (`build.manage`): sign-offs, handover, permits,
 * guides, element and palm records, calculations, limits, the upkeep
 * plan and the task plan. Anyone may take a task forward (ADR-0054). The
 * database enforces the same list.
 */
export const CREW_KINDS: readonly BuildEventKind[] = [
  'movement.recorded',
  'reading.saved',
  'pour.saved',
  'inspection.saved',
  'upkeep.done',
  'task.progress',
];

const CREW = new Set<BuildEventKind>(CREW_KINDS);

export function canRecord(kind: BuildEventKind, manager: boolean): boolean {
  return manager || CREW.has(kind);
}
