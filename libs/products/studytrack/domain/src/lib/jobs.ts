import { PLAN_START, weekOf, weekStart } from './dates';
import { searching } from './hours';
import type { TrackModel } from './model';
import type { Application, TrackState } from './state';

/**
 * Applications a week, from which week: a few while the CV is new, then
 * five, four in Ramadan. About 40 are out before Gate 1.
 */
const APPLICATIONS: readonly (readonly [from: number, count: number])[] = [
  [1, 0],
  [4, 3],
  [6, 5],
  [10, 4],
  [15, 5],
];

/** Applications the plan expects in a week. */
export function weeklyApplications(week: number): number {
  let count = 0;
  for (const [from, next] of APPLICATIONS) if (from <= week) count = next;
  return count;
}

/** The applications that went out: one that is only ready doesn't count. */
export function sentApplications(
  state: Pick<TrackState, 'apps'>,
): Application[] {
  return state.apps.filter((a) => a.st !== 'ready');
}

/** Applications the plan expects by the end of a day, for as long as it takes. */
export function applicationTarget(day: number): number {
  if (day < PLAN_START) return 0;
  const week = weekOf(day);
  let sum = 0;
  for (let w = weekOf(PLAN_START); w < week; w++) sum += weeklyApplications(w);
  return sum + (weeklyApplications(week) * (day - weekStart(week) + 1)) / 7;
}

/**
 * What the numbers say to do next. A low count proves nothing: at 3% an
 * application, 40 in a row without an interview still happens three times
 * in ten.
 */
export type SearchStep =
  'send' | 'works' | 'cv' | 'reach' | 'practise' | 'offer';

export interface JobOdds {
  readonly applications: number;
  readonly interviews: number;
  readonly offers: number;
  readonly referrals: number;
  /** Applications the plan expects by today. */
  readonly target: number;
  /** Interview rate per application used in the odds (0 to 0.5). */
  readonly rate: number;
  /** The day the odds look ahead to: Gate 3, or the end once it's past. */
  readonly until: number;
  /** Applications still to send by then. */
  readonly moreApplications: number;
  /** Referrals by then, at the monthly aim. */
  readonly moreReferrals: number;
  /** Chance of at least one offer by then. */
  readonly chance: number;
  readonly chanceWithReferrals: number;
  /** Applications sent since the last one that brought an interview. */
  readonly sinceInterview: number;
  readonly step: SearchStep;
}

/**
 * Interviews per application sent to a job ad, until the learner has their
 * own rate (docs/studytrack/market-review.md).
 */
export const COLD_RATE = 0.03;
/** Applications before the learner's own rate stands alone. */
export const RATE_AFTER = 20;
/** Share of interview processes that end in an offer. */
export const OFFER_RATE = 0.2;
/** A referral, counted as one chance in sixteen. */
export const REFERRAL_ODDS = 1 / 16;

/** When to stop and change something: applications without an interview. */
export const REVIEW_CV_AT = 15;
export const CHANGE_REACH_AT = 40;
/** Interviews without an offer. */
export const PRACTISE_AT = 5;

function nextStep(
  sinceInterview: number,
  interviews: number,
  offers: number,
): SearchStep {
  if (offers) return 'offer';
  if (interviews >= PRACTISE_AT) return 'practise';
  if (sinceInterview >= CHANGE_REACH_AT) return 'reach';
  if (sinceInterview >= REVIEW_CV_AT) return 'cv';
  return interviews ? 'works' : 'send';
}

/**
 * The chance of at least one offer by Gate 3: 1 − (1 − i × o)^n. Until
 * there are 20 applications, the missing ones count at the usual rate.
 */
export function jobOdds(state: TrackState, model: TrackModel): JobOdds {
  const apps = sentApplications(state);
  const { gates, end } = model.targets;
  const until = Math.max(model.today, model.today < gates[2] ? gates[2] : end);
  const n = apps.length;
  const interviews = apps.filter((a) => a.iv).length;
  const offers = apps.filter((a) => a.st === 'offer').length;
  const lastInvited = apps.reduce((d, a) => (a.iv && a.d > d ? a.d : d), '');
  const sinceInterview = apps.filter((a) => a.d > lastInvited).length;
  const rate = Math.min(
    0.5,
    n >= RATE_AFTER
      ? interviews / n
      : (interviews + COLD_RATE * (RATE_AFTER - n)) / RATE_AFTER,
  );
  const looking = searching(state);
  const moreApplications = looking
    ? Math.round(applicationTarget(until) - applicationTarget(model.today))
    : 0;
  const months = (until - model.today) / 30.4;
  const moreReferrals = looking ? Math.round(state.set.refm * months) : 0;
  const miss = 1 - rate * OFFER_RATE;
  return {
    applications: n,
    interviews,
    offers,
    referrals: apps.filter((a) => a.ch === 'referral').length,
    target: Math.round(applicationTarget(model.today)),
    rate,
    until,
    moreApplications,
    moreReferrals,
    chance: 1 - Math.pow(miss, moreApplications),
    chanceWithReferrals:
      1 -
      Math.pow(miss, moreApplications) *
        Math.pow(1 - REFERRAL_ODDS, moreReferrals),
    sinceInterview,
    step: nextStep(sinceInterview, interviews, offers),
  };
}
