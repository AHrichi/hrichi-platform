import {
  dayNumber,
  formatDay,
  formatDayYear,
  formatMonth,
  formatWeekday,
  isIsoDay,
  isoDay,
  localToday,
  oneDecimal,
  parseDay,
  plural,
  START,
  TARGET_END,
  WEEKS,
  weekday,
  weekOf,
  weekStart,
} from './dates';

describe('day numbers', () => {
  it('counts days from 1 January 1970', () => {
    expect(dayNumber(1970, 1, 1)).toBe(0);
    expect(dayNumber(1970, 1, 2)).toBe(1);
    expect(dayNumber(1969, 12, 31)).toBe(-1);
  });

  it('round-trips through YYYY-MM-DD', () => {
    for (const iso of [
      '1970-01-01',
      '2026-12-07',
      '2026-12-31',
      '2027-01-01',
      '2027-08-22',
      '2028-02-29',
      '2099-12-31',
    ]) {
      expect(isoDay(parseDay(iso))).toBe(iso);
    }
  });

  it('steps over month and year ends by one day', () => {
    expect(isoDay(parseDay('2027-01-31') + 1)).toBe('2027-02-01');
    expect(isoDay(parseDay('2027-04-30') + 1)).toBe('2027-05-01');
    expect(isoDay(parseDay('2026-12-31') + 1)).toBe('2027-01-01');
    expect(isoDay(parseDay('2027-03-01') - 1)).toBe('2027-02-28');
  });

  it('knows leap years, century rules included', () => {
    expect(isoDay(parseDay('2028-02-28') + 1)).toBe('2028-02-29');
    expect(isoDay(parseDay('2028-02-29') + 1)).toBe('2028-03-01');
    expect(parseDay('2028-03-01') - parseDay('2028-02-01')).toBe(29);
    expect(parseDay('2027-03-01') - parseDay('2027-02-01')).toBe(28);
    expect(parseDay('2101-01-01') - parseDay('2100-01-01')).toBe(365);
    expect(parseDay('2001-01-01') - parseDay('2000-01-01')).toBe(366);
  });

  it('rolls an overflowing month or day over, as Date.UTC does', () => {
    expect(dayNumber(2027, 13, 1)).toBe(parseDay('2028-01-01'));
    expect(dayNumber(2027, 2, 29)).toBe(parseDay('2027-03-01'));
    expect(dayNumber(2027, 3, 0)).toBe(parseDay('2027-02-28'));
  });
});

describe('isIsoDay', () => {
  it('takes real calendar days only', () => {
    expect(isIsoDay('2027-02-28')).toBe(true);
    expect(isIsoDay('2028-02-29')).toBe(true);
    expect(isIsoDay('2000-02-29')).toBe(true);
    expect(isIsoDay('2027-02-29')).toBe(false);
    expect(isIsoDay('2100-02-29')).toBe(false);
    expect(isIsoDay('2027-04-31')).toBe(false);
    expect(isIsoDay('2027-13-01')).toBe(false);
    expect(isIsoDay('2027-00-10')).toBe(false);
    expect(isIsoDay('2027-01-00')).toBe(false);
  });

  it('refuses other shapes and types', () => {
    for (const value of [
      '2027-1-05',
      '27-01-05',
      '2027/01/05',
      '2027-01-05T00:00:00Z',
      ' 2027-01-05',
      '',
      null,
      undefined,
      20270105,
      new Date(0),
    ]) {
      expect(isIsoDay(value)).toBe(false);
    }
  });
});

describe('localToday', () => {
  it("reads the learner's own calendar, not UTC's", () => {
    // Built from local fields, so these hold in any time zone.
    expect(localToday(new Date(2027, 0, 31, 0, 0, 1))).toBe(
      parseDay('2027-01-31'),
    );
    expect(localToday(new Date(2027, 0, 31, 23, 59, 59))).toBe(
      parseDay('2027-01-31'),
    );
    expect(localToday(new Date(2028, 1, 29, 12))).toBe(parseDay('2028-02-29'));
  });

  it('moves one day at local midnight, also over a clock change', () => {
    // Late March and late October hold the European clock changes; a day
    // with 23 or 25 hours is still one day.
    for (const [m, d] of [
      [2, 27],
      [2, 28],
      [9, 30],
      [9, 31],
    ]) {
      const before = localToday(new Date(2027, m, d, 23, 59, 59));
      const after = localToday(new Date(2027, m, d + 1, 0, 0, 1));
      expect(after - before).toBe(1);
      expect(localToday(new Date(2027, m, d, 12))).toBe(
        dayNumber(2027, m + 1, d),
      );
    }
  });

  it('uses the clock when given nothing', () => {
    const now = new Date();
    const today = localToday();
    // Allow for the test running over midnight.
    expect([localToday(now), localToday(now) + 1]).toContain(today);
  });
});

describe('plan weeks', () => {
  it('starts on Monday 7 December 2026 and ends on Sunday 22 August 2027', () => {
    expect(isoDay(START)).toBe('2026-12-07');
    expect(isoDay(TARGET_END)).toBe('2027-08-22');
    expect(weekday(START)).toBe(0);
    expect(weekday(TARGET_END)).toBe(6);
    expect(weekOf(TARGET_END)).toBe(WEEKS);
    expect(weekStart(WEEKS) + 6).toBe(TARGET_END);
  });

  it('numbers weekdays and weeks, before the start too', () => {
    expect(weekday(START + 6)).toBe(6);
    expect(weekday(START + 7)).toBe(0);
    expect(weekday(START - 1)).toBe(6);
    expect(weekday(START - 7)).toBe(0);
    expect(weekOf(START)).toBe(1);
    expect(weekOf(START + 6)).toBe(1);
    expect(weekOf(START + 7)).toBe(2);
    expect(weekOf(START - 1)).toBe(0);
    expect(weekOf(START - 8)).toBe(-1);
    expect(weekStart(1)).toBe(START);
    expect(weekStart(weekOf(parseDay('2027-03-03')))).toBe(
      parseDay('2027-03-01'),
    );
  });

  it('keeps weeks seven days long over the year end and February', () => {
    const newYear = parseDay('2027-01-01');
    expect(weekday(newYear)).toBe(4); // a Friday
    expect(weekStart(weekOf(newYear))).toBe(parseDay('2026-12-28'));
    expect(weekStart(weekOf(parseDay('2027-03-01')))).toBe(
      parseDay('2027-03-01'),
    );
  });
});

describe('formatting', () => {
  it('writes days in UTC, so a time zone never shifts them', () => {
    expect(formatDay(START)).toBe('7 Dec');
    expect(formatDayYear(START)).toBe('7 Dec 2026');
    expect(formatWeekday(START)).toBe('Mon 7 Dec');
    expect(formatMonth(START)).toBe('Dec');
    expect(formatMonth(START, true)).toBe('December 2026');
    expect(formatDayYear(parseDay('2028-02-29'))).toBe('29 Feb 2028');
    expect(formatWeekday(TARGET_END)).toBe('Sun 22 Aug');
  });

  it('rounds to one decimal and counts words', () => {
    expect(oneDecimal(2.46)).toBe('2.5');
    expect(oneDecimal(3)).toBe('3');
    expect(oneDecimal(0.04)).toBe('0');
    expect(plural(1, 'day')).toBe('1 day');
    expect(plural(-1, 'day')).toBe('-1 day');
    expect(plural(0, 'day')).toBe('0 days');
    expect(plural(3, 'card')).toBe('3 cards');
  });
});
