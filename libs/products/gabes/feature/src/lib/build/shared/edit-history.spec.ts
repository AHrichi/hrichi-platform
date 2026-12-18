import { describe, expect, it } from 'vitest';
import type { CourseElement, Palm } from '@ah/products/gabes/domain';
import {
  EditHistory,
  type HistoryStore,
  sameRecord,
  typingIn,
  UNDO_KEEP_MS,
  undoKey,
  type UndoShelf,
} from './edit-history';

function fakeStore() {
  const elements = new Map<string, CourseElement>();
  const palms = new Map<string, Palm>();
  const store: HistoryStore = {
    record: (async (kind: string, data: CourseElement | Palm) => {
      if (kind === 'element.saved')
        elements.set(data.id, data as CourseElement);
      else palms.set(data.id, data as Palm);
    }) as HistoryStore['record'],
    elementNow: (id) => elements.get(id) ?? null,
    palmNow: (id) => palms.get(id) ?? null,
  };
  return { store, elements, palms };
}

const el = (id: string, x: number): CourseElement =>
  ({
    id,
    code: id,
    name: '',
    kind: 'toilet',
    stage: 'planned',
    palmIds: [],
    at: { x, y: 0 },
  }) as CourseElement;

describe('EditHistory', () => {
  it('takes a move back and does it again', async () => {
    const { store, elements } = fakeStore();
    await store.record('element.saved', el('a', 0));
    const h = new EditHistory(store);
    await h.track('Moved a', (save) => save.element(el('a', 5)));
    expect(h.canUndo()).toBe(true);
    expect(h.undoLabel()).toBe('Moved a');

    expect(await h.undo()).toEqual({ label: 'Moved a', done: true });
    expect(elements.get('a')?.at?.x).toBe(0);
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(true);

    expect(await h.redo()).toEqual({ label: 'Moved a', done: true });
    expect(elements.get('a')?.at?.x).toBe(5);
    expect(h.canRedo()).toBe(false);
  });

  it('deletes what an undone step added, and a new change drops the redo', async () => {
    const { store, elements } = fakeStore();
    const h = new EditHistory(store);
    await h.track('Added b', (save) => save.element(el('b', 1)));
    await h.undo();
    expect(elements.get('b')?.deletedAt).toBeTruthy();

    await h.track('Added c', (save) => save.element(el('c', 2)));
    expect(h.canRedo()).toBe(false);
  });

  it('keeps several saves of one action as one step, back to the first before', async () => {
    const { store, elements, palms } = fakeStore();
    await store.record('element.saved', el('a', 0));
    const h = new EditHistory(store);
    await h.track('Twice', async (save) => {
      await save.element(el('a', 1));
      await save.element(el('a', 2));
      await save.palm({ id: 'p', code: 'P-01' } as Palm);
    });
    await h.undo();
    expect(elements.get('a')?.at?.x).toBe(0);
    expect(palms.get('p')?.deletedAt).toBeTruthy();
    await h.redo();
    expect(elements.get('a')?.at?.x).toBe(2);
  });

  it('joins quick changes of one field into one step', async () => {
    const { store, elements } = fakeStore();
    await store.record('element.saved', el('a', 0));
    const h = new EditHistory(store);
    for (const x of [4, 4.2]) {
      await h.track('Resized', (save) => save.element(el('a', x)), 'w:a');
    }
    await h.undo();
    expect(elements.get('a')?.at?.x).toBe(0);
    expect(h.canUndo()).toBe(false);
  });

  it('records no step when nothing was saved', async () => {
    const { store } = fakeStore();
    const h = new EditHistory(store);
    await h.track('Nothing', async () => undefined);
    expect(h.canUndo()).toBe(false);
  });
});

function fakeShelf(): UndoShelf & { kept: Map<string, string> } {
  const kept = new Map<string, string>();
  return {
    kept,
    load: (k) => kept.get(k) ?? null,
    save: (k, v) => {
      kept.set(k, v);
      return true;
    },
  };
}

describe('EditHistory kept after a reload', () => {
  it('brings the steps back for the same page and person', async () => {
    const { store, elements } = fakeStore();
    const shelf = fakeShelf();
    await store.record('element.saved', el('a', 0));
    const first = new EditHistory(store, 50, shelf);
    first.attach('plan:me');
    await first.track('Moved a', (save) => save.element(el('a', 5)));

    // The page opens again: a new history, the same key.
    const again = new EditHistory(store, 50, shelf);
    again.attach('plan:me');
    expect(again.canUndo()).toBe(true);
    expect(again.undoLabel()).toBe('Moved a');
    expect((await again.undo())?.done).toBe(true);
    expect(elements.get('a')?.at?.x).toBe(0);

    const other = new EditHistory(store, 50, shelf);
    other.attach('plan:someone-else');
    expect(other.canUndo()).toBe(false);
  });

  it('leaves alone what was changed since, and drops the step', async () => {
    const { store, elements } = fakeStore();
    await store.record('element.saved', el('a', 0));
    const h = new EditHistory(store, 50, fakeShelf());
    h.attach('plan:me');
    await h.track('Moved b', (save) => save.element(el('b', 1)));
    await h.track('Moved a first', (save) => save.element(el('a', 3)));
    await h.track('Moved a', (save) => save.element(el('a', 5)));
    // Another phone moves it again.
    await store.record('element.saved', el('a', 9));
    expect(await h.undo()).toEqual({ label: 'Moved a', done: false });
    expect(elements.get('a')?.at?.x).toBe(9);
    // The earlier step on a goes too; the one on b stays.
    expect(h.undoLabel()).toBe('Moved b');
    expect(h.canRedo()).toBe(false);
  });

  it('forgets steps older than a week, and anything unreadable', async () => {
    const { store } = fakeStore();
    const shelf = fakeShelf();
    const h = new EditHistory(store, 50, shelf);
    h.attach('k');
    await h.track('Added b', (save) => save.element(el('b', 1)));
    const later = new EditHistory(store, 50, shelf);
    later.attach('k', Date.now() + UNDO_KEEP_MS + 1000);
    expect(later.canUndo()).toBe(false);

    shelf.kept.set('bad', '{"v":1,"past":[{"label":3}]}');
    const bad = new EditHistory(store, 50, shelf);
    bad.attach('bad');
    expect(bad.canUndo()).toBe(false);
  });

  it('compares records whatever their field order, an empty field as none', () => {
    expect(sameRecord({ a: 1, b: null }, { a: 1 })).toBe(true);
    expect(sameRecord({ a: 1, c: [1, 2] }, { c: [1, 2], a: 1 })).toBe(true);
    expect(sameRecord({ a: 1 }, { a: 2 })).toBe(false);
  });
});

describe('undo keys', () => {
  const key = (k: string, o: Partial<KeyboardEvent> = {}) =>
    ({
      key: k,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      altKey: false,
      ...o,
    }) as KeyboardEvent;

  it('reads Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y and ⌘', () => {
    expect(undoKey(key('z', { ctrlKey: true }))).toBe('undo');
    expect(undoKey(key('Z', { ctrlKey: true, shiftKey: true }))).toBe('redo');
    expect(undoKey(key('y', { metaKey: true }))).toBe('redo');
    expect(undoKey(key('z'))).toBeNull();
  });

  it('leaves typing in a field alone', () => {
    const input = document.createElement('input');
    expect(typingIn(input)).toBe(true);
    expect(typingIn(document.createElement('div'))).toBe(false);
  });
});
