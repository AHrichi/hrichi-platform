import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSIONS,
  isRoleId,
  leavesNoOwner,
  losesTeamAccess,
  type Me,
  PERMISSION_GROUPS,
  type Role,
  type RoleAccess,
  roleIdFor,
  roleNameProblems,
  type StaffMember,
} from './access';

const ROLES: Role[] = [
  {
    id: 'owner',
    name: { ar: 'المالك', fr: 'Propriétaire', en: 'Owner' },
    locked: true,
  },
  {
    id: 'supervisor',
    name: { ar: 'المشرف', fr: 'Superviseur', en: 'Supervisor' },
    locked: false,
  },
];

const person = (id: string, roleId: string, active = true): StaffMember => ({
  id,
  fullName: id,
  roleId,
  active,
  signInName: id,
});

describe('permission groups', () => {
  it('hold every permission exactly once', () => {
    const grouped = PERMISSION_GROUPS.flatMap((g) => g.permissions);
    expect([...grouped].sort()).toEqual([...ALL_PERMISSIONS].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
  });
});

describe('role ids', () => {
  it('come from the English or French name, as the database allows', () => {
    const name = { ar: 'أمين الصندوق', fr: 'Caissière', en: 'Ticket desk' };
    expect(roleIdFor(name, [])).toBe('ticket-desk');
    expect(roleIdFor({ ...name, en: '' }, [])).toBe('caissiere');
    expect(roleIdFor(name, ['ticket-desk', 'ticket-desk-2'])).toBe(
      'ticket-desk-3',
    );
    expect(roleIdFor({ ar: 'حارس', fr: '', en: '' }, ['role'])).toBe('role-2');
    expect(roleIdFor({ ar: '', fr: '', en: '1st aid team!' }, [])).toBe(
      'st-aid-team',
    );
    for (const id of ['ticket-desk', 'caissiere', 'role-2', 'st-aid-team']) {
      expect(isRoleId(id), id).toBe(true);
    }
    expect(isRoleId('Owner')).toBe(false);
    expect(isRoleId('x')).toBe(false);
  });

  it('need a name in every language', () => {
    expect(roleNameProblems({ ar: 'حارس', fr: ' ', en: 'Guard' })).toEqual([
      'fr',
    ]);
  });
});

describe('the owner keeps an active member', () => {
  it('refuses to deactivate or move the last active owner', () => {
    const staff = [person('a', 'owner'), person('b', 'supervisor')];
    expect(leavesNoOwner(staff, ROLES, 'a', { active: false })).toBe(true);
    expect(leavesNoOwner(staff, ROLES, 'a', { roleId: 'supervisor' })).toBe(
      true,
    );
    expect(leavesNoOwner(staff, ROLES, 'a', { roleId: 'owner' })).toBe(false);
    expect(leavesNoOwner(staff, ROLES, 'b', { active: false })).toBe(false);
  });

  it('allows it while another active owner remains', () => {
    const a = person('a', 'owner');
    const d = person('d', 'owner', false);
    const staff = [a, person('c', 'owner'), d];
    expect(leavesNoOwner(staff, ROLES, 'a', { active: false })).toBe(false);
    expect(leavesNoOwner([a, d], ROLES, 'a', { active: false })).toBe(true);
  });
});

describe('losing this page', () => {
  const me: Me = {
    staffId: 'b',
    fullName: 'B',
    roleId: 'supervisor',
    permissions: ['staff.manage'],
  };
  const access: RoleAccess[] = [
    { roleId: 'supervisor', permissions: ['staff.manage', 'checks.record'] },
    { roleId: 'operator', permissions: ['checks.record'] },
  ];

  it('is flagged when my own role loses staff.manage or I move to one without it', () => {
    expect(
      losesTeamAccess(me, access, {
        kind: 'permission',
        roleId: 'supervisor',
        permission: 'staff.manage',
        granted: false,
      }),
    ).toBe(true);
    expect(
      losesTeamAccess(me, access, {
        kind: 'role',
        staffId: 'b',
        roleId: 'operator',
      }),
    ).toBe(true);
  });

  it('is not flagged for other people, other roles or other permissions', () => {
    expect(
      losesTeamAccess(me, access, {
        kind: 'role',
        staffId: 'x',
        roleId: 'operator',
      }),
    ).toBe(false);
    expect(
      losesTeamAccess(me, access, {
        kind: 'permission',
        roleId: 'operator',
        permission: 'staff.manage',
        granted: false,
      }),
    ).toBe(false);
    expect(
      losesTeamAccess(me, access, {
        kind: 'permission',
        roleId: 'supervisor',
        permission: 'checks.record',
        granted: false,
      }),
    ).toBe(false);
  });
});
