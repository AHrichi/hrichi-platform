import {
  backupLevel,
  backupsKeptEstimate,
  FREE_LIMITS,
  percentOf,
  phoneLevel,
  usageLevel,
  worstLevel,
} from './health';

const NOW = new Date('2026-12-01T09:00:00Z');
const hoursAgo = (h: number) =>
  new Date(NOW.getTime() - h * 3_600_000).toISOString();

describe('usage against the free plans', () => {
  it('asks for a look at 80% and is urgent at 95%', () => {
    const db = FREE_LIMITS.databaseBytes;
    expect(usageLevel(0.79 * db, db)).toBe('ok');
    expect(usageLevel(0.8 * db, db)).toBe('warning');
    expect(usageLevel(0.95 * db, db)).toBe('danger');
    expect(percentOf(120_000_000, db)).toBe(24);
  });
});

describe('backups', () => {
  it('are fine for 36 hours, late within a week, urgent after or if none', () => {
    expect(backupLevel(hoursAgo(20), NOW)).toBe('ok');
    expect(backupLevel(hoursAgo(36), NOW)).toBe('ok');
    expect(backupLevel(hoursAgo(37), NOW)).toBe('warning');
    expect(backupLevel(hoursAgo(24 * 7 + 1), NOW)).toBe('danger');
    expect(backupLevel(null, NOW)).toBe('danger');
  });

  it('take about eleven times the latest one on R2', () => {
    expect(backupsKeptEstimate(2_000_000)).toBe(22_000_000);
  });
});

describe('this phone', () => {
  it('needs a look when something was refused or waits over an hour', () => {
    expect(
      phoneLevel({ pending: 0, oldestPendingAt: null, refused: 0 }, NOW),
    ).toBe('ok');
    expect(
      phoneLevel(
        { pending: 2, oldestPendingAt: hoursAgo(0.5), refused: 0 },
        NOW,
      ),
    ).toBe('ok');
    expect(
      phoneLevel({ pending: 2, oldestPendingAt: hoursAgo(2), refused: 0 }, NOW),
    ).toBe('warning');
    expect(
      phoneLevel({ pending: 0, oldestPendingAt: null, refused: 1 }, NOW),
    ).toBe('warning');
  });
});

describe('worstLevel', () => {
  it('sums the page up by its worst part', () => {
    expect(worstLevel(['ok', 'ok'])).toBe('ok');
    expect(worstLevel(['ok', 'warning'])).toBe('warning');
    expect(worstLevel(['warning', 'danger', 'ok'])).toBe('danger');
  });
});
