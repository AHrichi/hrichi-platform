import {
  changePercent,
  cinemaSummary,
  incidentSummary,
  periodOf,
  ridesSummary,
  safetySummary,
} from './dashboard';
import type { Incident } from './incidents';
import type { Qualification } from './qualifications';
import type { Screening } from './screenings';

describe('the dashboard period', () => {
  it('ends today, with the same length just before it', () => {
    expect(periodOf('2026-12-07', 7)).toEqual({
      days: 7,
      from: '2026-12-01',
      to: '2026-12-07',
      previousFrom: '2026-11-24',
      previousTo: '2026-11-30',
    });
  });

  it('gives a change in percent, and none from zero', () => {
    expect(changePercent(100, 125)).toBe(25);
    expect(changePercent(80, 60)).toBe(-25);
    expect(changePercent(0, 10)).toBeNull();
  });
});

describe('rides on the dashboard', () => {
  it('adds the period, compares it, and finds the busiest day', () => {
    const p = periodOf('2026-12-07', 7);
    const s = ridesSummary(
      [
        { day: '2026-12-06', activityId: 'zip', rides: 40 },
        { day: '2026-12-06', activityId: 'golf', rides: 20 },
        { day: '2026-12-02', activityId: 'zip', rides: 10 },
        { day: '2026-12-03', activityId: 'arch', rides: 0 },
        { day: '2026-11-28', activityId: 'zip', rides: 50 },
        { day: '2026-11-01', activityId: 'zip', rides: 999 },
      ],
      p,
    );
    expect(s).toEqual({
      total: 70,
      previous: 50,
      change: 40,
      byActivity: [
        { activityId: 'zip', rides: 50 },
        { activityId: 'golf', rides: 20 },
      ],
      busiestDay: { day: '2026-12-06', rides: 60 },
    });
  });
});

describe('movie nights on the dashboard', () => {
  const show = (id: string, startsAt: string, more = {}): Screening => ({
    id,
    title: id,
    startsAt,
    capacity: 60,
    licenceRef: 'L',
    licenceNote: null,
    cancelled: false,
    ...more,
  });

  it('counts shows held, entries at the door and seats offered', () => {
    const now = new Date('2026-12-07T21:00:00Z');
    const s = cinemaSummary(
      [
        show('a', '2026-12-05T19:30:00Z'),
        show('b', '2026-12-07T19:30:00Z'),
        show('later', '2026-12-07T22:00:00Z'),
        show('off', '2026-12-06T19:30:00Z', { cancelled: true }),
        show('old', '2026-11-20T19:30:00Z'),
      ],
      [
        { id: '1', screeningId: 'a', delta: 1, at: '', by: '' },
        { id: '2', screeningId: 'a', delta: 1, at: '', by: '' },
        { id: '3', screeningId: 'a', delta: -1, at: '', by: '' },
        { id: '4', screeningId: 'b', delta: 1, at: '', by: '' },
        { id: '5', screeningId: 'old', delta: 1, at: '', by: '' },
      ],
      periodOf('2026-12-07', 7),
      now,
    );
    expect(s).toEqual({ shows: 2, entries: 3, capacity: 120 });
  });
});

describe('incidents on the dashboard', () => {
  const incident = (id: string, at: string, kind: Incident['kind']) =>
    ({
      id,
      kind,
      activityId: null,
      occurredAt: at,
      description: 'x',
      personInvolved: null,
      firstAid: null,
      emergencyCalled: false,
      photos: [],
      by: 'x',
    }) as Incident;

  it('counts the period by kind, and every one still open', () => {
    const s = incidentSummary(
      [
        incident('a', '2026-12-06T10:00:00Z', 'injury'),
        incident('b', '2026-12-05T10:00:00Z', 'near-miss'),
        incident('c', '2026-11-28T10:00:00Z', 'equipment'),
        incident('d', '2026-10-01T10:00:00Z', 'other'),
      ],
      [
        {
          id: 'n',
          incidentId: 'b',
          note: 'done',
          closes: true,
          at: '',
          by: '',
        },
      ],
      periodOf('2026-12-07', 7),
    );
    expect(s.reported).toBe(2);
    expect(s.previous).toBe(1);
    expect(s.byKind).toEqual({
      injury: 1,
      'near-miss': 1,
      equipment: 0,
      other: 0,
    });
    expect(s.open).toBe(3);
    expect(s.oldestOpen?.id).toBe('d');
  });
});

describe('safety on the dashboard', () => {
  const cert = (
    id: string,
    staffId: string,
    validUntil: string | null,
    more: Partial<Qualification> = {},
  ): Qualification => ({
    id,
    staffId,
    kind: 'rescue',
    issuedOn: '2025-01-01',
    validUntil,
    issuer: null,
    reference: null,
    withdrawn: false,
    ...more,
  });

  it('counts what is overdue, due soon, expiring and lapsed', () => {
    const today = '2026-12-07';
    const s = safetySummary(
      {
        plans: [
          {
            id: 'p1',
            activityId: null,
            kind: 'periodic',
            title: { ar: 'ع', fr: 'f', en: 'e' },
            everyDays: 365,
            external: true,
            blocksOpening: true,
          },
          {
            id: 'p2',
            activityId: null,
            kind: 'routine',
            title: { ar: 'ع', fr: 'f', en: 'e' },
            everyDays: 30,
            external: false,
            blocksOpening: false,
          },
        ],
        inspections: [
          {
            id: 'r',
            planId: 'p2',
            doneOn: '2026-11-15',
            by: 'x',
            inspector: null,
            passed: true,
          },
        ],
        equipment: [
          {
            id: 'e1',
            kind: 'trolley',
            label: 'T-1',
            activityId: 'z',
            checkEveryDays: 30,
            checkEveryRides: 100,
            retireOn: null,
            retired: false,
          },
          {
            id: 'e2',
            kind: 'helmet',
            label: 'K-1',
            activityId: null,
            checkEveryDays: 30,
            checkEveryRides: null,
            retireOn: null,
            retired: true,
          },
        ],
        equipmentChecks: [
          {
            id: 'c',
            equipmentId: 'e1',
            at: '2026-12-06T08:00:00Z',
            by: 'x',
            passed: true,
          },
        ],
        wear: [{ equipmentId: 'e1', ridesSinceCheck: 120 }],
        qualifications: [
          // Lapsed, but renewed: not counted.
          cert('q1', 'ali', '2026-01-01'),
          cert('q2', 'ali', '2027-12-31'),
          // Runs out within 30 days.
          cert('q3', 'ines', '2026-12-20'),
          // Lapsed and not renewed.
          cert('q4', 'sami', '2026-06-30'),
          // Withdrawn, with nothing else.
          cert('q5', 'rim', null, { withdrawn: true }),
        ],
        drills: [
          {
            id: 'd',
            doneOn: '2026-11-02',
            activityId: null,
            scenario: 's',
            participants: ['x'],
            minutes: null,
            notes: null,
            by: 'x',
          },
        ],
      },
      today,
    );
    expect(s).toEqual({
      inspectionsOverdue: 1,
      inspectionsDueSoon: 1,
      gearNeedsCheck: 1,
      certificatesExpiring: 1,
      certificatesLapsed: 2,
      lastDrillOn: '2026-11-02',
      daysSinceDrill: 35,
    });
  });
});
