import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  JOB_TEXT_MAX,
  type JobText,
  jobTextKey,
  plural,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';

/** A pause in the typing this long saves it. */
const SAVE_MS = 800;

/**
 * One text of an application, saved as it's typed: after a pause, on leaving
 * the field, and when the page goes away.
 */
@Component({
  selector: 'st-job-text',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="st-field">
      <span class="ah-visually-hidden">{{ label() }}</span>
      <textarea
        [class.short]="!words()"
        [placeholder]="hint()"
        [value]="words()"
        (input)="type($event)"
        (blur)="save()"
      ></textarea>
    </label>
    @if (words()) {
      <div class="foot">
        <span class="st-small st-muted">{{ state() }}</span>
        <div class="st-row">
          @if (kind() === 'letter') {
            <button
              ahButton="secondary"
              size="sm"
              type="button"
              (click)="view.emit()"
            >
              View<span class="ah-visually-hidden"> the letter</span>
            </button>
          }
          <button ahButton="secondary" size="sm" type="button" (click)="copy()">
            Copy<span class="ah-visually-hidden">: {{ label() }}</span>
          </button>
        </div>
      </div>
    }
  `,
  styles: `
    textarea {
      min-block-size: 14rem;
      line-height: var(--font-line-height-normal);
      resize: vertical;

      &.short {
        min-block-size: 5.5rem;
      }
    }

    .foot {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
      justify-content: space-between;
      margin-block-start: var(--space-2);
    }
  `,
})
export class JobTextField {
  private readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  private readonly document = inject(DOCUMENT);
  /** The application's id. */
  readonly id = input.required<string>();
  readonly kind = input.required<JobText>();
  readonly label = input.required<string>();
  readonly hint = input('');
  /** Asked to read the letter, saved first. */
  readonly view = output<void>();

  /** What was typed and isn't saved yet, with the text it belongs to. */
  private readonly draft = signal<{
    readonly id: string;
    readonly kind: JobText;
    readonly words: string;
  } | null>(null);
  private readonly mine = computed(() => {
    const draft = this.draft();
    return draft?.id === this.id() && draft.kind === this.kind() ? draft : null;
  });
  protected readonly words = computed(
    () =>
      this.mine()?.words ??
      this.store.state().jt[jobTextKey(this.id(), this.kind())] ??
      '',
  );
  protected readonly state = computed(() => {
    const count = this.words().trim().split(/\s+/).length;
    const saved = this.mine()
      ? 'saving…'
      : this.store.unsaved()
        ? 'not saved'
        : 'saved';
    return `${plural(count, 'word')}, ${saved}`;
  });
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const view = this.document.defaultView;
    const leave = () => this.save();
    // A phone may close a hidden page without another word.
    const hidden = () => {
      if (this.document.visibilityState === 'hidden') this.save();
    };
    view?.addEventListener('pagehide', leave);
    this.document.addEventListener('visibilitychange', hidden);
    inject(DestroyRef).onDestroy(() => {
      view?.removeEventListener('pagehide', leave);
      this.document.removeEventListener('visibilitychange', hidden);
      this.save();
    });
  }

  protected type(event: Event): void {
    this.draft.set({
      id: this.id(),
      kind: this.kind(),
      words: (event.target as HTMLTextAreaElement).value,
    });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), SAVE_MS);
  }

  protected save(): void {
    clearTimeout(this.timer);
    const draft = this.draft();
    if (!draft) return;
    this.draft.set(null);
    this.actions.setJobText(draft.id, draft.kind, draft.words);
    if (draft.words.length > JOB_TEXT_MAX) {
      this.store.say(
        `Too long: only the first ${JOB_TEXT_MAX.toLocaleString('en-GB')} characters are kept`,
      );
    }
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.words());
      this.store.say(`${this.label()}: copied`);
    } catch {
      this.store.say('Copy was blocked: select the text and copy it');
    }
  }
}
