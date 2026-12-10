import {
  type DoorCount,
  doorProblem,
  headcount,
  type Screening,
  sampleScreenings,
  screeningDay,
  screeningDraftOf,
  screeningFromDraft,
  screeningProblems,
} from './screenings';

const SHOW: Screening = {
  id: 's1',
  title: 'Film',
  startsAt: '2026-12-01T19:30:00.000Z', // 20:30 in Gabès
  capacity: 2,
  licenceRef: 'L-1',
  licenceNote: null,
  cancelled: false,
};

const count = (n: number, delta: 1 | -1, screeningId = 's1'): DoorCount => ({
  id: `c${n}`,
  screeningId,
  delta,
  at: `2026-12-01T19:${String(n).padStart(2, '0')}:00.000Z`,
  by: 'p',
});

describe('headcount', () => {
  it('adds the ins and outs of one screening, never below 0', () => {
    expect(
      headcount('s1', [
        count(1, 1),
        count(2, 1),
        count(3, -1),
        count(4, 1, 's2'),
      ]),
    ).toBe(1);
    expect(headcount('s1', [count(1, -1), count(2, 1)])).toBe(1);
  });
});

describe('doorProblem', () => {
  const day = '2026-12-01';

  it('lets people in on the day, up to the capacity, and out while any are in', () => {
    expect(doorProblem(SHOW, 0, 1, day)).toBeNull();
    expect(doorProblem(SHOW, 2, 1, day)).toBe('full');
    expect(doorProblem(SHOW, 2, -1, day)).toBeNull();
    expect(doorProblem(SHOW, 0, -1, day)).toBe('empty');
  });

  it('keeps the doors shut without a licence, when cancelled, or another day', () => {
    expect(doorProblem({ ...SHOW, licenceRef: null }, 0, 1, day)).toBe(
      'no-licence',
    );
    expect(doorProblem({ ...SHOW, cancelled: true }, 0, 1, day)).toBe(
      'cancelled',
    );
    expect(doorProblem(SHOW, 0, 1, '2026-12-02')).toBe('not-today');
  });

  it('dates a late show by the park’s clock', () => {
    // 23:30 UTC is 00:30 the next day in Gabès.
    expect(screeningDay({ startsAt: '2026-12-01T23:30:00Z' })).toBe(
      '2026-12-02',
    );
  });
});

describe('screening drafts', () => {
  const draft = {
    id: null,
    title: ' Film ',
    startsAt: '2026-12-01T20:30',
    capacity: '80',
    licenceRef: '',
    licenceNote: '',
  };

  it('need a title, a time and a capacity of 1 to 2000', () => {
    expect(screeningProblems(draft)).toEqual([]);
    expect(
      screeningProblems({
        ...draft,
        title: ' ',
        startsAt: 'tonight',
        capacity: '0',
      }),
    ).toEqual(['missing-title', 'bad-time', 'bad-capacity']);
    expect(screeningProblems({ ...draft, capacity: '2001' })).toEqual([
      'bad-capacity',
    ]);
    expect(screeningProblems({ ...draft, capacity: '' })).toEqual([
      'bad-capacity',
    ]);
  });

  it('turn park time into an instant and back', () => {
    const input = screeningFromDraft(draft);
    expect(input).toEqual({
      id: null,
      title: 'Film',
      startsAt: '2026-12-01T19:30:00.000Z',
      capacity: 80,
      licenceRef: null,
      licenceNote: null,
    });
    expect(
      screeningDraftOf({ ...input, id: 'x', cancelled: false }, '').startsAt,
    ).toBe('2026-12-01T20:30');
  });
});

describe('the sample screenings', () => {
  it('have tonight’s show licensed with people in, and next week’s without a licence', () => {
    const now = new Date('2026-12-01T17:00:00Z');
    const { screenings, counts } = sampleScreenings(now);
    const [tonight, next] = screenings;
    if (!tonight || !next) throw new Error('two screenings');
    expect(screeningDay(tonight)).toBe('2026-12-01');
    expect(headcount(tonight.id, counts)).toBe(12);
    expect(doorProblem(tonight, 12, 1, '2026-12-01')).toBeNull();
    expect(doorProblem(next, 0, 1, screeningDay(next))).toBe('no-licence');
  });
});
