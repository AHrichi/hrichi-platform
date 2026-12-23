import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  DestroyRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  ALL_PERMISSIONS,
  type AppPermission,
  type Credentials,
  isSignInName,
  leavesNoOwner,
  type Localized,
  losesTeamAccess,
  type Me,
  normalizeSignInName,
  PERMISSION_GROUPS,
  type Role,
  type RoleAccess,
  roleIdFor,
  roleNameProblems,
  type StaffMember,
  byLastSeen,
  isOnNow,
  isQuiet,
  oneTimeTooOld,
  type StaffDevice,
  type StaffSignIn,
} from '@ah/products/gabes/domain';
import { AhButton, AhFoldSection, AhHint, AhSwitch } from '@ah/ui';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { ParkSession } from '../../park/park-session';
import { BuildI18n } from '../build-i18n';
import { TeamI18n } from './team-i18n';
import { PageLead } from '../help/page-lead';
import { AdminI18n } from '../admin/admin-i18n';

/** A one-time password on screen, with whose it is. */
interface HandOver extends Credentials {
  readonly fullName: string;
}

/** A change that needs a second tap: what it says, and what it does. */
interface Pending {
  readonly text: string;
  readonly run: () => Promise<void>;
}

const EMPTY_NAME: Localized = { ar: '', fr: '', en: '' };

/**
 * Team and access (ADR-0037, team addendum): the people who sign in,
 * each one's role, and what each role may do. Accounts are made here, never
 * by sign-up or email (ADR-0035). The database decides every change (RLS
 * on `staff`, `role` and `role_permission`, its guards on the locked owner
 * role and its audit log); the page only says beforehand what it would
 * refuse. Needs a connection, and `staff.manage`.
 */
