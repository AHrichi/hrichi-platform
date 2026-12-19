import { type CheckEvent, SAMPLE_IDS } from '@ah/products/gabes/domain';
import { DemoParkRemote } from './demo-park-remote';

const NOW = new Date('2026-12-01T10:00:00Z');

const fault: CheckEvent = {
  id: '0b9c2f5e-6f0e-4a55-9a3e-2d6c1b7f9a10',
  activityId: SAMPLE_IDS.zipline,
  kind: 'during-day',
  passed: false,
  at: NOW.toISOString(),
  by: 'demo-staff-1',
  note: 'Brake block worn',
};

describe('DemoParkRemote', () => {
  it('serves the sample day and says it is a demo', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const day = await remote.today();
    expect(remote.isDemo).toBe(true);
    expect(day.activities).toHaveLength(5);
  });

  it('stores a check once, however many times it is sent', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const before = (await remote.today()).checks.length;
    await remote.recordCheck(fault);
    await remote.recordCheck(fault);
    await remote.recordCheck({ ...fault, note: 'changed on resend' });
    const checks = (await remote.today()).checks;
    expect(checks).toHaveLength(before + 1);
    expect(checks.at(-1)?.note).toBe('Brake block worn');
  });

  it('changes roles and what they may do, as the database allows', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const [owner, second] = await remote.staffList();
    await remote.setStaffRole(second?.id ?? '', 'supervisor');
    expect((await remote.staffList())[1]?.roleId).toBe('supervisor');
    // The last active owner can't be moved to another role.
    await expect(
      remote.setStaffRole(owner?.id ?? '', 'operator'),
    ).rejects.toThrow('last-owner');

    await remote.setRolePermission('operator', 'drills.record', true);
    await remote.setRolePermission('operator', 'wind.record', false);
    const operator = (await remote.rolePermissions()).find(
      (a) => a.roleId === 'operator',
    );
    expect(operator?.permissions).toEqual(['checks.record', 'drills.record']);
    await expect(
      remote.setRolePermission('owner', 'staff.manage', false),
    ).rejects.toThrow('locked');
  });

  it('makes, renames and deletes roles nobody holds', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const name = { ar: 'الصندوق', fr: 'Caisse', en: 'Ticket desk' };
    await remote.createRole('ticket-desk', name);
    await expect(remote.createRole('ticket-desk', name)).rejects.toThrow(
      'role-taken',
    );
    await remote.renameRole('ticket-desk', { ...name, en: 'Tickets' });
    expect(
      (await remote.roles()).find((r) => r.id === 'ticket-desk')?.name.en,
    ).toBe('Tickets');
    const [, second] = await remote.staffList();
    await remote.setStaffRole(second?.id ?? '', 'ticket-desk');
    await expect(remote.deleteRole('ticket-desk')).rejects.toThrow(
      'role-in-use',
    );
    await remote.setStaffRole(second?.id ?? '', 'operator');
    await remote.deleteRole('ticket-desk');
    expect((await remote.roles()).map((r) => r.id)).not.toContain(
      'ticket-desk',
    );
    await expect(remote.deleteRole('owner')).rejects.toThrow('locked');
  });
});
