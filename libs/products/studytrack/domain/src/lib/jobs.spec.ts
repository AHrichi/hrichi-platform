import { isoDay, parseDay, PLAN_START, START } from './dates';
import {
  applicationTarget,
  COLD_RATE,
  jobOdds,
  weeklyApplications,
} from './jobs';
import { trackModel } from './model';
import type { Application, TrackState } from './state';
import { blankState } from './state';

/** One a day, the interviews first. */
function withApplications(
  count: number,
  interviews = 0,
  last: Partial<Application> = {},
): TrackState {
  const state = blankState();
  for (let i = 0; i < count; i++) {
    state.apps.push({
      id: `a${i}`,
      d: isoDay(PLAN_START + i),
      co: `Company ${i}`,
      role: '',
      ch: 'board',
      st: 'applied',
      iv: i < interviews,
      ...(i === count - 1 ? last : {}),
    });
  }
  return state;
}

const oddsOf = (state: TrackState, today = parseDay('2027-02-01')) =>
  jobOdds(state, trackModel(state, today));

describe('the applications the plan expects', () => {
  it('start in week 4 and grow, fewer in Ramadan', () => {
    expect([1, 3, 4, 6, 10, 14, 15, 40].map(weeklyApplications)).toEqual([
      0, 0, 3, 5, 4, 4, 5, 5,
    ]);
  });

  it('add up day by day, and reach 40 a week before Gate 1', () => {
    expect(applicationTarget(START)).toBe(0);
    expect(applicationTarget(PLAN_START - 1)).toBe(0);
    expect(applicationTarget(PLAN_START + 6)).toBeCloseTo(3);
    expect(applicationTarget(parseDay('2027-02-28'))).toBeLessThan(40);
    expect(applicationTarget(parseDay('2027-03-07'))).toBeGreaterThanOrEqual(
      40,
    );
  });
});

describe('job odds', () => {
  it('leave out an application that is ready but not sent', () => {
    const sent = oddsOf(withApplications(20, 2));
    const more = oddsOf(withApplications(21, 2, { st: 'ready' }));
    expect(more).toEqual(sent);
  });

  it('count missing applications at the usual rate until there are 20', () => {
    const none = oddsOf(blankState());
    expect(none.rate).toBeCloseTo(COLD_RATE);
    expect(none.chance).toBeGreaterThan(0);
    expect(none.chanceWithReferrals).toBeGreaterThan(none.chance);
    // Ten sent, one interview: ten of their own, ten still counted at 3%.
    expect(oddsOf(withApplications(10, 1)).rate).toBeCloseTo(
      (1 + 10 * COLD_RATE) / 20,
    );
    expect(oddsOf(withApplications(20, 2)).rate).toBeCloseTo(0.1);
    expect(oddsOf(withApplications(30)).rate).toBe(0);
  });

  it('look ahead to Gate 3, then to the end, never back', () => {
    const state = blankState();
    expect(oddsOf(state).until).toBe(parseDay('2027-05-16'));
    expect(oddsOf(state, parseDay('2027-05-16')).until).toBe(
      parseDay('2027-08-22'),
    );
    const late = oddsOf(state, parseDay('2027-10-01'));
    expect(late.until).toBe(parseDay('2027-10-01'));
    expect(late).toMatchObject({ moreApplications: 0, chance: 0 });
  });

  it('expect nothing more once the search is over', () => {
    const state = { ...blankState(), park: { 40: 1, 41: 1, 42: 1 } as const };
    expect(oddsOf(state)).toMatchObject({
      moreApplications: 0,
      moreReferrals: 0,
      chance: 0,
      chanceWithReferrals: 0,
    });
  });

  it('say what to change, and only when the numbers allow it', () => {
    expect(oddsOf(withApplications(14)).step).toBe('send');
    expect(oddsOf(withApplications(15)).step).toBe('cv');
    expect(oddsOf(withApplications(39)).step).toBe('cv');
    expect(oddsOf(withApplications(40)).step).toBe('reach');
    expect(oddsOf(withApplications(40, 5)).step).toBe('practise');
    expect(oddsOf(withApplications(40, 5, { st: 'offer' })).step).toBe('offer');
  });

  it('count again from the last application that brought an interview', () => {
    const at = (count: number, interviews: number) => {
      const { sinceInterview, step } = oddsOf(
        withApplications(count, interviews),
      );
      return [sinceInterview, step];
    };
    expect(at(1, 1)).toEqual([0, 'works']);
    expect(at(16, 2)).toEqual([14, 'works']);
    expect(at(17, 2)).toEqual([15, 'cv']);
    expect(at(42, 2)).toEqual([40, 'reach']);
  });
});
