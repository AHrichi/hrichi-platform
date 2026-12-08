import {
  formatDay,
  formatDayYear,
  formatMonth,
  formatWeekday,
  oneDecimal,
  parseDay,
  phaseOf,
  plural,
  skill,
} from '@ah/products/studytrack/domain';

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
  plural,
  pct: (value: number) => `${Math.round(value * 100)}%`,
  /** `#3 SQL and PostgreSQL` */
  skill: (n: number) => `#${n} ${skill(n).name}`,
  /** The phase colour class of a skill: `st-p2`. */
  phase: (n: number) => `st-p${phaseOf(n).n}`,
} as const;
