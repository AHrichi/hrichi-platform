import { describe, expect, it } from 'vitest';
import { canRecord } from './crew';
import { elementFile } from './element-file';
import { conflicts, latestSaves, recordKey } from './event-conflicts';
import { type BuildEvent, buildEvent, foldBuild } from './events';
import type { CourseElement } from './models';
import { crewHours, diaryActivity } from './site-diary';
import {
  type UpkeepDone,
  type UpkeepTask,
  upkeepClosed,
  upkeepOf,
  upkeepView,
} from './upkeep';

const at = (day: string) => new Date(`${day}T12:00:00`);

const task = (over: Partial<UpkeepTask> = {}): UpkeepTask => ({
  id: 't1',
  elementId: 'e1',
  kind: 'clips-torque',
  label: 'Re-torque the clips',
  firstAfterDays: 7,
  everyDays: 30,
  source: 'Maker, p. 12',
  ...over,
});

const done = (over: Partial<UpkeepDone> = {}): UpkeepDone => ({
  id: 'd1',
  taskId: 't1',
  elementId: 'e1',
  on: '2026-12-08',
  ok: true,
  note: '',
  photoIds: [],
  ...over,
});

const element = (over: Partial<CourseElement> = {}): CourseElement =>
  ({
    id: 'e1',
    code: 'Z-01',
    name: 'Zip line',
    kind: 'zipline',
    stage: 'checked',
    palmIds: [],
    plan: [],
    note: '',
    photoIds: ['ph-e'],
    firstLoadOn: '2026-12-01',
    ...over,
  }) as CourseElement;

describe('upkeep', () => {
  it('waits for the first load', () => {
    expect(upkeepView(task(), null, [], at('2026-12-20')).status).toBe(
      'not-loaded',
    );
  });

  it('is due some days after the first load, then every so often', () => {
    const first = upkeepView(task(), '2026-12-01', [], at('2026-12-03'));
    expect(first).toMatchObject({ status: 'ok', due: '2026-12-08' });
    expect(upkeepView(task(), '2026-12-01', [], at('2026-12-06')).status).toBe(
      'soon',
    );
    expect(upkeepView(task(), '2026-12-01', [], at('2026-12-09')).status).toBe(
      'overdue',
    );
    const after = upkeepView(task(), '2026-12-01', [done()], at('2026-12-09'));
    expect(after).toMatchObject({ status: 'ok', due: '2027-01-07' });
  });

  it('does not count a failed check as done', () => {
    const v = upkeepView(
      task(),
      '2026-12-01',
      [done({ ok: false })],
      at('2026-12-09'),
    );
    expect(v.status).toBe('overdue');
    expect(v.history).toHaveLength(1);
  });

  it('asks for an interval rather than inventing one', () => {
    const t = task({ firstAfterDays: null, everyDays: null });
    expect(upkeepView(t, '2026-12-01', [], at('2026-12-09')).status).toBe(
      'no-interval',
    );
  });

  it('finishes a one-off check', () => {
    const t = task({ everyDays: null });
    expect(upkeepView(t, '2026-12-01', [done()], at('2027-03-01')).status).toBe(
      'finished',
    );
  });

  it('closes the element while a check is overdue', () => {
    const views = upkeepOf(
      element(),
      [task(), task({ id: 't2', deletedAt: '2026-12-02T00:00:00Z' })],
      [],
      at('2026-12-10'),
    );
    expect(views).toHaveLength(1);
    expect(upkeepClosed(views)).toBe(true);
  });
});

const ev = (
  id: string,
  atIso: string,
  e: Omit<BuildEvent, 'id' | 'at'>,
): BuildEvent => ({ ...e, id, at: atIso }) as BuildEvent;

