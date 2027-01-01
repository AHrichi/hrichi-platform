import {
  formatDay,
  formatDayYear,
  formatMonth,
  formatWeekday,
  isOwnSkill,
  JOB_HOURS,
  oneDecimal,
  parseDay,
  phaseOf,
  planWeek,
  plural,
  searching,
  type PlanShape,
  shortName,
  skillLabel,
  skillTag,
  trackOf,
  type TrackState,
  weekOf,
} from '@ah/products/studytrack/domain';

/** The plan's own weeks, or the same hours every week. */
export type WeekKind = 'plan' | 'same';
export const WEEK_KINDS = [
  { value: 'plan', label: "The plan's weeks" },
  { value: 'same', label: 'The same every week' },
] as const;

/** The hours of the plan's fullest weeks. */
const MOST = Math.max(
  ...Array.from({ length: 30 }, (_, i) => planWeek(i + 1).total),
);

/** What choosing the plan's own weeks means, from the week it is now. */
export function planWeeksText(state: TrackState, today: number): string {
  const now = planWeek(weekOf(today)).total;
  const later = searching(state)
    ? `, up to ${MOST} h while you look for a job, then ${JOB_HOURS} h beside it`
    : '';
  return `${oneDecimal(now)} h a week now${later}. The hours you set for a single week stay.`;
}

/** Formatting for templates, which can't call imported functions. */
export const F = {
  day: formatDay,
  dayYear: formatDayYear,
  weekday: formatWeekday,
  month: formatMonth,
  /** `2026-12-07` as `Mon 7 Dec`. */
  isoWeekday: (iso: string) => formatWeekday(parseDay(iso)),
  isoDay: (iso: string) => formatDay(parseDay(iso)),
  h: oneDecimal,
  /** To the hundredth: `1.25`, for the short sessions of a week. */
  h2: (hours: number) => String(Math.round(hours * 100) / 100),
  /** Keeps a few words on one line: `28 Dec`, `1 of 4`. */
  whole: (text: string) => text.replaceAll(' ', '\u00a0'),
  plural,
  pct: (value: number) => `${Math.round(value * 100)}%`,
  /** `#3 SQL and PostgreSQL` */
  skill: (n: number, state: PlanShape) => skillLabel(state, n),
  /** `#3 SQL`, as the map calls it. */
  short: (n: number, state: PlanShape) =>
    isOwnSkill(n) ? shortName(state, n) : `#${n} ${shortName(state, n)}`,
  /** `#3`; a skill of the learner's own goes by its name. */
  tag: (n: number, state: PlanShape) => skillTag(state, n),
  /** The class of a skill's line: its phase (`st-p2`), weekly or parked. */
  line: (n: number, state: PlanShape) => {
    const track = trackOf(state, n);
    return track === 'plan' ? `st-p${phaseOf(state, n).tone}` : `st-${track}`;
  },
} as const;
