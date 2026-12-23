import {
  type CheckEvent,
  SAMPLE_IDS,
  SYSTEM_ACTOR,
} from '@ah/products/gabes/domain';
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

  it('signs people out, notes passwords, and filters the log (ADR-0055)', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const people = await remote.signIns();
    const [me, second] = people;
    expect(me?.devices.filter((d) => d.mine)).toHaveLength(1);
    // Oneself: every device but this one.
    expect(await remote.signOut(me?.staffId ?? '')).toBe(1);
    expect((await remote.signIns())[0]?.devices.map((d) => d.mine)).toEqual([
      true,
    ]);
    expect(await remote.signOut(second?.staffId ?? '', 'demo-session-3')).toBe(
      1,
    );
    await remote.notePassword(second?.staffId ?? '', 'reset');

    const team = await remote.auditLog(null, 50, {
      tables: ['staff_session', 'staff_password'],
    });
    expect(team.map((e) => e.table)).toContain('staff_password');
    expect(
      team.every((e) => ['staff_session', 'staff_password'].includes(e.table)),
    ).toBe(true);
    const nobody = await remote.auditLog(null, 50, { actor: SYSTEM_ACTOR });
    expect(nobody.every((e) => e.actorId === null)).toBe(true);
    expect(nobody.length).toBeGreaterThan(0);
    const since = new Date(Date.now() - 3_600_000).toISOString();
    const recent = await remote.auditLog(null, 50, { since });
    expect(recent.every((e) => e.at >= since)).toBe(true);
    const old = await remote.auditLog(null, 50, 'qualification');
    expect(old.map((e) => e.table)).toEqual(['qualification']);
  });
});