@Component({
  selector: 'ga-team-screen',
  imports: [AhButton, AhFoldSection, AhHint, AhSwitch, PageLead, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './team-screen.html',
  styleUrls: ['../build.scss', './team-screen.scss'],
})
export class TeamScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly team = inject(TeamI18n);
  private readonly admin = inject(AdminI18n);
  private readonly remote = inject(PARK_REMOTE);
  private readonly session = inject(ParkSession);

  protected readonly groups = PERMISSION_GROUPS;
  protected readonly total = ALL_PERMISSIONS.length;
  protected readonly langs = ['ar', 'fr', 'en'] as const;

  protected readonly staff = signal<readonly StaffMember[]>([]);
  protected readonly roles = signal<readonly Role[]>([]);
  protected readonly access = signal<readonly RoleAccess[]>([]);
  protected readonly me = signal<Me | null>(null);
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly message = signal('');
  protected readonly handOver = signal<HandOver | null>(null);
  protected readonly copied = signal(false);
  /** Each person's devices and when last seen (ADR-0055); empty if unknown. */
  protected readonly signIns = signal<ReadonlyMap<string, StaffSignIn>>(
    new Map(),
  );
  protected readonly now = signal(new Date());
  protected readonly pending = signal<Pending | null>(null);

  // Adding a person: folded until asked for, at the top of the page.
  protected readonly adding = signal(false);
  protected readonly fullName = signal('');
  protected readonly signInName = signal('');
  protected readonly newRoleOf = signal('');

  // The role on screen, its name being edited, and a new role.
  protected readonly selected = signal('');
  protected readonly draftName = signal<Localized>(EMPTY_NAME);
  protected readonly newName = signal<Localized>(EMPTY_NAME);
  protected readonly startFrom = signal('');

  private readonly confirmBox =
    viewChild<ElementRef<HTMLElement>>('confirmBox');

  protected readonly activeCount = computed(
    () => this.staff().filter((s) => s.active).length,
  );

  protected readonly role = computed(
    () =>
      this.roles().find((r) => r.id === this.selected()) ??
      this.roles()[0] ??
      null,
  );

  protected readonly pickedId = computed(() => this.role()?.id ?? '');

  protected readonly roleMembers = computed(() => {
    const id = this.role()?.id;
    return this.staff().filter((s) => s.roleId === id);
  });

  /** Who has the app open now, last seen first. */
  protected readonly onNow = computed(() =>
    [...this.signIns().values()]
      .filter((s) => isOnNow(s.seenAt, this.now()))
      .sort(byLastSeen)
      .map((s) => ({
        sign: s,
        member: this.staff().find((m) => m.id === s.staffId),
      }))
      .filter((x) => x.member !== undefined),
  );

  constructor() {
    void this.load();
    // Who is on now changes while the page is open.
    const every = setInterval(() => {
      this.now.set(new Date());
      void this.loadSignIns();
    }, 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(every));
  }

  protected signIn(member: StaffMember): StaffSignIn | null {
    return this.signIns().get(member.id) ?? null;
  }

  protected on(member: StaffMember): boolean {
    return isOnNow(this.signIn(member)?.seenAt ?? null, this.now());
  }

  protected ago(iso: string): string {
    return this.admin.ago(iso, this.now());
  }

  protected quiet(device: StaffDevice): boolean {
    return isQuiet(device, this.now());
  }

  protected oldOneTime(member: StaffMember): boolean {
    const s = this.signIn(member);
    return s !== null && oneTimeTooOld(s, this.now());
  }

  protected async copy(text: string): Promise<void> {
    try {
      await globalThis.navigator.clipboard.writeText(text);
      this.copied.set(true);
    } catch {
      // No clipboard here: the password stays on screen to read out.
    }
  }

  protected signOutDevice(member: StaffMember, device: StaffDevice): void {
    this.clear();
    void this.act(async () => {
      const n = await this.remote.signOut(member.id, device.id);
      this.message.set(this.team.t().signIns.signedOut(this.i18n.n(n, 0)));
    });
  }

  protected signOutAll(member: StaffMember): void {
    this.clear();
    const t = this.team.t().signIns;
    const run = async () => {
      const n = await this.remote.signOut(member.id);
      this.message.set(t.signedOut(this.i18n.n(n, 0)));
    };
    if (this.isMe(member)) {
      void this.act(run);
      return;
    }
    this.ask(t.confirmAll(member.fullName), run);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected startAdding(): void {
    this.adding.set(true);
    setTimeout(() => document.getElementById('team-full-name')?.focus());
  }

  protected roleName(id: string): string {
    const role = this.roles().find((r) => r.id === id);
    return role ? this.i18n.local(role.name) : id;
  }

  protected allows(roleId: string, permission: AppPermission): boolean {
    const role = this.roles().find((r) => r.id === roleId);
    if (role?.locked) return true;
    return (
      this.access()
        .find((a) => a.roleId === roleId)
        ?.permissions.includes(permission) ?? false
    );
  }

  protected allowedCount(roleId: string): number {
    return ALL_PERMISSIONS.filter((p) => this.allows(roleId, p)).length;
  }

  protected membersOf(roleId: string): number {
    return this.staff().filter((s) => s.roleId === roleId).length;
  }

  protected isMe(member: StaffMember): boolean {
    return member.id === this.me()?.staffId;
  }

  protected pick(roleId: string): void {
    this.selected.set(roleId);
    const role = this.roles().find((r) => r.id === roleId);
    this.draftName.set(role ? { ...role.name } : EMPTY_NAME);
    this.message.set('');
  }

  protected setDraft(lang: keyof Localized, event: Event): void {
    this.draftName.update((n) => ({ ...n, [lang]: this.value(event) }));
  }

  protected setNew(lang: keyof Localized, event: Event): void {
    this.newName.update((n) => ({ ...n, [lang]: this.value(event) }));
  }

  // ------------------------------------------------------------ people --

  protected async create(event: Event): Promise<void> {
    event.preventDefault();
    const t = this.team.t().add;
    this.clear();
    const fullName = this.fullName().trim();
    const signInName = normalizeSignInName(this.signInName());
    if (!fullName) return this.problem.set(t.missingName);
    if (!isSignInName(signInName)) return this.problem.set(t.invalidName);
    await this.act(async () => {
      const made = await this.remote.createStaff({
        fullName,
        signInName,
        roleId: this.newRoleOf() || this.defaultRole(),
      });
      this.handOver.set({ ...made, fullName });
      this.fullName.set('');
      this.signInName.set('');
    });
  }

  /** A new one-time password; their devices are signed out with it. */
  protected reset(member: StaffMember): void {
    this.clear();
    this.ask(this.team.t().signIns.confirmReset(member.fullName), async () => {
      const made = await this.remote.resetPassword(member.id);
      // The password is changed: what follows only tidies and tells.
      await this.remote.notePassword(member.id, 'reset').catch(() => undefined);
      if (!this.isMe(member)) {
        await this.remote.signOut(member.id).catch(() => 0);
      }
      this.handOver.set({ ...made, fullName: member.fullName });
    });
  }

  protected async setActive(
    member: StaffMember,
    active: boolean,
  ): Promise<void> {
    this.clear();
    if (leavesNoOwner(this.staff(), this.roles(), member.id, { active })) {
      return this.problem.set(this.team.t().errors.lastOwner);
    }
    await this.act(() => this.remote.setStaffActive(member.id, active), true);
  }

  protected async changeRole(member: StaffMember, event: Event): Promise<void> {
    const roleId = this.value(event);
    const select = event.target as HTMLSelectElement;
    this.clear();
    if (roleId === member.roleId) return;
    if (leavesNoOwner(this.staff(), this.roles(), member.id, { roleId })) {
      select.value = member.roleId;
      return this.problem.set(this.team.t().errors.lastOwner);
    }
    const run = () => this.remote.setStaffRole(member.id, roleId);
    const me = this.me();
    if (
      me &&
      losesTeamAccess(me, this.access(), {
        kind: 'role',
        staffId: member.id,
        roleId,
      })
    ) {
      // Back to what is kept until the second tap.
      select.value = member.roleId;
      return this.ask(this.team.t().confirm.loseAccess, run);
    }
    await this.act(run, true);
  }

  // ------------------------------------------------------------- roles --

  protected async toggle(
    permission: AppPermission,
    granted: boolean,
  ): Promise<void> {
    const role = this.role();
    if (!role || role.locked) return;
    this.clear();
    const run = () =>
      this.remote.setRolePermission(role.id, permission, granted);
    const me = this.me();
    if (
      me &&
      losesTeamAccess(me, this.access(), {
        kind: 'permission',
        roleId: role.id,
        permission,
        granted,
      })
    ) {
      return this.ask(this.team.t().confirm.loseAccess, run);
    }
    await this.act(run, true);
  }

  protected async rename(event: Event): Promise<void> {
    event.preventDefault();
    const role = this.role();
    if (!role || role.locked) return;
    const t = this.team.t().roles;
    this.clear();
    const name = trimmed(this.draftName());
    if (roleNameProblems(name).length) return this.problem.set(t.nameMissing);
    await this.act(async () => {
      await this.remote.renameRole(role.id, name);
      this.message.set(t.renamed);
    });
  }

  protected async createRole(event: Event): Promise<void> {
    event.preventDefault();
    const t = this.team.t().roles;
    this.clear();
    const name = trimmed(this.newName());
    if (roleNameProblems(name).length) return this.problem.set(t.nameMissing);
    const id = roleIdFor(
      name,
      this.roles().map((r) => r.id),
    );
    const from = this.startFrom();
    await this.act(async () => {
      await this.remote.createRole(id, name);
      if (from) {
        for (const p of ALL_PERMISSIONS.filter((p) => this.allows(from, p))) {
          await this.remote.setRolePermission(id, p, true);
        }
      }
      this.newName.set(EMPTY_NAME);
      this.startFrom.set('');
      this.selected.set(id);
      this.draftName.set(name);
      this.message.set(t.created(this.i18n.local(name)));
    });
  }

  protected removeRole(): void {
    const role = this.role();
    if (!role || role.locked || this.roleMembers().length > 0) return;
    this.clear();
    const name = this.i18n.local(role.name);
    this.ask(this.team.t().confirm.remove(name), async () => {
      await this.remote.deleteRole(role.id);
      this.message.set(this.team.t().roles.removed(name));
      this.pick(this.roles().find((r) => r.id !== role.id)?.id ?? '');
    });
  }

  // ---------------------------------------------------------- confirm --

  protected async confirm(): Promise<void> {
    const pending = this.pending();
    this.pending.set(null);
    if (pending) await this.act(pending.run, true);
  }

  protected cancel(): void {
    this.pending.set(null);
  }

  private ask(text: string, run: () => Promise<void>): void {
    this.pending.set({ text, run });
    setTimeout(() => this.confirmBox()?.nativeElement.focus());
  }

  // ---------------------------------------------------------- loading --

  private defaultRole(): string {
    const free = this.roles().filter((r) => !r.locked);
    return (free.find((r) => r.id === 'operator') ?? free[0])?.id ?? '';
  }

  private clear(): void {
    this.problem.set('');
    this.message.set('');
    this.handOver.set(null);
    this.copied.set(false);
  }

  /** Runs a change, reloads, and says what went wrong if it did. */
  private async act(
    change: () => Promise<void>,
    savedNote = false,
  ): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await change();
      if (savedNote && !this.message()) {
        this.message.set(this.team.t().saved);
      }
    } catch (error) {
      this.problem.set(this.explain(error));
    } finally {
      await this.load();
      this.busy.set(false);
    }
  }

  private explain(error: unknown): string {
    const e = this.team.t().errors;
    const a = this.team.t().add;
    if (remoteErrorKind(error) === 'offline') return e.offline;
    const reason = error instanceof Error ? error.message : '';
    if (reason === 'name-taken') return a.taken;
    if (reason === 'not-allowed' || /row-level security|42501/i.test(reason)) {
      return e.notAllowed;
    }
    if (/last active member|last-owner/i.test(reason)) return e.lastOwner;
    if (/is locked|^locked$/i.test(reason)) return e.locked;
    if (/role-in-use|foreign key/i.test(reason)) return e.roleInUse;
    if (/role-taken|duplicate key/i.test(reason)) return e.roleTaken;
    return e.failed;
  }

  /** An older server has no sign-ins: the page goes on without them. */
  private async loadSignIns(): Promise<void> {
    try {
      const list = await this.remote.signIns();
      this.signIns.set(new Map(list.map((s) => [s.staffId, s])));
      this.now.set(new Date());
    } catch {
      // Left as they were.
    }
  }

  private async load(): Promise<void> {
    try {
      const [staff, roles, access, me] = await Promise.all([
        this.remote.staffList(),
        this.remote.roles(),
        this.remote.rolePermissions(),
        this.session.me()
          ? Promise.resolve(this.session.me())
          : this.remote.me(),
      ]);
      this.staff.set(staff);
      this.roles.set(roles);
      this.access.set(access);
      this.me.set(me);
      if (!roles.some((r) => r.id === this.selected())) {
        this.pick(roles.find((r) => !r.locked)?.id ?? roles[0]?.id ?? '');
      }
      await this.loadSignIns();
    } catch {
      this.problem.set(this.team.t().errors.offline);
    } finally {
      this.loaded.set(true);
    }
  }
}

function trimmed(name: Localized): Localized {
  return { ar: name.ar.trim(), fr: name.fr.trim(), en: name.en.trim() };
}
