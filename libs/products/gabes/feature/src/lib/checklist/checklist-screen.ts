import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  checkFromChecklist,
  checklistFor,
  type ChecklistKind,
  checklistResult,
  type Draft,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { map } from 'rxjs';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';

const BLANK: Draft = { ok: null, note: '' };

/**
 * Feature 7: an opening or closing checklist, answered on the phone. It is
 * saved on the phone first, so it works with no signal; a line that isn't
 * OK needs a note and keeps the activity closed.
 */
@Component({
  selector: 'ga-checklist-screen',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './checklist-screen.html',
  styleUrl: './checklist-screen.scss',
})
export class ChecklistScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly board = inject(ParkBoard);
  private readonly router = inject(Router);
  private readonly params = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((p) => ({
        activityId: p.get('activityId') ?? '',
        kind: (p.get('kind') === 'closing'
          ? 'closing'
          : 'opening') as ChecklistKind,
      })),
    ),
    { requireSync: true },
  );

  protected readonly loaded = this.board.loaded;
  protected readonly kind = computed(() => this.params().kind);
  protected readonly activity = computed(() =>
    this.board.activity(this.params().activityId),
  );
  protected readonly items = computed(() =>
    checklistFor(
      this.board.checklists(),
      this.params().activityId,
      this.kind(),
    ),
  );

  private readonly drafts = signal<ReadonlyMap<string, Draft>>(new Map());
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly result = computed(() =>
    checklistResult(this.items(), this.drafts()),
  );

  constructor() {
    if (!this.board.loaded()) void this.board.load();
  }

  protected draft(itemId: string): Draft {
    return this.drafts().get(itemId) ?? BLANK;
  }

  protected setOk(itemId: string, ok: boolean): void {
    this.update(itemId, { ok });
  }

  protected setNote(itemId: string, event: Event): void {
    this.update(itemId, { note: (event.target as HTMLTextAreaElement).value });
  }

  protected missingNote(itemId: string): boolean {
    return this.submitted() && this.result().needsNote.includes(itemId);
  }

  protected unanswered(itemId: string): boolean {
    return this.submitted() && this.result().unanswered.includes(itemId);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const activity = this.activity();
    const result = this.result();
    if (!activity || !result.complete || this.saving()) return;

    this.saving.set(true);
    const check = checkFromChecklist({
      id: crypto.randomUUID(),
      activityId: activity.id,
      kind: this.kind(),
      items: this.items(),
      drafts: this.drafts(),
      at: new Date().toISOString(),
      by: this.board.currentStaffId(),
    });
    await this.board.record(check);
    const t = this.i18n.t().checklist;
    const name = activity.name[this.i18n.lang()];
    this.board.announcement.set(
      check.passed ? t.savedPassed(name) : t.savedFailed(name),
    );
    await this.router.navigateByUrl('/');
  }

  private update(itemId: string, change: Partial<Draft>): void {
    const next = new Map(this.drafts());
    next.set(itemId, { ...this.draft(itemId), ...change });
    this.drafts.set(next);
  }
}
