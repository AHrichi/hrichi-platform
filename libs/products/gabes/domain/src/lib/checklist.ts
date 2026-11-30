import type {
  ChecklistAnswer,
  ChecklistItem,
  ChecklistKind,
  CheckEvent,
} from './models';

/** An activity's checklist of one kind, in order. */
export function checklistFor(
  items: readonly ChecklistItem[],
  activityId: string,
  kind: ChecklistKind,
): ChecklistItem[] {
  return items
    .filter((i) => i.activityId === activityId && i.kind === kind)
    .sort((a, b) => a.position - b.position);
}

/** An answer in progress: `ok` is null until someone picks. */
export interface Draft {
  readonly ok: boolean | null;
  readonly note: string;
}

export interface ChecklistResult {
  /** Every item answered, every "not OK" explained, and the list isn't empty. */
  readonly complete: boolean;
  /** Complete, and every item OK. */
  readonly passed: boolean;
  /** No items: the venue hasn't written this checklist yet. */
  readonly empty: boolean;
  readonly unanswered: readonly string[];
  /** "Not OK" items still waiting for a note. */
  readonly needsNote: readonly string[];
  readonly failed: readonly string[];
}

/**
 * Where a checklist stands. Fail-safe: an empty checklist is never
 * complete, so an activity can't open on a list nobody wrote.
 */
export function checklistResult(
  items: readonly ChecklistItem[],
  drafts: ReadonlyMap<string, Draft>,
): ChecklistResult {
  const unanswered: string[] = [];
  const needsNote: string[] = [];
  const failed: string[] = [];
  for (const item of items) {
    const draft = drafts.get(item.id);
    if (!draft || draft.ok === null) {
      unanswered.push(item.id);
    } else if (!draft.ok) {
      failed.push(item.id);
      if (draft.note.trim() === '') needsNote.push(item.id);
    }
  }
  const empty = items.length === 0;
  const complete = !empty && unanswered.length === 0 && needsNote.length === 0;
  return {
    complete,
    passed: complete && failed.length === 0,
    empty,
    unanswered,
    needsNote,
    failed,
  };
}

export interface ChecklistSubmission {
  readonly id: string;
  readonly activityId: string;
  readonly kind: ChecklistKind;
  readonly items: readonly ChecklistItem[];
  readonly drafts: ReadonlyMap<string, Draft>;
  readonly at: string;
  readonly by: string;
}

/** The check a finished checklist records; throws if it isn't complete. */
export function checkFromChecklist(s: ChecklistSubmission): CheckEvent {
  const result = checklistResult(s.items, s.drafts);
  if (!result.complete) throw new Error('The checklist is not complete');
  const answers: ChecklistAnswer[] = s.items.map((item) => {
    const draft = s.drafts.get(item.id) as Draft;
    const note = draft.note.trim();
    return {
      itemId: item.id,
      text: item.text,
      ok: draft.ok === true,
      ...(note ? { note } : {}),
    };
  });
  return {
    id: s.id,
    activityId: s.activityId,
    kind: s.kind,
    passed: result.passed,
    at: s.at,
    by: s.by,
    answers,
  };
}
