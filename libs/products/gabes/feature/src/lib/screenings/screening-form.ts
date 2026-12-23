import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  type Screening,
  type ScreeningDraft,
  screeningDraftOf,
  screeningFromDraft,
  type ScreeningProblem,
  screeningProblems,
} from '@ah/products/gabes/domain';
import { AhButton, AhHint, AhSwitch } from '@ah/ui';
import { SITE_ADMIN } from '../build/website/site-admin.token';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_REMOTE } from '../park/park-remote.token';

const same = (a: ScreeningDraft, b: ScreeningDraft): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * A movie night's own facts: the film, when, how many may come in, and the
 * licence. A new one can go on the website in the same step.
 */
@Component({
  selector: 'ga-screening-form',
  imports: [AhButton, AhHint, AhSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './screening-form.html',
  styleUrls: [
    '../inputs/inputs.scss',
    '../register/register.scss',
    './screenings-screen.scss',
  ],
})
export class ScreeningForm {
  protected readonly i18n = inject(GabesI18n);
  private readonly remote = inject(PARK_REMOTE);
  private readonly site = inject(SITE_ADMIN);

  /** The night to change; null plans a new one. */
  readonly screening = input<Screening | null>(null);
  /** A new one's day, `YYYY-MM-DD`; it starts at 20:30 there. */
  readonly day = input('');
  readonly saved = output<Screening>();
  readonly closed = output<void>();

  /** What is saved, or a new one's empty form. The same facts read again
   * leave what is being typed alone. */
  private readonly kept = linkedSignal<ScreeningDraft>(
    () => screeningDraftOf(this.screening(), `${this.day()}T20:30`),
    { equal: same },
  );
  protected readonly draft = linkedSignal<ScreeningDraft>(() => this.kept());
  /** Something was typed and not saved. */
  readonly changed = computed(() => !same(this.draft(), this.kept()));
  /** A new night goes on the website unless unticked. */
  protected readonly draftOnSite = signal(true);
  protected readonly problems = signal<readonly ScreeningProblem[]>([]);
  protected readonly failure = signal('');
  protected readonly busy = signal(false);

  /** Back to what is saved, and closed. */
  protected giveUp(): void {
    this.draft.set(this.kept());
    this.problems.set([]);
    this.failure.set('');
    this.closed.emit();
  }

  protected patch(change: Partial<ScreeningDraft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected has(p: ScreeningProblem): boolean {
    return this.problems().includes(p);
  }

  protected problemText(p: ScreeningProblem): string {
    const t = this.i18n.t().screenings;
    switch (p) {
      case 'missing-title':
        return t.missingTitle;
      case 'bad-time':
        return t.badTime;
      case 'bad-capacity':
        return t.badCapacity;
      case 'too-long':
        return t.tooLong;
    }
  }

  protected save(event: Event): void {
    event.preventDefault();
    void this.store();
  }

  /** Saves it, and tells the page; false when it couldn't, said here. */
  async store(): Promise<boolean> {
    if (this.busy()) return false;
    const d = this.draft();
    this.problems.set(screeningProblems(d));
    if (this.problems().length > 0) return false;
    this.busy.set(true);
    this.failure.set('');
    try {
      const saved = await this.remote.saveScreening(screeningFromDraft(d));
      // One step for the team: planned here, and shown on the website.
      if (d.id === null && this.draftOnSite()) {
        // The night is planned either way: its page says what is left.
        await this.site
          .setScreeningPublic(saved.id, {
            published: true,
            posterUrl: null,
            synopsis: null,
            trailerYoutube: null,
            trailerVideoUrl: null,
            payWithinHours: null,
          })
          .catch(() => null);
      }
      this.kept.set(d);
      this.saved.emit(saved);
      return true;
    } catch (error) {
      const t = this.i18n.t().screenings;
      this.failure.set(
        remoteErrorKind(error) === 'offline'
          ? t.offline
          : /not-allowed|row-level/i.test(String(error))
            ? t.notAllowed
            : t.failed,
      );
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
