import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote } from '@ah/products/gabes/data-access';
import { ALL_PERMISSIONS, type Me } from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { ParkSession } from '../../park/park-session';
import { TEAM_COPY } from './team-i18n';
import { TeamScreen } from './team-screen';

/** Renders until `done()` holds: zoneless, and the remote is async. */
async function until(
  harness: RouterTestingHarness,
  done: () => boolean = () => false,
  rounds = 40,
) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    if (done()) return;
  }
}

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function choose(select: HTMLSelectElement, value: string) {
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

function button(root: HTMLElement, text: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find((b) =>
    b.textContent?.includes(text),
  );
  if (!found) throw new Error(`No button "${text}"`);
  return found;
}

function switchFor(root: HTMLElement, label: string): HTMLButtonElement {
  const found = [
    ...root.querySelectorAll<HTMLButtonElement>('[role="switch"]'),
  ].find((s) => s.textContent?.includes(label));
  if (!found) throw new Error(`No switch "${label}"`);
  return found;
}

let remote: DemoParkRemote;

async function open(me?: (r: DemoParkRemote) => Promise<Me>, lang = 'en') {
  remote = new DemoParkRemote();
  const who = me ? await me(remote) : await remote.me();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'build/team', component: TeamScreen }]),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: ParkSession, useValue: { me: signal(who) } },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage(lang as 'en' | 'ar');
  const harness = await RouterTestingHarness.create('/build/team');
  const root = harness.routeNativeElement as HTMLElement;
  await until(harness, () => root.querySelectorAll('.person').length > 0);
  return { harness, root };
}

