import type { Activity, Duty } from './models';
import {
  holds,
  mayHold,
  type Qualification,
  qualificationProblems,
  qualificationState,
  requiredQualification,
  unqualifiedDuties,
} from './qualifications';
import { sampleDay } from './sample';
import { activityStatus } from './status';

const cert = (over: Partial<Qualification> = {}): Qualification => ({
  id: 'q1',
  staffId: 's1',
  kind: 'rescue',
  issuedOn: '2026-01-10',
  validUntil: '2027-01-09',
  issuer: null,
  reference: null,
  withdrawn: false,
  ...over,
});

describe('requiredQualification', () => {
  it('asks the zipline crew, rescuers, first-aiders and instructors for theirs', () => {
    expect(requiredQualification('zipline', 'tower-operator')).toBe(
      'zipline-operator',
    );
    expect(requiredQualification('zipline', 'landing-operator')).toBe(
      'zipline-operator',
    );
    expect(requiredQualification('climbing', 'rescuer')).toBe('rescue');
    expect(requiredQualification('cinema', 'first-aider')).toBe('first-aid');
    expect(requiredQualification('archery', 'instructor')).toBe(
      'archery-instructor',
    );
    expect(requiredQualification('climbing', 'instructor')).toBe(
      'climbing-instructor',
    );
    expect(requiredQualification('zipline', 'instructor')).toBe(
      'zipline-operator',
    );
  });

  it('asks nothing of a host, or of an instructor at mini golf', () => {
    expect(requiredQualification('mini-golf', 'host')).toBeNull();
    expect(requiredQualification('mini-golf', 'instructor')).toBeNull();
  });
});

describe('qualificationState', () => {
  it('is valid from its first day to its last, and says when it ends soon', () => {
    expect(qualificationState(cert(), '2026-01-09')).toBe('not-yet');
    expect(qualificationState(cert(), '2026-01-10')).toBe('valid');
    expect(qualificationState(cert(), '2026-12-10')).toBe('valid');
    expect(qualificationState(cert(), '2026-12-11')).toBe('expiring');
    expect(qualificationState(cert(), '2027-01-09')).toBe('expiring');
    expect(qualificationState(cert(), '2027-01-10')).toBe('expired');
    expect(qualificationState(cert({ validUntil: null }), '2040-01-01')).toBe(
      'valid',
    );
    expect(qualificationState(cert({ withdrawn: true }), '2026-06-01')).toBe(
      'withdrawn',
    );
  });
});

describe('holds', () => {
  it('counts only a certificate of that kind, for that person, valid that day', () => {
    const all = [cert()];
    expect(holds('s1', 'rescue', all, '2026-06-01')).toBe(true);
    expect(holds('s2', 'rescue', all, '2026-06-01')).toBe(false);
    expect(holds('s1', 'first-aid', all, '2026-06-01')).toBe(false);
    expect(holds('s1', 'rescue', all, '2027-01-10')).toBe(false);
    expect(holds('s1', 'rescue', all, '2026-01-09')).toBe(false);
    expect(
      holds('s1', 'rescue', [cert({ withdrawn: true })], '2026-06-01'),
    ).toBe(false);
  });

  it('is enough to hold one valid certificate among lapsed ones', () => {
    const all = [
      cert({ id: 'old', validUntil: '2026-01-09', issuedOn: '2024-01-10' }),
      cert({ id: 'new' }),
    ];
    expect(holds('s1', 'rescue', all, '2026-06-01')).toBe(true);
  });
});

describe('mayHold and unqualifiedDuties', () => {
  const zip = { id: 'zip', kind: 'zipline' as const };
  const golf = { id: 'golf', kind: 'mini-golf' as const };

  it('lets anyone host, and only the certified hold a zipline post', () => {
    expect(mayHold('s9', golf, 'host', [], '2026-06-01')).toBe(true);
    expect(mayHold('s9', zip, 'rescuer', [], '2026-06-01')).toBe(false);
    expect(mayHold('s1', zip, 'rescuer', [cert()], '2026-06-01')).toBe(true);
  });

  it('lists duties whose person lacks the certificate, and unknown activities', () => {
    const duties: Duty[] = [
      { staffId: 's1', activityId: 'zip', role: 'rescuer' },
      { staffId: 's2', activityId: 'zip', role: 'rescuer' },
      { staffId: 's3', activityId: 'golf', role: 'host' },
      { staffId: 's4', activityId: 'gone', role: 'host' },
    ];
    expect(
      unqualifiedDuties([zip, golf], duties, [cert()], '2026-06-01').map(
        (d) => d.staffId,
      ),
    ).toEqual(['s2', 's4']);
  });
});

