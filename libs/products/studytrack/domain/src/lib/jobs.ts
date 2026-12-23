import { START, TARGET_END } from './dates';
import type { TrackModel } from './model';
import type { TrackState } from './state';

/**
 * Applications the plan expects by a day: 1.5 a week for the first 8
 * weeks, then 3.5 a week.
 */
export function applicationTarget(day: number, end = TARGET_END): number {
  const weeks = Math.max(0, Math.min(day, end) - START + 1) / 7;
  return weeks <= 8 ? 1.5 * weeks : 12 + 3.5 * (weeks - 8);
}

export interface JobOdds {
  readonly applications: number;
  readonly interviews: number;
  readonly offers: number;
  readonly referrals: number;
  /** Applications the plan expects by today. */
  readonly target: number;
  /** Interview rate per application used in the odds (0 to 0.5). */
  readonly rate: number;
  /** Applications still to send by the target end. */
  readonly moreApplications: number;
  /** Referrals by then, at the monthly aim. */
  readonly moreReferrals: number;
  /** Chance of at least one offer by the target end. */
  readonly chance: number;
  readonly chanceWithReferrals: number;
}

/** Share of interview processes that end in an offer. */
export const OFFER_RATE = 0.2;
/** A referral, counted as one chance in sixteen. */
export const REFERRAL_ODDS = 1 / 16;

/**
 * The chance of at least one offer by Gate 4: 1 − (1 − i × o)^n. Until
 * there are 20 applications, the missing ones count at a 5% interview rate.
 */
export function jobOdds(state: TrackState, model: TrackModel): JobOdds {
  const apps = state.apps;
  const { end } = model.targets;
  const n = apps.length;
  const interviews = apps.filter((a) => a.iv).length;
  const rate = Math.min(
    0.5,
    n >= 20 ? interviews / n : (interviews + 0.05 * (20 - n)) / 20,
  );
  const moreApplications = Math.max(
    0,
    Math.round(
      applicationTarget(end, end) - applicationTarget(model.today, end),
    ),
  );
  const months = Math.max(0, (end - model.today) / 30.4);
  const moreReferrals = Math.round(state.set.refm * months);
  const miss = 1 - rate * OFFER_RATE;
  return {
    applications: n,
    interviews,
    offers: apps.filter((a) => a.st === 'offer').length,
    referrals: apps.filter((a) => a.ch === 'referral').length,
    target:
      model.today < START ? 0 : Math.round(applicationTarget(model.today, end)),
    rate,
    moreApplications,
    moreReferrals,
    chance: 1 - Math.pow(miss, moreApplications),
    chanceWithReferrals:
      1 -
      Math.pow(miss, moreApplications) *
        Math.pow(1 - REFERRAL_ODDS, moreReferrals),
  };
}
