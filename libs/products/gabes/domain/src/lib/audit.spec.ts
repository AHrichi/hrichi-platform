import { type AuditEntry, auditChanges, isAuditTable } from './audit';

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 1,
  at: '2026-12-01T09:00:00Z',
  actorId: 's1',
  actorName: 'Owner',
  table: 'activity',
  action: 'update',
  rowKey: 'a1',
  subject: { ar: 'ع', fr: 'Tyrolienne', en: 'Zipline' },
  before: null,
  after: null,
  ...over,
});

describe('auditChanges', () => {
  it('lists what an update changed, before and after', () => {
    expect(
      auditChanges(
        entry({
          before: { wind_limit_kmh: 30, active: true },
          after: { wind_limit_kmh: 25, active: false },
        }),
      ),
    ).toEqual([
      { field: 'active', before: true, after: false },
      { field: 'wind_limit_kmh', before: 30, after: 25 },
    ]);
  });

  it('leaves out ids and timestamps, which nobody changes on purpose', () => {
    expect(
      auditChanges(
        entry({
          action: 'insert',
          after: {
            id: 'x',
            created_at: 'now',
            updated_by: 's1',
            capacity: 60,
          },
        }),
      ),
    ).toEqual([{ field: 'capacity', before: null, after: 60 }]);
  });

  it('shows a removed row as it was', () => {
    expect(
      auditChanges(entry({ action: 'delete', before: { phone: '190' } })),
    ).toEqual([{ field: 'phone', before: '190', after: null }]);
  });
});

describe('isAuditTable', () => {
  it('knows the tables the database audits', () => {
    expect(isAuditTable('screening')).toBe(true);
    expect(isAuditTable('check_event')).toBe(false);
  });
});
