import { type BuildEvent, eventOrder } from './events';

/**
 * Which record an event saves, or null when it adds instead of replacing
 * (stock movements). Two saves with one key are versions of one record.
 */
export function recordKey(e: BuildEvent): string | null {
  switch (e.kind) {
    case 'movement.recorded':
    case 'task.progress':
      return null;
    case 'limits.saved':
      return `${e.kind}:${e.data.task}`;
    case 'guide.approved':
      return `${e.kind}:${e.data.guideId}:${e.data.lang}`;
    case 'handover.done':
      return `${e.kind}:${e.data.elementId}`;
    default:
      return `${e.kind}:${e.data.id}`;
  }
}

/** The latest save of each record: what a new edit replaces. */
export function latestSaves(
  events: readonly BuildEvent[],
): ReadonlyMap<string, BuildEvent> {
  const latest = new Map<string, BuildEvent>();
  for (const e of [...events].sort(eventOrder)) {
    const key = recordKey(e);
    if (key) latest.set(key, e);
  }
  return latest;
}

/**
 * Two phones edited one record from the same version: the later save was
 * kept (as always), and the other is still in the log. Only events that
 * say what they replaced (`base`) are checked, so older ones never are.
 */
export interface Conflict {
  readonly key: string;
  readonly kept: BuildEvent;
  readonly lost: BuildEvent;
}

export function conflicts(events: readonly BuildEvent[]): Conflict[] {
  const latest = new Map<string, BuildEvent>();
  const seen = new Set<string>();
  const found: Conflict[] = [];
  for (const e of [...events].sort(eventOrder)) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    const key = recordKey(e);
    if (!key) continue;
    const before = latest.get(key);
    if (e.base !== undefined && before && e.base !== before.id) {
      found.push({ key, kept: e, lost: before });
    }
    latest.set(key, e);
  }
  return found;
}
