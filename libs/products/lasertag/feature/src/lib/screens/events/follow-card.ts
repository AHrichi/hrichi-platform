import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { EVENING_EN } from '../../i18n/evening-words';
import { BarqSession } from '../../state/barq-session';
import { Evenings } from '../../state/evenings';
import { PhoneAsk } from './phone-ask';

/**
 * Hearing about the next evenings: asked for, never assumed, and stopped
 * with one press. Children don't get news; a parent can (ADR-0070).
 */
@Component({
  selector: 'lt-follow-card',
  imports: [AhAlert, AhButton, PhoneAsk, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @if (evenings.view(); as view) {
      <section class="card" aria-labelledby="follow-title" lang="en" dir="ltr">
        <h2 id="follow-title">{{ words.title }}</h2>
        @if (!view.mine) {
          <p>{{ words.visitor }}</p>
          <div class="actions">
            <a
              ahButton="secondary"
              routerLink="/join"
              [queryParams]="{ next: here }"
              [attr.lang]="i18n.lang()"
              [attr.dir]="i18n.isRtl() ? 'rtl' : 'ltr'"
              >{{ t.welcome.create }}</a
            >
          </div>
        } @else if (minor()) {
          <p>{{ words.minor }}</p>
        } @else if (view.mine.following) {
          <p class="status" role="status">{{ words.following }}</p>
          @if (view.pushKey; as key) {
            <lt-phone-ask [pushKey]="key" />
          }
          <div class="actions">
            <button
              ahButton="ghost"
              size="sm"
              type="button"
              [disabled]="evenings.busy()"
              (click)="follow(false)"
            >
              {{ words.off }}
            </button>
          </div>
        } @else {
          <p>{{ words.text }}</p>
          <div class="actions">
            <button
              ahButton="secondary"
              type="button"
              [disabled]="evenings.busy()"
              (click)="follow(true)"
            >
              {{ words.on }}
            </button>
          </div>
        }
        @if (failed() && evenings.problem(); as problem) {
          <ah-alert
            variant="danger"
            [attr.lang]="i18n.lang()"
            [attr.dir]="i18n.isRtl() ? 'rtl' : 'ltr'"
            >{{ i18n.problem(problem) }}</ah-alert
          >
        }
      </section>
    }
  `,
  styleUrl: '../screen.scss',
  styles: `
    p {
      margin: 0;
    }
  `,
})
export class FollowCard {
  protected readonly i18n = inject(BarqI18n);
  protected readonly evenings = inject(Evenings);
  private readonly session = inject(BarqSession);
  protected readonly words = EVENING_EN.follow;
  /** The page to come back to with a badge. */
  protected readonly here = inject(Router).url.split(/[?#]/)[0];
  protected readonly minor = computed(
    () => this.session.player()?.minor ?? false,
  );
  /** The page shows its own problems; this card only the ones it caused. */
  protected readonly failed = signal(false);

  protected async follow(on: boolean): Promise<void> {
    this.failed.set(false);
    this.failed.set(!(await this.evenings.follow(on)));
  }
}
