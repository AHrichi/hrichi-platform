import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  type Drill,
  type DrillDraft,
  drillFromDraft,
  type DrillProblem,
  drillProblems,
  isoToParkTime,
  lastDrill,
  parkDay,
  telLink,
} from '@ah/products/gabes/domain';
import { AhButton, AhFoldSection } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';
import { EmergencyPlanStore } from './emergency-plan-store';

const blank = (today: string): DrillDraft => ({
  doneOn: today,
  activityId: null,
  scenario: '',
  participants: [],
  minutes: '',
  notes: '',
});

/**
 * Feature 14 (EN 15567-2 §11): the safety and emergency plan, numbers to
 * call first, readable with no signal; and the rescue drill log. The
 * owner writes the plan; `drills.record` logs drills.
 */
@Component({
  selector: 'ga-emergency-screen',
  imports: [AhFoldSection, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './emergency-screen.html',
  styleUrls: ['../inputs/inputs.scss', './emergency-screen.scss'],
})
export class EmergencyScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  protected readonly store = inject(EmergencyPlanStore);
  protected readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly tel = telLink;

  protected readonly drills = signal<readonly Drill[] | null>(null);
  protected readonly draft = signal<DrillDraft | null>(null);
  protected readonly problems = signal<readonly DrillProblem[]>([]);
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly busy = signal(false);

  protected readonly latest = computed(() => {
    const all = this.drills();
    return all ? lastDrill(all, null) : null;
  });

  constructor() {
    void this.store.load();
    void this.loadDrills();
    if (!this.board.loaded()) void this.board.load();
  }

  protected changedOn(iso: string): string {
    return this.i18n.day(isoToParkTime(iso).slice(0, 10));
  }

  protected where(activityId: string | null): string {
    if (activityId === null) return this.i18n.t().emergency.wholePark;
    return (
      this.board.activity(activityId)?.name[this.i18n.lang()] ??
      this.i18n.t().emergency.wholePark
    );
  }

  protected names(ids: readonly string[]): string {
    const staff = this.board.staff();
    return this.i18n.list(
      ids
        .map((id) => staff.find((s) => s.id === id)?.fullName)
        .filter((n): n is string => !!n),
    );
  }

  protected value(event: Event): string {
    return (
      event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    ).value;
  }

  protected open(): void {
    this.draft.set(blank(parkDay(new Date())));
    this.problems.set([]);
    this.message.set('');
    this.failure.set('');
  }

  protected patch(change: Partial<DrillDraft>): void {
    this.draft.update((d) => (d ? { ...d, ...change } : d));
  }

  protected toggle(staffId: string, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    const d = this.draft();
    if (!d) return;
    this.patch({
      participants: on
        ? [...d.participants, staffId]
        : d.participants.filter((p) => p !== staffId),
    });
  }

  protected has(p: DrillProblem): boolean {
    return this.problems().includes(p);
  }

  protected problemText(p: DrillProblem): string {
    const t = this.i18n.t().emergency;
    switch (p) {
      case 'bad-date':
        return t.badDate;
      case 'future-date':
        return t.futureDate;
      case 'missing-scenario':
        return t.missingScenario;
      case 'no-participants':
        return t.noParticipants;
      case 'bad-minutes':
        return t.badMinutes;
      case 'too-long':
        return t.tooLong;
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    if (!d || this.busy()) return;
    const problems = drillProblems(d, parkDay(new Date()));
    this.problems.set(problems);
    if (problems.length > 0) return;
    const t = this.i18n.t().emergency;
    this.busy.set(true);
    this.failure.set('');
    try {
      await this.remote.recordDrill(
        drillFromDraft(d, crypto.randomUUID(), this.board.currentStaffId()),
      );
      this.draft.set(null);
      this.message.set(t.drillSaved);
      await this.loadDrills();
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

  private async loadDrills(): Promise<void> {
    try {
      this.drills.set(await this.remote.drills());
    } catch {
      // With no signal the plan matters; the drill log can wait.
      this.drills.update((d) => d ?? []);
    }
  }
}
