import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NUDGE_WORDS_MAX, tidyWords } from '@ah/products/gabes/domain';
import { AhButton, AhSwitch } from '@ah/ui';
import { TeammatesI18n } from './teammates-i18n';
import { TeammatesStore, type WordsProblem } from './teammates-store';

/**
 * One more thing to say (ADR-0067): words for one's own list or, for who
 * manages the staff, for the whole team's.
 */
@Component({
  selector: 'ga-nudge-words-form',
  imports: [AhButton, AhSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().words;
    <form (submit)="save($event)" novalidate>
      <div class="field">
        <label [for]="prefix() + '-words'">{{ t.label }}</label>
        <input
          #box
          type="text"
          dir="auto"
          autocomplete="off"
          enterkeyhint="done"
          [id]="prefix() + '-words'"
          [attr.maxlength]="max"
          [attr.aria-invalid]="problem() === 'empty' ? 'true' : null"
          [attr.aria-describedby]="prefix() + '-hint'"
          [value]="typed()"
          (input)="type($event)"
        />
        <p class="hint" [id]="prefix() + '-hint'">{{ t.hint }}</p>
      </div>
      @if (ideas().length > 0) {
        <div class="ideas" role="group" [attr.aria-label]="t.ideasLabel">
          @for (idea of ideas(); track idea) {
            <button
              ahButton="ghost"
              size="sm"
              type="button"
              (click)="take(idea)"
            >
              {{ idea }}
            </button>
          }
        </div>
      }
      @if (store.canShareWords()) {
        <ah-switch
          [label]="t.everyone"
          [hint]="t.everyoneHint"
          [checked]="everyone()"
          (changed)="everyone.set($event)"
        />
      }
      @if (problem(); as p) {
        <p class="refused" role="alert">{{ t.problems[p] }}</p>
      }
      <button ahButton="secondary" type="submit" [disabled]="store.busy()">
        {{ t.save }}
      </button>
    </form>
  `,
  styleUrls: ['../build.scss'],
  styles: `
    form {
      display: grid;
      gap: var(--space-3);
    }

    p {
      margin: 0;
    }

    .hint {
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }

    .ideas {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .refused {
      color: var(--color-danger-default);
    }

    form > button {
      justify-self: start;
    }
  `,
})
export class NudgeWordsForm {
  protected readonly i18n = inject(TeammatesI18n);
  protected readonly store = inject(TeammatesStore);
  private readonly injector = inject(Injector);
  private readonly box =
    viewChild.required<ElementRef<HTMLInputElement>>('box');
  /** Tells this form's fields from another's on the same page. */
  readonly prefix = input.required<string>();
  /** The cursor starts in the box: someone just asked to write. */
  readonly focused = input(false);
  /** The id of what was added. */
  readonly added = output<string>();

  protected readonly max = NUDGE_WORDS_MAX;
  protected readonly typed = signal('');
  protected readonly everyone = signal(false);
  protected readonly problem = signal<WordsProblem | null>(null);
  /** A first word is the hardest: some to start from, until there is one. */
  protected readonly ideas = computed(() =>
    this.store.words().length || this.typed() ? [] : this.i18n.t().words.ideas,
  );

  constructor() {
    afterNextRender(() => {
      if (this.focused()) this.box().nativeElement.focus();
    });
  }

  protected type(event: Event): void {
    this.typed.set((event.target as HTMLInputElement).value);
    this.problem.set(null);
  }

  protected take(idea: string): void {
    this.typed.set(idea);
    this.problem.set(null);
    // The ideas are gone with the first word: the box has it now.
    afterNextRender(() => this.box().nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const words = tidyWords(this.typed());
    if (!words) {
      this.problem.set('empty');
      this.box().nativeElement.focus();
      return;
    }
    const done = await this.store.addWords(words, this.everyone());
    if ('problem' in done) {
      this.problem.set(done.problem);
      return;
    }
    this.problem.set(null);
    this.typed.set('');
    this.everyone.set(false);
    this.added.emit(done.id);
  }
}
