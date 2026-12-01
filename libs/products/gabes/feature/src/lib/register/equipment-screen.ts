import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  type ParkRegister,
  remoteErrorKind,
} from '@ah/products/gabes/data-access';
import {
  type EquipmentDraft,
  equipmentDraftOf,
  equipmentFromDraft,
  type EquipmentItem,
  type EquipmentKind,
  type EquipmentProblem,
  equipmentProblems,
  type EquipmentState,
  equipmentStatus,
  type EquipmentStatus,
  EQUIPMENT_KINDS,
  parkDay,
} from '@ah/products/gabes/domain';
import {
  AhBadge,
  AhButton,
  AhSegmentedControl,
  type BadgeVariant,
} from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';

interface Row {
  readonly item: EquipmentItem;
  readonly status: EquipmentStatus;
}

/** Most urgent first; retired gear last. */
const ORDER: Record<EquipmentState, number> = {
  failed: 0,
  expired: 1,
  'check-due': 2,
  ok: 3,
  retired: 4,
};

const VARIANT: Record<EquipmentState, BadgeVariant> = {
  failed: 'danger',
  expired: 'danger',
  'check-due': 'warning',
  ok: 'success',
  retired: 'neutral',
};

type Filter = 'attention' | 'all';

/** A check in progress on one item. */
interface CheckDraft {
  readonly itemId: string;
  readonly ok: boolean | null;
  readonly note: string;
}

/**
 * Feature 10 (EN 15567-2 §4.2 c): every piece of gear with its checks. Only
 * OK gear may be handed out; anything else is out of use, in words and
 * colour. Checks need `checks.record`; the register, `equipment.manage`.
 */
@Component({
  selector: 'ga-equipment-screen',
  imports: [AhBadge, AhButton, AhSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './equipment-screen.html',
  styleUrls: ['../inputs/inputs.scss', './register.scss'],
})
export class EquipmentScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  private readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly kinds = EQUIPMENT_KINDS;

  private readonly register = signal<ParkRegister | null>(null);
  protected readonly filter = signal<Filter>('attention');
  protected readonly checking = signal<CheckDraft | null>(null);
  protected readonly checkProblem = signal('');
  protected readonly draft = signal<EquipmentDraft | null>(null);
  protected readonly problems = signal<readonly EquipmentProblem[]>([]);
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly busy = signal(false);

  protected readonly loaded = computed(() => this.register() !== null);
  protected readonly activities = this.board.activities;

  protected readonly rows = computed<readonly Row[]>(() => {
    const reg = this.register();
    if (!reg) return [];
    const today = parkDay(new Date());
    return reg.equipment
      .map((item) => ({
        item,
        status: equipmentStatus(
          item,
          reg.equipmentChecks,
          today,
          reg.wear.find((w) => w.equipmentId === item.id)?.ridesSinceCheck ??
            null,
        ),
      }))
      .filter(
        (r) =>
          this.filter() === 'all' ||
          (r.status.state !== 'ok' && r.status.state !== 'retired'),
      )
      .sort(
        (a, b) =>
          ORDER[a.status.state] - ORDER[b.status.state] ||
          a.item.label.localeCompare(b.item.label),
      );
  });

  constructor() {
    void this.load();
    if (!this.board.loaded()) void this.board.load();
  }

  protected filters() {
    const t = this.i18n.t().equipment;
    return [
      { value: 'attention' as const, label: t.needsAttention },
      { value: 'all' as const, label: t.all },
    ];
  }

  protected variant(state: EquipmentState): BadgeVariant {
    return VARIANT[state];
  }

  protected activityName(id: string | null): string {
    if (id === null) return this.i18n.t().equipment.several;
    return (
      this.board.activity(id)?.name[this.i18n.lang()] ??
      this.i18n.t().equipment.several
    );
  }

  protected setKind(kind: string): void {
    this.patch({ kind: kind as EquipmentKind });
  }

  /** The park's own date of a check's time. */
  protected checkDay(at: string): string {
    return parkDay(new Date(at));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  // ---- checks ----

  protected startCheck(item: EquipmentItem): void {
    this.checking.set({ itemId: item.id, ok: null, note: '' });
    this.checkProblem.set('');
    this.message.set('');
  }

  protected setCheck(change: Partial<CheckDraft>): void {
    const c = this.checking();
    if (c) this.checking.set({ ...c, ...change });
  }

  protected async saveCheck(event: Event, item: EquipmentItem): Promise<void> {
    event.preventDefault();
    const t = this.i18n.t().equipment;
    const c = this.checking();
    if (!c) return;
    if (c.ok === null) return this.checkProblem.set(t.needsAnswer);
    if (!c.ok && !c.note.trim()) return this.checkProblem.set(t.needsNote);
    const note = c.note.trim();
    await this.act(async () => {
      await this.remote.recordEquipmentCheck({
        id: crypto.randomUUID(),
        equipmentId: item.id,
        at: new Date().toISOString(),
        by: this.board.currentStaffId(),
        passed: c.ok === true,
        ...(note ? { note } : {}),
      });
      this.checking.set(null);
      this.message.set(t.checkSaved(item.label));
    });
  }

  // ---- the register ----

  protected open(item: EquipmentItem | null): void {
    this.draft.set(equipmentDraftOf(item));
    this.problems.set([]);
    this.message.set('');
  }

  protected patch(change: Partial<EquipmentDraft>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...change });
  }

  protected problemText(p: EquipmentProblem): string {
    const t = this.i18n.t().equipment;
    return p === 'missing-label'
      ? t.missingLabel
      : p === 'bad-interval'
        ? t.badInterval
        : p === 'bad-ride-interval'
          ? t.badRideInterval
          : t.badRetireDate;
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    if (!d) return;
    const problems = equipmentProblems(d);
    this.problems.set(problems);
    if (problems.length > 0) return;
    await this.act(async () => {
      await this.remote.saveEquipment(equipmentFromDraft(d));
      this.draft.set(null);
      this.message.set(this.i18n.t().equipment.saved);
    });
  }

  protected setRetired(item: EquipmentItem, retired: boolean): Promise<void> {
    return this.act(() => this.remote.setEquipmentRetired(item.id, retired));
  }

  private async act(change: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    const t = this.i18n.t().equipment;
    this.busy.set(true);
    this.failure.set('');
    try {
      await change();
      await this.load();
    } catch (error) {
      const kind = remoteErrorKind(error);
      const text = String(error);
      this.failure.set(
        kind === 'offline'
          ? t.offline
          : /duplicate key|23505/.test(text)
            ? t.taken
            : /not-allowed|row-level/i.test(text)
              ? t.notAllowed
              : t.failed,
      );
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      this.register.set(await this.remote.register());
    } catch {
      this.failure.set(this.i18n.t().equipment.offline);
    }
  }
}
