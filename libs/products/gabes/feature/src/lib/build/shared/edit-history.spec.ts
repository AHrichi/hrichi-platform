import { describe, expect, it } from 'vitest';
import type { CourseElement, Palm } from '@ah/products/gabes/domain';
import {
  EditHistory,
  type HistoryStore,
  typingIn,
  undoKey,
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

    expect(await h.undo()).toBe('Moved a');
    expect(elements.get('a')?.at?.x).toBe(0);
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(true);

    expect(await h.redo()).toBe('Moved a');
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
