import { passwordAllowed, passwordChecks } from './access';
import type { AuditEntry } from './audit';
import { connectionLevel } from './health';
import {
  byLastSeen,
  isOnNow,
  isQuiet,
  oneTimeTooOld,
  type StaffSignIn,
} from './sign-ins';
import {
  isLogTable,
  logAreaOf,
  logDays,
  logVerb,
  periodStart,
} from './team-log';

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 1,
  at: '2026-12-23T10:00:00.000Z',
  actorId: 'a',
  actorName: 'Fares',
  table: 'cinema_booking',
  action: 'update',
  rowKey: 'k',
  subject: 'Gharbi',
  before: null,
  after: null,
  ...over,
});

describe('the action log (ADR-0055)', () => {
  it('puts each table in one area, and knows the ones it can name', () => {
    expect(logAreaOf('staff_password')).toBe('team');
    expect(logAreaOf('cinema_booking')).toBe('visitors');
    expect(logAreaOf('park_event')).toBe('plans');
    expect(logAreaOf('price')).toBe('park');
    expect(logAreaOf('nothing')).toBeNull();
    expect(isLogTable('camp_booking')).toBe(true);
    expect(isLogTable('build_event')).toBe(false);
  });

  it('says what an entry did in one word', () => {
    expect(logVerb(entry({ action: 'insert' }))).toBe('added');
    expect(logVerb(entry({ action: 'delete' }))).toBe('removed');
    expect(
      logVerb(
        entry({ before: { status: 'booked' }, after: { status: 'cancelled' } }),
      ),
    ).toBe('cancelled');
    expect(
      logVerb(
        entry({ before: { paid_at: null }, after: { paid_at: '2026-12-23' } }),
      ),
    ).toBe('paid');
    expect(
      logVerb(
        entry({ before: { paid_at: '2026-12-23' }, after: { paid_at: null } }),
      ),
    ).toBe('unpaid');
    expect(
      logVerb(
        entry({ table: 'reservation_request', after: { status: 'confirmed' } }),
      ),
    ).toBe('confirmed');
    expect(
      logVerb(entry({ table: 'screening', after: { cancelled: true } })),
    ).toBe('cancelled');
    expect(logVerb(entry({ table: 'staff', after: { active: false } }))).toBe(
      'deactivated',
    );
    expect(logVerb(entry({ table: 'staff', after: { role_id: 'x' } }))).toBe(
      'changed',
    );
    expect(
      logVerb(
        entry({ table: 'staff_session', before: { devices: 1, all: false } }),
      ),
    ).toBe('signed-out-one');
    expect(
      logVerb(
        entry({ table: 'staff_session', before: { devices: 3, all: true } }),
      ),
    ).toBe('signed-out-all');
    expect(
      logVerb(entry({ table: 'staff_password', after: { password: 'reset' } })),
    ).toBe('password-reset');
    expect(
      logVerb(
        entry({ table: 'staff_password', after: { password: 'chosen' } }),
      ),
    ).toBe('password-chosen');
  });

  it('groups by day at the park, which starts an hour before UTC’s', () => {
    const days = logDays([
      entry({ id: 3, at: '2026-12-23T23:30:00.000Z' }),
      entry({ id: 2, at: '2026-12-23T09:00:00.000Z' }),
      entry({ id: 1, at: '2026-12-22T22:59:00.000Z' }),
    ]);
    expect(days.map((d) => [d.day, d.entries.map((e) => e.id)])).toEqual([
      ['2026-12-24', [3]],
      ['2026-12-23', [2]],
      ['2026-12-22', [1]],
    ]);
  });

  it('starts today at midnight at the park, a week seven days back', () => {
    const now = new Date('2026-12-23T23:30:00.000Z'); // 00:30 on the 24th
    expect(periodStart('today', now)).toBe('2026-12-23T23:00:00.000Z');
    expect(periodStart('week', now)).toBe('2026-12-16T23:30:00.000Z');
    expect(periodStart('all', now)).toBeNull();
  });
});

describe('passwords', () => {
  it('checks length, names and the passwords tried first', () => {
    expect(passwordChecks('short')).toEqual({
      length: false,
      'not-name': true,
      'not-simple': true,
    });
    expect(
      passwordChecks('sami.trabelsi!99', ['sami', 'Sami Trabelsi']),
    ).toMatchObject({ 'not-name': false });
    expect(passwordChecks('1234567890')['not-simple']).toBe(false);
    expect(passwordChecks('aaaaaaaaaaaa')['not-simple']).toBe(false);
    expect(passwordChecks('Gabes2026!!')['not-simple']).toBe(false);
    expect(passwordChecks('azertyuiop')['not-simple']).toBe(false);
    expect(passwordAllowed('palmier-tyrolienne-7', ['sami'])).toBe(true);
  });
});

describe('who is signed in', () => {
  const now = new Date('2026-12-23T12:00:00.000Z');
  const person = (over: Partial<StaffSignIn>): StaffSignIn => ({
    staffId: 's',
    seenAt: null,
    seenDevice: null,
    lastSignIn: null,
    oneTimePassword: false,
    passwordAt: null,
    passwordHow: null,
    devices: [],
    ...over,
  });

  it('is on now within five minutes, and a device is quiet after a month', () => {
    expect(isOnNow('2026-12-23T11:56:00.000Z', now)).toBe(true);
    expect(isOnNow('2026-12-23T11:54:00.000Z', now)).toBe(false);
    expect(isOnNow(null, now)).toBe(false);
    const device = {
      id: 'd',
      since: '2026-10-01T00:00:00.000Z',
      last: '2026-11-30T00:00:00.000Z',
      device: 'Chrome · Android',
      mine: false,
    };
    expect(isQuiet(device, now)).toBe(false);
    expect(isQuiet({ ...device, last: '2026-11-20T00:00:00.000Z' }, now)).toBe(
      true,
    );
  });

  it('flags a one-time password over a week old, and sorts by last seen', () => {
    expect(
      oneTimeTooOld(
        person({
          oneTimePassword: true,
          passwordAt: '2026-12-10T00:00:00.000Z',
        }),
        now,
      ),
    ).toBe(true);
    expect(
      oneTimeTooOld(
        person({
          oneTimePassword: false,
          passwordAt: '2026-12-10T00:00:00.000Z',
        }),
        now,
      ),
    ).toBe(false);
    const a = person({ staffId: 'a', seenAt: '2026-12-23T10:00:00.000Z' });
    const b = person({ staffId: 'b', seenAt: '2026-12-23T11:00:00.000Z' });
    const c = person({ staffId: 'c' });
    expect([a, c, b].sort(byLastSeen).map((p) => p.staffId)).toEqual([
      'b',
      'a',
      'c',
    ]);
  });

  it('warns at 80% of the connections', () => {
    expect(connectionLevel(10, 60)).toBe('ok');
    expect(connectionLevel(50, 60)).toBe('warning');
    expect(connectionLevel(3, 0)).toBe('ok');
  });
});
