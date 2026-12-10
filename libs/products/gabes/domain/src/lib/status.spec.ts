import type { Activity, CheckEvent, Duty, WindReading } from './models';
import type { Qualification } from './qualifications';
import {
  activityStatus,
  isGustReading,
  missingCrew,
  parkDay,
  type StatusInput,
} from './status';

const NOW = new Date('2026-12-01T10:00:00Z');
const at = (minutesAgo: number) =>
  new Date(NOW.getTime() - minutesAgo * 60_000).toISOString();

const ZIPLINE: Activity = {
  id: 'zip',
  kind: 'zipline',
  name: { ar: 'زيبلاين', fr: 'Tyrolienne', en: 'Zipline' },
  requiredCrew: [
    'tower-operator',
    'landing-operator',
    'rescuer',
    'first-aider',
  ],
  windSensitive: true,
  windLimitKmh: 30,
};

const FULL_CREW: Duty[] = [
  { staffId: 's1', activityId: 'zip', role: 'tower-operator' },
  { staffId: 's2', activityId: 'zip', role: 'landing-operator' },
  { staffId: 's3', activityId: 'zip', role: 'rescuer' },
  { staffId: 's4', activityId: 'zip', role: 'first-aider' },
];

const cert = (
  staffId: string,
  kind: Qualification['kind'],
  over: Partial<Qualification> = {},
): Qualification => ({
  id: `q-${staffId}-${kind}`,
  staffId,
  kind,
  issuedOn: '2025-01-01',
  validUntil: null,
  issuer: null,
  reference: null,
  withdrawn: false,
  ...over,
});

const CERTIFIED: Qualification[] = [
  cert('s1', 'zipline-operator'),
  cert('s2', 'zipline-operator'),
  cert('s3', 'rescue'),
  cert('s4', 'first-aid'),
];

let n = 0;
const check = (
  kind: CheckEvent['kind'],
  passed: boolean,
  minutesAgo: number,
): CheckEvent => ({
  id: `c${++n}`,
  activityId: 'zip',
  kind,
  passed,
  at: at(minutesAgo),
  by: 's1',
});

const calm: WindReading[] = [{ id: 'w1', at: at(10), gustKmh: 12, by: 's1' }];

const input = (over: Partial<StatusInput> = {}): StatusInput => ({
  activity: ZIPLINE,
  checks: [check('opening', true, 60)],
  duties: FULL_CREW,
  qualifications: CERTIFIED,
  wind: calm,
  now: NOW,
  windMaxAgeMinutes: 60,
  ...over,
});

