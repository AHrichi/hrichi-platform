import { describe, expect, it } from 'vitest';
import type { CourseElement } from './models';
import {
  type Inspection,
  type Pour,
  dayAfter,
  elementChecklist,
  concreteReady,
  elementInspectionStatus,
  pourCalendar,
  pourView,
  poursDue,
} from './site-records';

const pour = (over: Partial<Pour> = {}): Pour => ({
  id: 'p1',
  elementId: 'e1',
  label: 'Footing T-01',
  pouredOn: '2026-12-01',
  slumpMm: 80,
  sandMoisturePct: 4,
  tempC: 24,
  specimen: 'cube-150',
  strengthClass: 'C25/30',
  made: 6,
  results: [],
  note: '',
  photoIds: [],
  ...over,
});

const at = (day: string) => new Date(`${day}T12:00:00`);

describe('pours', () => {
  it('counts the crushing days from the pour', () => {
    expect(dayAfter('2026-12-01', 28)).toBe('2026-12-29');
    const v = pourView(pour(), at('2026-12-03'));
    expect(v).toMatchObject({
      status: 'curing',
      day7: '2026-12-08',
      day28: '2026-12-29',
    });
  });

  it('says when the cubes are due', () => {
    expect(pourView(pour(), at('2026-12-08')).status).toBe('due-7');
    const with7 = pour({
      results: [{ ageDays: 7, loadsKn: [500, 520, 510], at: '2026-12-08' }],
    });
    expect(pourView(with7, at('2026-12-10')).status).toBe('curing');
    expect(pourView(with7, at('2026-12-10')).early).toBeCloseTo(22.7, 1);
    expect(pourView(with7, at('2026-12-29')).status).toBe('due-28');
  });

  it('reads the 28-day cubes against EN 206', () => {
    const ok = pour({
      results: [{ ageDays: 28, loadsKn: [765, 780, 750], at: '2026-12-29' }],
    });
    expect(pourView(ok, at('2026-12-30')).status).toBe('passed');
    const low = pour({
      results: [{ ageDays: 28, loadsKn: [600, 610, 590], at: '2026-12-29' }],
    });
    expect(pourView(low, at('2026-12-30')).status).toBe('failed');
    const noClass = pour({ strengthClass: null, results: ok.results });
    expect(pourView(noClass, at('2026-12-30')).status).toBe('no-class');
  });

  it('holds the element until every pour into it has passed', () => {
    const now = at('2026-12-30');
    const ok = pour({
      results: [{ ageDays: 28, loadsKn: [765, 780, 750], at: '2026-12-29' }],
    });
    expect(concreteReady('e1', [ok], now)).toBe(true);
    expect(concreteReady('e1', [ok, pour({ id: 'p2' })], now)).toBe(false);
    expect(concreteReady('e2', [pour()], now)).toBe(true);
    expect(
      poursDue([ok, pour({ id: 'p2' })], now).map((v) => v.pour.id),
    ).toEqual(['p2']);
  });

  it('writes a calendar file with both days', () => {
    const ics = pourCalendar(
      pour(),
      { day7: 'Crush 7, T-01', day28: 'Crush 28' },
      new Date('2026-12-01T10:00:00Z'),
    );
    expect(ics).toContain('DTSTART;VALUE=DATE:20261208');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261229');
    expect(ics).toContain('SUMMARY:Crush 7\\, T-01');
    expect(ics.split('BEGIN:VEVENT')).toHaveLength(3);
  });
});

describe('inspections', () => {
  const el = {
    id: 'e1',
    kind: 'zipline',
    stage: 'handed-over',
  } as CourseElement;
  const insp = (over: Partial<Inspection>): Inspection => ({
    id: 'i1',
    elementId: 'e1',
    kind: 'daily',
    at: '2026-12-14T08:00:00',
    checks: { cables: true, clips: true },
    note: '',
    photoIds: [],
    ...over,
  });

  it('has a checklist for every kind', () => {
    expect(elementChecklist('zipline')).toContain('brake');
    expect(elementChecklist('platform')).toContain('guardrail');
    expect(elementChecklist('toilet').length).toBeGreaterThan(0);
  });

  it('closes an element when the last inspection found a fault', () => {
    const bad = insp({
      id: 'i2',
      at: '2026-12-14T09:00:00',
      checks: { cables: true, clips: false },
    });
    expect(
      elementInspectionStatus(el, [insp({}), bad], at('2026-12-14')).closed,
    ).toBe(true);
    const fixed = insp({ id: 'i3', at: '2026-12-14T11:00:00' });
    expect(
      elementInspectionStatus(el, [insp({}), bad, fixed], at('2026-12-14'))
        .closed,
    ).toBe(false);
  });

  it('asks for the daily check on open elements', () => {
    expect(
      elementInspectionStatus(el, [insp({})], at('2026-12-15')).dueToday,
    ).toBe(true);
    expect(
      elementInspectionStatus(el, [insp({})], at('2026-12-14')).dueToday,
    ).toBe(false);
    const building = { ...el, stage: 'building' } as CourseElement;
    expect(
      elementInspectionStatus(building, [], at('2026-12-14')).dueToday,
    ).toBe(false);
  });
});
