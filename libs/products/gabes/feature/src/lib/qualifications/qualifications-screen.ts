import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  parkDay,
  type Qualification,
  type QualificationDraft,
  qualificationFromDraft,
  type QualificationKind,
  type QualificationProblem,
  qualificationProblems,
  QUALIFICATION_KINDS,
  qualificationState,
  type QualificationState,
  type Staff,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';

interface Held {
  readonly q: Qualification;
  readonly state: QualificationState;
}

interface Person {
  readonly staff: Staff;
  readonly held: readonly Held[];
}

/** What needs doing first, then what's fine, then the history. */
const ORDER: Record<QualificationState, number> = {
  expired: 0,
  expiring: 1,
  'not-yet': 2,
  valid: 3,
  withdrawn: 4,
};

const VARIANT: Record<QualificationState, BadgeVariant> = {
  expired: 'danger',
  expiring: 'warning',
  'not-yet': 'info',
  valid: 'success',
  withdrawn: 'neutral',
};

const blankDraft = (today: string): QualificationDraft => ({
  staffId: '',
  kind: 'first-aid',
  issuedOn: today,
  validUntil: '',
  issuer: '',
  reference: '',
});

/**
 * Feature 3 (EN 15567-2 §4.3): who holds which certificate, and until
 * when. Everyone on the team can read it; only the owner records or
 * withdraws one (`qualifications.manage`). The rota and the board use the
 * same records.
 */
@Component({
  selector: 'ga-qualifications-screen',
  imports: [AhBadge, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './qualifications-screen.html',
  styleUrls: [
    '../inputs/inputs.scss',
    '../register/register.scss',
    './qualifications-screen.scss',
  ],
})
export class QualificationsScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  protected readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly kinds = QUALIFICATION_KINDS;

  protected readonly draft = signal<QualificationDraft | null>(null);
  protected readonly problems = signal<readonly QualificationProblem[]>([]);
  /** The certificate asking "withdraw for good?". */
  protected readonly confirming = signal<string | null>(null);
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly busy = signal(false);

  private readonly today = signal(parkDay(new Date()));

  protected readonly people = computed<readonly Person[]>(() => {
    const today = this.today();
    const all = this.board.qualifications();
    return [...this.board.staff()]
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
      .map((staff) => ({
        staff,
        held: all
          .filter((q) => q.staffId === staff.id)
          .map((q) => ({ q, state: qualificationState(q, today) }))
          .sort(
            (a, b) =>
              ORDER[a.state] - ORDER[b.state] ||
              a.q.kind.localeCompare(b.q.kind),
          ),
      }));
  });

  /** Lapsed or lapsing certificates someone still holds no other of. */
  protected readonly attention = computed(() => {
    let count = 0;
    for (const person of this.people()) {
      for (const h of person.held) {
        if (h.state !== 'expired' && h.state !== 'expiring') continue;
        const renewed = person.held.some(
          (o) =>
            o.q.kind === h.q.kind &&
            o.q.id !== h.q.id &&
            (o.state === 'valid' || o.state === 'not-yet'),
        );
        if (!renewed) count += 1;
      }
    }
    return count;
  });

  constructor() {
    if (!this.board.loaded()) void this.board.load();
  }

  protected variant(state: QualificationState): BadgeVariant {
    return VARIANT[state];
  }

  protected kindName(kind: QualificationKind): string {
    return this.i18n.t().qualifications.kinds[kind];
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected open(staffId = ''): void {
    this.draft.set({ ...blankDraft(this.today()), staffId });
    this.problems.set([]);
    this.message.set('');
    this.failure.set('');
  }

  protected patch(change: Partial<QualificationDraft>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...change });
  }

  protected has(p: QualificationProblem): boolean {
    return this.problems().includes(p);
  }

  protected problemText(p: QualificationProblem): string {
    const t = this.i18n.t().qualifications;
    switch (p) {
      case 'missing-person':
        return t.missingPerson;
      case 'bad-issued':
        return t.badIssued;
      case 'future-issued':
        return t.futureIssued;
      case 'bad-until':
        return t.badUntil;
      case 'until-before-issued':
        return t.untilBeforeIssued;
      case 'too-long':
        return t.tooLong;
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    if (!d) return;
    this.today.set(parkDay(new Date()));
    const problems = qualificationProblems(d, this.today());
    this.problems.set(problems);
    if (problems.length > 0) return;
    const name =
      this.board.staff().find((s) => s.id === d.staffId)?.fullName ?? '';
    await this.act(async () => {
      await this.remote.recordQualification(
        qualificationFromDraft(d, crypto.randomUUID()),
      );
      this.draft.set(null);
      this.message.set(this.i18n.t().qualifications.saved(name));
    });
  }

  protected async withdraw(q: Qualification): Promise<void> {
    await this.act(async () => {
      await this.remote.withdrawQualification(q.id);
      this.confirming.set(null);
      this.message.set(this.i18n.t().qualifications.withdrawnDone);
    });
  }

  private async act(change: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    const t = this.i18n.t().qualifications;
    this.busy.set(true);
    this.failure.set('');
    this.message.set('');
    try {
      await change();
      await this.board.load();
    } catch (error) {
      this.failure.set(
        remoteErrorKind(error) === 'offline'
          ? t.offline
          : /not-allowed|row-level/i.test(String(error))
            ? t.notAllowed
            : t.failed,
      );
    } finally {
      this.busy.set(false);
    }
  }
}
