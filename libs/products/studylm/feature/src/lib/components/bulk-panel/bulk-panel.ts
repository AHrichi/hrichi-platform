import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import {
  AhBadge,
  AhButton,
  AhProgressBar,
  FilterChips,
  type FilterChip,
} from '@ah/ui';
import { injectStudyFlowWords } from '../../i18n/study-flow-words';
import {
  BULK_KINDS,
  BulkGenerationService,
  type BulkJobState,
  type BulkKind,
  DEMO_BULK_LIMIT,
} from '../../services/bulk-generation.service';
import { StudyLmStore } from '../../store/studylm.store';

const TONES = { lesson: 'accent', cards: 'info', quiz: 'success' } as const;

/**
 * Writes the lessons, flashcards and quizzes a roadmap still lacks: pick the
 * kinds, start, and keep studying while it runs. On the roadmap and on the
 * lessons screen; both show the same run.
 */
@Component({
  selector: 'studylm-bulk-panel',
  imports: [AhBadge, AhButton, AhProgressBar, FilterChips],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bulk-panel.html',
  styleUrl: './bulk-panel.scss',
})
export class BulkPanel {
  protected readonly bulk = inject(BulkGenerationService);
  protected readonly store = inject(StudyLmStore);
  protected readonly words = injectStudyFlowWords();
  protected readonly copy = computed(() => this.words.flow().bulk);
  protected readonly demoLimit = DEMO_BULK_LIMIT;

  protected readonly chips = computed<readonly FilterChip<BulkKind>[]>(() => {
    const missing = this.bulk.missing();
    return BULK_KINDS.map((kind) => ({
      value: kind,
      tone: TONES[kind],
      label: this.words.fill(this.copy()[kind], { n: missing[kind].length }),
    }));
  });
  protected readonly chosen = computed(() => [...this.bulk.kinds()]);

  /** Nothing to write and nothing to report: the panel stays away. */
  protected readonly visible = computed(
    () =>
      this.bulk.jobs().length > 0 ||
      BULK_KINDS.some((kind) => this.bulk.missing()[kind].length > 0),
  );

  /** Why the button can't be pressed, in words; null when it can. */
  protected readonly blocked = computed(() => {
    if (this.bulk.kinds().size === 0) return this.copy().chooseOne;
    if (this.bulk.planned().length === 0) return this.copy().nothingLeft;
    return this.store.aiStatus();
  });

  protected readonly progress = computed(() => {
    const values = {
      done: this.bulk.done().length,
      total: this.bulk.jobs().length,
      failed: this.bulk.failed().length,
      subject: this.bulk.runSubject()?.title ?? '',
    };
    const elsewhere =
      this.bulk.runSubject()?.id !== this.store.activeSubject()?.id;
    const copy = this.copy();
    const outcome = this.bulk.outcome();
    const text = this.bulk.isGenerating()
      ? elsewhere
        ? copy.runningFor
        : copy.running
      : outcome === 'busy'
        ? this.bulk.pagesBusy()
          ? copy.pagesBusy
          : copy.stillBusy
        : outcome === 'cancelled'
          ? copy.stopped
          : values.failed > 0
            ? copy.someFailed
            : copy.done;
    return this.words.fill(text, values);
  });

  protected readonly pausedUntil = computed(() => {
    const at = this.bulk.resumesAt();
    return at === null
      ? null
      : this.words.fill(this.copy().busyUntil, { time: this.words.time(at) });
  });

  protected kindsOf({ job }: BulkJobState): string {
    return job.kinds
      .map((kind) => this.copy()[kind].replace(/\s*\(\{n\}\)/, ''))
      .join(' + ');
  }

  protected statusOf({ status }: BulkJobState): {
    label: string;
    variant: 'neutral' | 'info' | 'success' | 'danger';
  } {
    const copy = this.copy();
    return {
      waiting: { label: copy.waiting, variant: 'neutral' as const },
      writing: { label: copy.writing, variant: 'info' as const },
      done: { label: copy.ready, variant: 'success' as const },
      failed: { label: copy.failed, variant: 'danger' as const },
    }[status];
  }
}
