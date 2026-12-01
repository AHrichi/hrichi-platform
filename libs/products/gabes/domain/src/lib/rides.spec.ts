import type { EquipmentItem } from './equipment';
import { equipmentProblems, equipmentStatus } from './equipment';
import type { Activity } from './models';
import {
  canUndoRide,
  lastDays,
  type Ride,
  ridesLeft,
  ridesOn,
  rideTable,
  sampleRideTotals,
} from './rides';
import { SAMPLE_ACTIVITIES } from './sample';

const [zip, climb, archery] = SAMPLE_ACTIVITIES as [
  Activity,
  Activity,
  Activity,
];

const ride = (at: string, delta: 1 | -1 = 1, activityId = zip.id): Ride => ({
  id: `${at}-${delta}-${activityId}`,
  activityId,
  delta,
  at,
  by: 'x',
});

describe('ride counts', () => {
  it('add up a park day, undos taken off', () => {
    const rides = [
      ride('2026-12-01T08:00:00Z'),
      ride('2026-12-01T09:00:00Z'),
      ride('2026-12-01T09:01:00Z', -1),
      // 23:30 UTC is already the next day in Gabès.
      ride('2026-12-01T23:30:00Z'),
      ride('2026-12-01T10:00:00Z', 1, climb.id),
    ];
    expect(ridesOn(zip.id, '2026-12-01', rides)).toBe(1);
    expect(ridesOn(zip.id, '2026-12-02', rides)).toBe(1);
    expect(ridesOn(climb.id, '2026-12-01', rides)).toBe(1);
    expect(canUndoRide(1)).toBe(true);
    expect(canUndoRide(0)).toBe(false);
  });

  it('lay out by day and activity, leaving out those with none', () => {
    const days = lastDays('2026-12-03', 3);
    expect(days).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);
    const t = rideTable(
      [
        { day: '2026-12-03', activityId: zip.id, rides: 10 },
        { day: '2026-12-01', activityId: zip.id, rides: 4 },
        { day: '2026-12-01', activityId: archery.id, rides: 6 },
        { day: '2026-11-20', activityId: climb.id, rides: 99 },
      ],
      SAMPLE_ACTIVITIES,
      days,
    );
    expect(t.activities.map((a) => a.kind)).toEqual(['zipline', 'archery']);
    expect(t.rides('2026-12-02', zip.id)).toBe(0);
    expect(t.dayTotal('2026-12-01')).toBe(10);
    expect(t.activityTotal(zip.id)).toBe(14);
    expect(t.total).toBe(20);
    expect(t.busiestDay).toBe(10);
  });

  it('makes a demo month: busier weekends, closed Mondays, no today', () => {
    const totals = sampleRideTotals('2026-12-01', SAMPLE_ACTIVITIES);
    expect(totals.some((t) => t.day === '2026-12-01')).toBe(false);
    expect(totals.some((t) => t.day === '2026-11-30')).toBe(false); // Monday
    const zipOn = (day: string) =>
      totals.find((t) => t.day === day && t.activityId === zip.id)?.rides ?? 0;
    expect(zipOn('2026-11-29')).toBeGreaterThan(zipOn('2026-11-26'));
  });
});

describe('gear wear by rides', () => {
  const trolley: EquipmentItem = {
    id: 't1',
    kind: 'trolley',
    label: 'T-01',
    activityId: zip.id,
    checkEveryDays: 30,
    checkEveryRides: 500,
    retireOn: null,
    retired: false,
  };
  const passed = {
    id: 'c1',
    equipmentId: 't1',
    at: '2026-11-25T08:00:00.000Z',
    by: 'x',
    passed: true,
  };

  it('falls due for a check at its ride limit, even within its days', () => {
    const ok = equipmentStatus(trolley, [passed], '2026-12-01', 499);
    expect(ok).toMatchObject({ state: 'ok', ridesSinceCheck: 499 });
    expect(ridesLeft(500, 499)).toBe(1);
    expect(equipmentStatus(trolley, [passed], '2026-12-01', 500).state).toBe(
      'check-due',
    );
    expect(ridesLeft(500, 612)).toBe(0);
  });

  it('ignores rides when the maker gives no ride limit', () => {
    const s = equipmentStatus(
      { ...trolley, checkEveryRides: null },
      [passed],
      '2026-12-01',
      10_000,
    );
    expect(s).toMatchObject({ state: 'ok', ridesSinceCheck: null });
  });

  it('takes a ride limit as a whole number, or none', () => {
    const draft = {
      id: null,
      kind: 'trolley' as const,
      label: 'T-07',
      activityId: zip.id,
      checkEveryDays: '30',
      checkEveryRides: '',
      retireOn: '',
    };
    expect(equipmentProblems(draft)).toEqual([]);
    expect(equipmentProblems({ ...draft, checkEveryRides: '500' })).toEqual([]);
    for (const bad of ['0', '2.5', 'many', '1000001']) {
      expect(equipmentProblems({ ...draft, checkEveryRides: bad })).toEqual([
        'bad-ride-interval',
      ]);
    }
  });
});