describe('TeamScreen', () => {
  afterEach(() => localStorage.clear());

  it('lists everyone with their role, and moves someone to another', async () => {
    const { harness, root } = await open();
    const people = root.querySelectorAll('.person');
    const staff = await remote.staffList();
    expect(people.length).toBe(staff.length);
    expect(people[0]?.textContent).toContain('You');

    const second = staff[1];
    const select = people[1]?.querySelector('select') as HTMLSelectElement;
    choose(select, 'supervisor');
    await until(harness, () => root.textContent?.includes('Saved.') ?? false);
    const after = await remote.staffList();
    expect(after.find((s) => s.id === second?.id)?.roleId).toBe('supervisor');
  });

  it('keeps the last active owner, whatever is picked', async () => {
    const { harness, root } = await open();
    const select = root.querySelector('.person select') as HTMLSelectElement;
    choose(select, 'operator');
    await until(harness);
    expect(root.querySelector('.problem')?.textContent).toContain(
      'one active owner',
    );
    expect((await remote.staffList())[0]?.roleId).toBe('owner');
    expect(select.value).toBe('owner');
  });

  it('shows the owner locked with every permission, and switches another role’s', async () => {
    const { harness, root } = await open();
    button(root, 'Owner').click();
    await until(harness);
    const owner = switchFor(root, 'Manage the team');
    expect(owner.disabled).toBe(true);
    expect(owner.getAttribute('aria-checked')).toBe('true');
    expect(root.textContent).toContain(
      `${ALL_PERMISSIONS.length} of ${ALL_PERMISSIONS.length} allowed`,
    );

    button(root, 'Operator').click();
    await until(harness);
    const drills = switchFor(root, 'Record drills');
    expect(drills.getAttribute('aria-checked')).toBe('false');
    drills.click();
    await until(
      harness,
      () =>
        switchFor(root, 'Record drills').getAttribute('aria-checked') ===
        'true',
    );
    const operator = (await remote.rolePermissions()).find(
      (a) => a.roleId === 'operator',
    );
    expect(operator?.permissions).toContain('drills.record');
  });

  it('makes an account and shows its one-time password once', async () => {
    const { harness, root } = await open();
    type(root.querySelector('#team-full-name') as HTMLInputElement, 'Ines K');
    type(root.querySelector('#team-sign-in') as HTMLInputElement, 'Ines.K');
    choose(
      root.querySelector('#team-new-role') as HTMLSelectElement,
      'builder',
    );
    button(root, 'Create the account').click();
    await until(harness, () => !!root.querySelector('.handover'));
    const handover = root.querySelector('.handover');
    expect(handover?.textContent).toContain('Hand this to Ines K in person');
    expect(handover?.textContent).toContain('ines.k');
    const made = (await remote.staffList()).find(
      (s) => s.signInName === 'ines.k',
    );
    expect(made?.roleId).toBe('builder');
    button(root, 'Done, I handed it over').click();
    await until(harness);
    expect(root.querySelector('.handover')).toBeNull();
  });

  it('creates a role from another’s permissions, then deletes it', async () => {
    const { harness, root } = await open();
    type(root.querySelector('#team-new-ar') as HTMLInputElement, 'الصندوق');
    type(root.querySelector('#team-new-fr') as HTMLInputElement, 'Caisse');
    type(root.querySelector('#team-new-en') as HTMLInputElement, 'Ticket desk');
    choose(
      root.querySelector('#team-start-from') as HTMLSelectElement,
      'supervisor',
    );
    button(root, 'Create the role').click();
    await until(harness, () => root.textContent?.includes('created') ?? false);
    const made = (await remote.rolePermissions()).find(
      (a) => a.roleId === 'ticket-desk',
    );
    expect([...(made?.permissions ?? [])].sort()).toEqual(
      ['checks.clear', 'checks.record', 'wind.record'].sort(),
    );
    expect(root.querySelector('#team-role-name')?.textContent).toContain(
      'Ticket desk',
    );

    button(root, 'Delete this role').click();
    await until(harness, () => !!root.querySelector('.confirm'));
    expect(root.querySelector('.confirm')?.textContent).toContain(
      'Delete the role “Ticket desk”?',
    );
    button(root, 'Yes, do it').click();
    await until(harness, () => root.textContent?.includes('deleted') ?? false);
    expect((await remote.roles()).map((r) => r.id)).not.toContain(
      'ticket-desk',
    );
  });

  it('asks before taking away my own access to this page', async () => {
    const { harness, root } = await open(async (r) => {
      // A supervisor allowed to manage the team, signed in as one.
      await r.setRolePermission('supervisor', 'staff.manage', true);
      const [, second] = await r.staffList();
      await r.setStaffRole(second?.id ?? '', 'supervisor');
      return {
        staffId: second?.id ?? '',
        fullName: second?.fullName ?? '',
        roleId: 'supervisor',
        permissions: ['staff.manage'],
      };
    });
    button(root, 'Supervisor').click();
    await until(harness);
    switchFor(root, 'Manage the team').click();
    await until(harness, () => !!root.querySelector('.confirm'));
    expect(root.querySelector('.confirm')?.textContent).toContain(
      'your own access',
    );
    let supervisor = (await remote.rolePermissions()).find(
      (a) => a.roleId === 'supervisor',
    );
    expect(supervisor?.permissions).toContain('staff.manage');
    expect(
      switchFor(root, 'Manage the team').getAttribute('aria-checked'),
    ).toBe('true');

    button(root, 'Cancel').click();
    await until(harness);
    expect(root.querySelector('.confirm')).toBeNull();

    switchFor(root, 'Manage the team').click();
    await until(harness, () => !!root.querySelector('.confirm'));
    button(root, 'Yes, do it').click();
    await until(harness, () => root.textContent?.includes('Saved.') ?? false);
    supervisor = (await remote.rolePermissions()).find(
      (a) => a.roleId === 'supervisor',
    );
    expect(supervisor?.permissions).not.toContain('staff.manage');
  });

  it('reads in Arabic', async () => {
    const { root } = await open(undefined, 'ar');
    expect(root.querySelector('h1')?.textContent).toBe('الفريق والصلاحيات');
    expect(root.textContent).toContain('أضف شخصًا');
  });
});

describe('team copy', () => {
  it('names every permission and group in every language', () => {
    for (const copy of Object.values(TEAM_COPY)) {
      for (const p of ALL_PERMISSIONS) {
        expect(copy.roles.names[p].trim().length, p).toBeGreaterThan(0);
        expect(copy.roles.hints[p].trim().length, p).toBeGreaterThan(0);
      }
    }
  });
});
