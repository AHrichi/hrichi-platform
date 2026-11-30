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
  INSPECTION_KINDS,
  type InspectionKind,
  type InspectionPlan,
  type InspectionPlanDraft,
  type InspectionState,
  inspectionStatus,
  type InspectionStatus,
  isRecordDate,
  type Lang,
  parkDay,
  planDraftOf,
  planFromDraft,
  type PlanProblem,
  planProblems,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';

interface Row {
  readonly plan: InspectionPlan;
  readonly status: InspectionStatus;
}

const ORDER: Record<InspectionState, number> = {
  failed: 0,
  overdue: 1,
  'never-done': 2,
  'due-soon': 3,
  ok: 4,
};

const VARIANT: Record<InspectionState, BadgeVariant> = {
  failed: 'danger',
  overdue: 'danger',
  'never-done': 'danger',
  'due-soon': 'warning',
  ok: 'success',
};

/** An inspection being recorded. */
interface RecordDraft {
  readonly planId: string;
  readonly doneOn: string;
  readonly inspector: string;
  readonly passed: boolean | null;
  readonly note: string;
  readonly reportRef: string;
}

const TITLE_FIELDS: readonly {
  readonly lang: Lang;
  readonly dir: 'rtl' | 'ltr';
}[] = [
  { lang: 'ar', dir: 'rtl' },
  { lang: 'fr', dir: 'ltr' },
  { lang: 'en', dir: 'ltr' },
];

/**
 * Feature 11 (EN 15567-2 §10): what must be inspected, how often, and when
 * it was last done. Intervals come from the standard and the inspector; a
 * plan set to block opening closes its activity on the board unless it's
 * up to date. Needs `inspections.manage` to record or plan.
 */
@Component({
  selector: 'ga-inspections-screen',
  imports: [AhBadge, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inspections-screen.html',
  styleUrls: ['../inputs/inputs.scss', './register.scss'],
})
export class InspectionsScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  private readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly kinds = INSPECTION_KINDS;
  protected readonly titleFields = TITLE_FIELDS;

  private readonly register = signal<ParkRegister | null>(null);
  protected readonly recording = signal<RecordDraft | null>(null);
  protected readonly recordProblem = signal('');
  protected readonly draft = signal<InspectionPlanDraft | null>(null);
  protected readonly problems = signal<readonly PlanProblem[]>([]);
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly busy = signal(false);

  protected readonly loaded = computed(() => this.register() !== null);
  protected readonly activities = this.board.activities;

  protected readonly rows = computed<readonly Row[]>(() => {
    const reg = this.register();
    if (!reg) return [];
    const today = parkDay(new Date());
    return reg.plans
      .map((plan) => ({
        plan,
        status: inspectionStatus(plan, reg.inspections, today),
      }))
      .sort(
        (a, b) =>
          ORDER[a.status.state] - ORDER[b.status.state] ||
          (a.status.nextDueOn ?? '').localeCompare(b.status.nextDueOn ?? ''),
      );
  });

  constructor() {
    void this.load();
    if (!this.board.loaded()) void this.board.load();
  }

  protected variant(state: InspectionState): BadgeVariant {
    return VARIANT[state];
  }

  protected title(plan: InspectionPlan): string {
    return plan.title[this.i18n.lang()];
  }

  protected covers(id: string | null): string {
    const t = this.i18n.t().inspections;
    if (id === null) return t.wholePark;
    return this.board.activity(id)?.name[this.i18n.lang()] ?? t.wholePark;
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  // ---- recording ----

  protected startRecord(plan: InspectionPlan): void {
    this.recording.set({
      planId: plan.id,
      doneOn: parkDay(new Date()),
      inspector: '',
      passed: null,
      note: '',
      reportRef: '',
    });
    this.recordProblem.set('');
    this.message.set('');
  }

  protected setRecord(change: Partial<RecordDraft>): void {
    const r = this.recording();
    if (r) this.recording.set({ ...r, ...change });
  }

  protected async saveRecord(
    event: Event,
    plan: InspectionPlan,
  ): Promise<void> {
    event.preventDefault();
    const t = this.i18n.t().inspections;
    const r = this.recording();
    if (!r) return;
    if (!isRecordDate(r.doneOn, parkDay(new Date()))) {
      return this.recordProblem.set(t.badDate);
    }
    if (plan.external && !r.inspector.trim()) {
      return this.recordProblem.set(t.needsInspector);
    }
    if (r.passed === null) return this.recordProblem.set(t.needsResult);
    if (!r.passed && !r.note.trim()) return this.recordProblem.set(t.needsNote);
    const note = r.note.trim();
    const reportRef = r.reportRef.trim();
    await this.act(async () => {
      await this.remote.recordInspection({
        id: crypto.randomUUID(),
        planId: plan.id,
        doneOn: r.doneOn,
        by: this.board.currentStaffId(),
        inspector: r.inspector.trim() || null,
        passed: r.passed === true,
        ...(note ? { note } : {}),
        ...(reportRef ? { reportRef } : {}),
      });
      this.recording.set(null);
      this.message.set(t.recordSaved(this.title(plan)));
    });
  }

  // ---- plans ----

  protected open(plan: InspectionPlan | null): void {
    this.draft.set(planDraftOf(plan));
    this.problems.set([]);
    this.message.set('');
  }

  protected patch(change: Partial<InspectionPlanDraft>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...change });
  }

  protected setKind(kind: string): void {
    this.patch({ kind: kind as InspectionKind });
  }

  protected setTitle(lang: Lang, value: string): void {
    const d = this.draft();
    if (d) this.patch({ title: { ...d.title, [lang]: value } });
  }

  protected fieldLabel(lang: Lang): string {
    const t = this.i18n.t().inspections;
    return lang === 'ar' ? t.arabic : lang === 'fr' ? t.french : t.english;
  }

  protected problemText(p: PlanProblem): string {
    const t = this.i18n.t().inspections;
    return p === 'missing-title' ? t.missingTitle : t.badInterval;
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    if (!d) return;
    const problems = planProblems(d);
    this.problems.set(problems);
    if (problems.length > 0) return;
    await this.act(async () => {
      await this.remote.savePlan(planFromDraft(d));
      this.draft.set(null);
      this.message.set(this.i18n.t().inspections.saved);
    });
  }

  private async act(change: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    const t = this.i18n.t().inspections;
    this.busy.set(true);
    this.failure.set('');
    try {
      await change();
      await Promise.all([this.load(), this.board.load()]);
    } catch (error) {
      const kind = remoteErrorKind(error);
      this.failure.set(
        kind === 'offline'
          ? t.offline
          : /not-allowed|row-level/i.test(String(error))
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
      this.failure.set(this.i18n.t().inspections.offline);
    }
  }
}
