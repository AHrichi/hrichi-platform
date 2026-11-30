import {
  incidentPhotoPath,
  incidentProblems,
  type IncidentDraft,
  isIncidentClosed,
  isoToParkTime,
  parkTimeToIso,
} from './incidents';

const NOW = '2026-12-01T10:30';
const good: IncidentDraft = {
  kind: 'injury',
  activityId: 'zip',
  occurredAt: '2026-12-01T10:05',
  description: 'Rider grazed a hand on the landing platform.',
  personInvolved: '',
  firstAid: 'Cleaned and dressed',
  emergencyCalled: false,
  closeActivity: true,
  photoCount: 2,
};

describe('incidentProblems', () => {
  it('accepts a full report', () => {
    expect(incidentProblems(good, NOW)).toEqual([]);
  });

  it('needs a kind and what happened', () => {
    expect(
      incidentProblems({ ...good, kind: null, description: '  ' }, NOW),
    ).toEqual(['missing-kind', 'missing-description']);
  });

  it('refuses a missing or future time', () => {
    expect(incidentProblems({ ...good, occurredAt: '' }, NOW)).toEqual([
      'bad-time',
    ]);
    expect(
      incidentProblems({ ...good, occurredAt: '2026-12-01T11:00' }, NOW),
    ).toEqual(['future-time']);
  });

  it('allows four photos at most', () => {
    expect(incidentProblems({ ...good, photoCount: 5 }, NOW)).toEqual([
      'too-many-photos',
    ]);
  });
});

describe('park time', () => {
  it('is UTC+1 all year, both ways', () => {
    expect(parkTimeToIso('2026-12-01T10:05')).toBe('2026-12-01T09:05:00.000Z');
    expect(parkTimeToIso('2026-07-01T10:05')).toBe('2026-07-01T09:05:00.000Z');
    expect(isoToParkTime('2026-12-01T23:30:00.000Z')).toBe('2026-12-02T00:30');
  });
});

describe('incidents', () => {
  it('store photos under their report', () => {
    expect(incidentPhotoPath('i1', 'p1')).toBe('i1/p1.jpg');
  });

  it('stay open until a follow-up closes them', () => {
    const note = { id: 'n', incidentId: 'i1', note: 'x', at: '', by: 's' };
    expect(isIncidentClosed('i1', [{ ...note, closes: false }])).toBe(false);
    expect(isIncidentClosed('i1', [{ ...note, closes: true }])).toBe(true);
    expect(isIncidentClosed('i2', [{ ...note, closes: true }])).toBe(false);
  });
});
