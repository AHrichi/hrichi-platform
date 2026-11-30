import {
  checkFromChecklist,
  checklistFor,
  checklistResult,
  type Draft,
} from './checklist';
import type { ChecklistItem } from './models';

const item = (
  id: string,
  position: number,
  kind: ChecklistItem['kind'] = 'opening',
): ChecklistItem => ({
  id,
  activityId: 'zip',
  kind,
  position,
  text: { ar: `بند ${id}`, fr: `Point ${id}`, en: `Item ${id}` },
});

const ITEMS = [item('b', 1), item('a', 0), item('c', 0, 'closing')];
const OPENING = checklistFor(ITEMS, 'zip', 'opening');

const drafts = (entries: Record<string, Draft>) =>
  new Map(Object.entries(entries));

describe('checklistFor', () => {
  it('keeps one activity and kind, in order', () => {
    expect(OPENING.map((i) => i.id)).toEqual(['a', 'b']);
    expect(checklistFor(ITEMS, 'zip', 'closing').map((i) => i.id)).toEqual([
      'c',
    ]);
    expect(checklistFor(ITEMS, 'archery', 'opening')).toEqual([]);
  });
});

describe('checklistResult', () => {
  it('passes when every item is OK', () => {
    const result = checklistResult(
      OPENING,
      drafts({ a: { ok: true, note: '' }, b: { ok: true, note: '' } }),
    );
    expect(result).toMatchObject({ complete: true, passed: true, failed: [] });
  });

  it('lists what is still unanswered', () => {
    const result = checklistResult(
      OPENING,
      drafts({ a: { ok: true, note: '' }, b: { ok: null, note: '' } }),
    );
    expect(result).toMatchObject({
      complete: false,
      passed: false,
      unanswered: ['b'],
    });
  });

  it('needs a note for every item that is not OK', () => {
    const noNote = checklistResult(
      OPENING,
      drafts({ a: { ok: true, note: '' }, b: { ok: false, note: '  ' } }),
    );
    expect(noNote).toMatchObject({
      complete: false,
      needsNote: ['b'],
      failed: ['b'],
    });

    const withNote = checklistResult(
      OPENING,
      drafts({
        a: { ok: true, note: '' },
        b: { ok: false, note: 'Frayed lanyard' },
      }),
    );
    expect(withNote).toMatchObject({
      complete: true,
      passed: false,
      failed: ['b'],
    });
  });

  it('never completes an empty checklist (fail-safe)', () => {
    expect(checklistResult([], new Map())).toMatchObject({
      empty: true,
      complete: false,
      passed: false,
    });
  });
});

describe('checkFromChecklist', () => {
  const base = {
    id: 'check-1',
    activityId: 'zip',
    kind: 'opening' as const,
    items: OPENING,
    at: '2026-12-01T08:00:00.000Z',
    by: 'staff-1',
  };

  it('records the answers with the words as they were', () => {
    const check = checkFromChecklist({
      ...base,
      drafts: drafts({
        a: { ok: true, note: '' },
        b: { ok: false, note: ' Frayed lanyard ' },
      }),
    });
    expect(check.passed).toBe(false);
    expect(check.answers).toEqual([
      { itemId: 'a', text: OPENING[0]?.text, ok: true },
      {
        itemId: 'b',
        text: OPENING[1]?.text,
        ok: false,
        note: 'Frayed lanyard',
      },
    ]);
  });

  it('refuses an unfinished checklist', () => {
    expect(() =>
      checkFromChecklist({
        ...base,
        drafts: drafts({ a: { ok: true, note: '' } }),
      }),
    ).toThrow(/not complete/);
  });
});