describe('the board and certificates', () => {
  const ZIPLINE: Activity = {
    id: 'zip',
    kind: 'zipline',
    name: { ar: 'زيبلاين', fr: 'Tyrolienne', en: 'Zipline' },
    requiredCrew: ['tower-operator', 'rescuer', 'first-aider'],
    windSensitive: false,
    windLimitKmh: null,
  };
  const now = new Date('2026-06-01T09:00:00Z');
  const base = {
    activity: ZIPLINE,
    checks: [
      {
        id: 'c',
        activityId: 'zip',
        kind: 'opening' as const,
        passed: true,
        at: '2026-06-01T07:00:00Z',
        by: 's1',
      },
    ],
    duties: [
      { staffId: 's1', activityId: 'zip', role: 'tower-operator' as const },
      { staffId: 's2', activityId: 'zip', role: 'rescuer' as const },
    ],
    qualifications: [
      cert({ id: 'a', staffId: 's1', kind: 'zipline-operator' }),
      cert({
        id: 'b',
        staffId: 's2',
        kind: 'rescue',
        validUntil: '2026-05-31',
      }),
    ],
    wind: [],
    now,
    windMaxAgeMinutes: 60,
  };

  it('closes for a post held without a valid certificate, apart from an empty one', () => {
    expect(activityStatus(base)).toMatchObject({
      state: 'closed',
      reasons: [
        { code: 'unqualified-crew', roles: ['rescuer'] },
        { code: 'missing-crew', roles: ['first-aider'] },
      ],
    });
  });

  it('opens once everyone holds what their post needs', () => {
    const status = activityStatus({
      ...base,
      duties: [
        ...base.duties,
        { staffId: 's3', activityId: 'zip', role: 'first-aider' },
      ],
      qualifications: [
        ...base.qualifications,
        cert({ id: 'c', staffId: 's2', kind: 'rescue' }),
        cert({ id: 'd', staffId: 's3', kind: 'first-aid' }),
      ],
    });
    expect(status.state).toBe('open');
  });
});

describe('qualificationProblems', () => {
  const draft = {
    staffId: 's1',
    kind: 'rescue' as const,
    issuedOn: '2026-01-10',
    validUntil: '2028-01-09',
    issuer: '',
    reference: '',
  };

  it('needs a person and a real issue date, not in the future', () => {
    expect(qualificationProblems(draft, '2026-06-01')).toEqual([]);
    expect(
      qualificationProblems(
        { ...draft, staffId: '', issuedOn: '2026-02-30' },
        '2026-06-01',
      ),
    ).toEqual(['missing-person', 'bad-issued']);
    expect(
      qualificationProblems({ ...draft, issuedOn: '2026-06-02' }, '2026-06-01'),
    ).toEqual(['future-issued']);
  });

  it('takes no end date, or one on or after the first day', () => {
    expect(
      qualificationProblems({ ...draft, validUntil: '' }, '2026-06-01'),
    ).toEqual([]);
    expect(
      qualificationProblems(
        { ...draft, validUntil: '2026-01-09' },
        '2026-06-01',
      ),
    ).toEqual(['until-before-issued']);
    expect(
      qualificationProblems({ ...draft, validUntil: 'soon' }, '2026-06-01'),
    ).toEqual(['bad-until']);
    expect(
      qualificationProblems(
        { ...draft, issuer: 'x'.repeat(121) },
        '2026-06-01',
      ),
    ).toEqual(['too-long']);
  });
});

describe('the sample certificates', () => {
  it('keep the demo zipline crew certified, the rescuer expiring', () => {
    const now = new Date('2026-12-01T10:00:00Z');
    const day = sampleDay(now);
    const states = day.qualifications.map((q) =>
      qualificationState(q, '2026-12-01'),
    );
    expect(states).toContain('expiring');
    expect(states).toContain('expired');
    expect(
      unqualifiedDuties(
        day.activities,
        day.duties,
        day.qualifications,
        '2026-12-01',
      ),
    ).toEqual([]);
  });
});
