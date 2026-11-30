import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AhButton } from '@ah/ui';
import { map } from 'rxjs';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';

/**
 * Clearing a failed check: someone allowed to (`checks.clear` in the
 * database) says what was done, and the activity reopens once that
 * clearance reaches the server. Until then the failure stands (fail-safe).
 */
@Component({
  selector: 'ga-clearance-screen',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clearance-screen.html',
  styleUrl: './inputs.scss',
})
export class ClearanceScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly board = inject(ParkBoard);
  private readonly router = inject(Router);
  private readonly activityId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('activityId') ?? '')),
    { requireSync: true },
  );

  protected readonly activity = computed(() =>
    this.board.activity(this.activityId()),
  );
  /** The failure that keeps it closed, if there is one. */
  protected readonly failure = computed(() => {
    const row = this.board
      .rows()
      .find((r) => r.activity.id === this.activityId());
    const reason = row?.status.reasons.find((r) => r.code === 'failed-check');
    return reason?.code === 'failed-check'
      ? this.board.check(reason.checkId)
      : null;
  });
  protected readonly notOk = computed(
    () => this.failure()?.answers?.filter((a) => !a.ok) ?? [],
  );
  protected readonly note = signal('');
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);

  constructor() {
    if (!this.board.loaded()) void this.board.load();
  }

  protected input(event: Event): void {
    this.note.set((event.target as HTMLTextAreaElement).value);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const activity = this.activity();
    const note = this.note().trim();
    if (!activity || !this.failure() || !note || this.saving()) return;
    this.saving.set(true);
    await this.board.record({
      id: crypto.randomUUID(),
      activityId: activity.id,
      kind: 'clearance',
      passed: true,
      at: new Date().toISOString(),
      by: this.board.currentStaffId(),
      note,
    });
    this.board.announcement.set(
      this.i18n.t().clear.saved(activity.name[this.i18n.lang()]),
    );
    await this.router.navigateByUrl('/');
  }
}
