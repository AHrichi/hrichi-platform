import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  type Credentials,
  isSignInName,
  normalizeSignInName,
  type Role,
  type StaffMember,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_REMOTE } from '../park/park-remote.token';

/** A one-time password on screen, with whose it is. */
interface HandOver extends Credentials {
  readonly fullName: string;
}

/**
 * Features 1 and 2, the admin side: accounts are made here, never by
 * sign-up and never by email (ADR-0035). The one-time password is shown
 * once and handed over in person. Needs a connection, and `staff.manage`.
 */
@Component({
  selector: 'ga-staff-screen',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './staff-screen.html',
  styleUrls: ['../inputs/inputs.scss', './staff-screen.scss'],
})
export class StaffScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly remote = inject(PARK_REMOTE);

  protected readonly staff = signal<readonly StaffMember[]>([]);
  protected readonly roles = signal<readonly Role[]>([]);
  protected readonly fullName = signal('');
  protected readonly signInName = signal('');
  protected readonly roleId = signal('operator');
  protected readonly handOver = signal<HandOver | null>(null);
  protected readonly problem = signal('');
  protected readonly busy = signal(false);

  constructor() {
    void this.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected roleName(id: string): string {
    return this.roles().find((r) => r.id === id)?.name[this.i18n.lang()] ?? id;
  }

  protected async create(event: Event): Promise<void> {
    event.preventDefault();
    const t = this.i18n.t().staffAdmin;
    this.problem.set('');
    this.handOver.set(null);
    const fullName = this.fullName().trim();
    const signInName = normalizeSignInName(this.signInName());
    if (!fullName) return this.problem.set(t.missingName);
    if (!isSignInName(signInName)) return this.problem.set(t.invalidName);
    await this.act(async () => {
      const made = await this.remote.createStaff({
        fullName,
        signInName,
        roleId: this.roleId(),
      });
      this.handOver.set({ ...made, fullName });
      this.fullName.set('');
      this.signInName.set('');
    });
  }

  protected async reset(member: StaffMember): Promise<void> {
    this.problem.set('');
    this.handOver.set(null);
    await this.act(async () => {
      const made = await this.remote.resetPassword(member.id);
      this.handOver.set({ ...made, fullName: member.fullName });
    });
  }

  protected async setActive(
    member: StaffMember,
    active: boolean,
  ): Promise<void> {
    this.problem.set('');
    this.handOver.set(null);
    await this.act(() => this.remote.setStaffActive(member.id, active));
  }

  /** Runs a change, then reloads the team; says what went wrong if it did. */
  private async act(change: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    const t = this.i18n.t().staffAdmin;
    this.busy.set(true);
    try {
      await change();
      await this.load();
    } catch (error) {
      const kind = remoteErrorKind(error);
      const reason = error instanceof Error ? error.message : '';
      this.problem.set(
        kind === 'offline'
          ? t.offline
          : reason === 'name-taken'
            ? t.taken
            : reason === 'not-allowed'
              ? t.notAllowed
              : /last active member|last-owner/i.test(reason)
                ? t.lastOwner
                : t.failed,
      );
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      const [staff, roles] = await Promise.all([
        this.remote.staffList(),
        this.remote.roles(),
      ]);
      this.staff.set(staff);
      this.roles.set(roles);
    } catch {
      this.problem.set(this.i18n.t().staffAdmin.offline);
    }
  }
}