describe('site diary', () => {
  it('counts what was recorded that day, by kind and person', () => {
    const events = [
      buildEvent('a', 'upkeep.done', '2026-12-08T09:00:00', 'ali', done()),
      buildEvent(
        'b',
        'upkeep.done',
        '2026-12-08T10:00:00',
        'sami',
        done({ id: 'd2' }),
      ),
      buildEvent(
        'c',
        'upkeep.done',
        '2026-12-09T10:00:00',
        'ali',
        done({ id: 'd3' }),
      ),
    ];
    expect(diaryActivity(events, '2026-12-08')).toEqual([
      { kind: 'upkeep.done', count: 2, by: ['ali', 'sami'] },
    ]);
  });

  it('adds up the hours noted', () => {
    expect(
      crewHours([
        { name: 'Ali', hours: 8, task: '' },
        { name: 'Sami', hours: null, task: '' },
        { name: 'Nour', hours: 4.5, task: '' },
      ]),
    ).toBe(12.5);
  });
});

describe('crew', () => {
  it('lets the crew record what they see, not decide', () => {
    expect(canRecord('inspection.saved', false)).toBe(true);
    expect(canRecord('upkeep.done', false)).toBe(true);
    expect(canRecord('signoff.saved', false)).toBe(false);
    expect(canRecord('handover.done', false)).toBe(false);
    expect(canRecord('upkeep.saved', false)).toBe(false);
    expect(canRecord('signoff.saved', true)).toBe(true);
  });
});

describe('conflicts', () => {
  const save = (id: string, t: string, name: string, base?: string | null) =>
    buildEvent(
      id,
      'upkeep.saved',
      `2026-12-08T${t}:00Z`,
      'x',
      task({ label: name }),
      base,
    );

  it('keys records, and skips movements', () => {
    expect(recordKey(save('a', '09', 'A'))).toBe('upkeep.saved:t1');
    expect(
      latestSaves([save('a', '09', 'A'), save('b', '10', 'B')]).get(
        'upkeep.saved:t1',
      )?.id,
    ).toBe('b');
  });

  it('finds two edits made from the same version', () => {
    const first = save('a', '09', 'A', null);
    const phone1 = save('b', '10', 'B', 'a');
    const phone2 = save('c', '11', 'C', 'a');
    const found = conflicts([phone2, first, phone1]);
    expect(found).toHaveLength(1);
    expect(found[0]?.kept.id).toBe('c');
    expect(found[0]?.lost.id).toBe('b');
  });

  it('is quiet for edits in a row and for older events', () => {
    expect(
      conflicts([
        save('a', '09', 'A', null),
        save('b', '10', 'B', 'a'),
        save('c', '11', 'C', 'b'),
        save('d', '12', 'D'),
      ]),
    ).toEqual([]);
  });
});

describe('element file', () => {
  it('gathers the element and its records', () => {
    const events: BuildEvent[] = [
      ev('1', '2026-12-01T08:00:00Z', {
        kind: 'element.saved',
        by: null,
        data: element(),
      }),
      ev('2', '2026-12-01T09:00:00Z', {
        kind: 'upkeep.saved',
        by: null,
        data: task(),
      }),
      ev('3', '2026-12-08T09:00:00Z', {
        kind: 'upkeep.done',
        by: null,
        data: done({ photoIds: ['ph-d', 'ph-e'] }),
      }),
      ev('4', '2026-12-08T10:00:00Z', {
        kind: 'reading.saved',
        by: null,
        data: {
          id: 'r1',
          kind: 'tension',
          value: 5.3,
          value2: 1.2,
          accuracy: null,
          palmId: null,
          elementId: 'e1',
          label: '',
          at: '2026-12-08T10:00:00Z',
        },
      }),
    ];
    const file = elementFile(foldBuild(events), 'e1', at('2026-12-09'));
    expect(file?.readings).toHaveLength(1);
    expect(file?.upkeep[0]?.status).toBe('ok');
    expect(file?.photoIds).toEqual(['ph-e', 'ph-d']);
    expect(file?.handover).toBeNull();
    expect(elementFile(foldBuild(events), 'nope', at('2026-12-09'))).toBeNull();
  });
});