describe('activityStatus', () => {
  it('opens with a passed opening check, full crew and calm wind', () => {
    expect(activityStatus(input())).toEqual({
      activityId: 'zip',
      state: 'open',
      reasons: [],
    });
  });

  it('stays closed until the opening check is done', () => {
    const status = activityStatus(input({ checks: [] }));
    expect(status.state).toBe('closed');
    expect(status.reasons).toEqual([{ code: 'no-opening-check' }]);
  });

  it('closes on any failed check, until a clearance', () => {
    const fault = check('during-day', false, 30);
    const closed = activityStatus(
      input({ checks: [check('opening', true, 60), fault] }),
    );
    expect(closed.state).toBe('closed');
    expect(closed.reasons).toEqual([
      { code: 'failed-check', checkId: fault.id },
    ]);

    const cleared = activityStatus(
      input({
        checks: [
          check('opening', true, 60),
          fault,
          check('clearance', true, 5),
        ],
      }),
    );
    expect(cleared.state).toBe('open');
  });

  it('does not let a second opening check hide a failure', () => {
    const status = activityStatus(
      input({
        checks: [check('opening', false, 60), check('opening', true, 50)],
      }),
    );
    expect(status.state).toBe('closed');
  });

  it('keeps the failure when two checks share a time (fail-safe)', () => {
    const time = at(20);
    const status = activityStatus(
      input({
        checks: [
          check('opening', true, 60),
          { ...check('during-day', false, 0), at: time },
          { ...check('during-day', true, 0), at: time },
        ],
      }),
    );
    expect(status.state).toBe('closed');
  });

  it('ignores anything after the closing check', () => {
    const status = activityStatus(
      input({
        checks: [
          check('opening', true, 60),
          check('closing', true, 20),
          check('opening', true, 10),
        ],
      }),
    );
    expect(status.reasons).toEqual([{ code: 'closed-for-day' }]);
  });

  it('names every missing post', () => {
    const status = activityStatus(input({ duties: FULL_CREW.slice(0, 2) }));
    expect(status.state).toBe('closed');
    expect(status.reasons).toEqual([
      { code: 'missing-crew', roles: ['rescuer', 'first-aider'] },
    ]);
  });

  it('pauses when the last gust is over the limit', () => {
    const status = activityStatus(
      input({
        wind: [...calm, { id: 'w2', at: at(2), gustKmh: 41, by: 's1' }],
      }),
    );
    expect(status.state).toBe('paused');
    expect(status.reasons).toEqual([
      { code: 'too-windy', gustKmh: 41, limitKmh: 30 },
    ]);
  });

  it('pauses without a fresh wind reading', () => {
    expect(activityStatus(input({ wind: [] })).reasons).toEqual([
      { code: 'no-wind-reading' },
    ]);
    expect(
      activityStatus(
        input({ wind: [{ id: 'w3', at: at(90), gustKmh: 5, by: 's1' }] }),
      ).reasons,
    ).toEqual([{ code: 'stale-wind-reading', minutes: 90 }]);
  });

  it('stays closed when the venue has set no wind limit', () => {
    const status = activityStatus(
      input({ activity: { ...ZIPLINE, windLimitKmh: null } }),
    );
    expect(status.state).toBe('closed');
    expect(status.reasons).toEqual([{ code: 'no-wind-limit' }]);
  });

  it('lists closing reasons before pausing ones', () => {
    const status = activityStatus(input({ checks: [], wind: [] }));
    expect(status.state).toBe('closed');
    expect(status.reasons.map((r) => r.code)).toEqual([
      'no-opening-check',
      'no-wind-reading',
    ]);
  });
});

describe('missingCrew', () => {
  it('needs one person per post', () => {
    const twoRescuersNeeded: Activity = {
      ...ZIPLINE,
      requiredCrew: ['rescuer', 'rescuer'],
    };
    expect(
      missingCrew(twoRescuersNeeded, [
        { staffId: 's3', activityId: 'zip', role: 'rescuer' },
      ]),
    ).toEqual(['rescuer']);
  });

  it('only counts duties on this activity', () => {
    expect(
      missingCrew(ZIPLINE, [
        { staffId: 's1', activityId: 'archery', role: 'tower-operator' },
      ]),
    ).toHaveLength(4);
  });
});

describe('one person, one post', () => {
  it('does not let one person fill two posts on the same activity', () => {
    expect(
      missingCrew(ZIPLINE, [
        { staffId: 's1', activityId: 'zip', role: 'tower-operator' },
        { staffId: 's2', activityId: 'zip', role: 'landing-operator' },
        { staffId: 's2', activityId: 'zip', role: 'rescuer' },
        { staffId: 's4', activityId: 'zip', role: 'first-aider' },
      ]),
    ).toEqual(['rescuer']);
  });

  it('lets one person work two activities', () => {
    const golf: Activity = { ...ZIPLINE, id: 'golf', requiredCrew: ['host'] };
    expect(
      missingCrew(golf, [
        ...FULL_CREW,
        { staffId: 's1', activityId: 'golf', role: 'host' },
      ]),
    ).toEqual([]);
  });
});

describe('parkDay', () => {
  it('is the date in Gabès, an hour ahead of UTC', () => {
    expect(parkDay(new Date('2026-12-01T22:59:00Z'))).toBe('2026-12-01');
    expect(parkDay(new Date('2026-12-01T23:00:00Z'))).toBe('2026-12-02');
  });
});

describe('isGustReading', () => {
  it('accepts 0 to 200 km/h and nothing else', () => {
    expect(isGustReading(0)).toBe(true);
    expect(isGustReading(27.5)).toBe(true);
    expect(isGustReading(200)).toBe(true);
    expect(isGustReading(-1)).toBe(false);
    expect(isGustReading(201)).toBe(false);
    expect(isGustReading(Number.NaN)).toBe(false);
  });
});
