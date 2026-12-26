import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { NudgeWords } from '@ah/products/gabes/domain';
import { AhBadge, AhButton } from '@ah/ui';
import { isolate } from '../../i18n/isolate';
import { NudgeWordsForm } from './nudge-words-form';
import { TeammatesI18n } from './teammates-i18n';
import { TeammatesStore } from './teammates-store';

/**
 * The nudges this person can send beyond the five (ADR-0067): theirs and
 * the team's, to add to and take from.
 */
@Component({
  selector: 'ga-nudge-words-list',
  imports: [AhBadge, AhButton, NudgeWordsForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().words;
    <p class="lead">{{ t.lead }}</p>
    <p
      #said
      role="status"
      tabindex="-1"
      [class.ah-visually-hidden]="!message()"
    >
      {{ message() }}
    </p>
    @if (store.words().length > 0) {
      <ul>
        @for (w of store.words(); track w.id) {
          @let own = i18n.own(w.words);
          <li>
            <span class="words">
              <span aria-hidden="true">{{ own.picture }}</span
              >&ngsp;
              <bdi>{{ own.text }}</bdi>
            </span>
            @if (w.everyone) {
              <ah-badge size="sm">{{ t.team }}</ah-badge>
            }
            @if (w.removable) {
              <button
                ahButton="ghost"
                size="sm"
                type="button"
                [disabled]="store.busy()"
                [attr.aria-label]="t.removeNamed(isolate(own.text))"
                (click)="remove(w)"
              >
                {{ t.remove }}
              </button>
            }
          </li>
        }
      </ul>
    }
    <ga-nudge-words-form prefix="nudge-list" (added)="message.set(t.added)" />
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
    }

    p,
    ul {
      margin: 0;
      padding: 0;
    }

    ul {
      list-style: none;
    }

    .lead {
      color: var(--color-text-muted);
    }

    li {
      display: flex;
      gap: var(--space-2);
      align-items: center;
      min-block-size: 3rem;
      border-block-end: 1px solid var(--color-border-default);
    }

    .words {
      display: flex;
      flex: 1;
      gap: var(--space-2);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class NudgeWordsList {
  protected readonly i18n = inject(TeammatesI18n);
  protected readonly store = inject(TeammatesStore);
  protected readonly isolate = isolate;
  protected readonly message = signal('');
  private readonly said = viewChild.required<ElementRef<HTMLElement>>('said');

  protected async remove(words: NudgeWords): Promise<void> {
    const t = this.i18n.t().words;
    const gone = await this.store.removeWords(words.id);
    this.message.set(gone ? t.removed : t.problems.failed);
    // Its button went with it: the reader goes on from what is said.
    this.said().nativeElement.focus();
  }
}
