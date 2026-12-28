import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { AhAlert, AhButton } from '@ah/ui';
import { EVENING_EN } from '../../i18n/evening-words';
import { PhoneNews } from '../../state/phone-news';

/**
 * Whether this phone rings for the news too (ADR-0070). Its own step, after
 * someone chose to follow: a browser that is refused once never asks again.
 */
@Component({
  selector: 'lt-phone-ask',
  imports: [AhAlert, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let state = phone.state();
    @switch (state) {
      @case ('checking') {}
      @case ('on') {
        <p class="status">{{ words.on }}</p>
        <button
          ahButton="ghost"
          size="sm"
          type="button"
          [disabled]="phone.busy()"
          (click)="phone.turnOff()"
        >
          {{ words.turnOff }}
        </button>
      }
      @case ('off') {
        <p>{{ words.ask }}</p>
        <button
          ahButton
          type="button"
          [disabled]="phone.busy()"
          (click)="phone.turnOn(pushKey())"
        >
          {{ phone.busy() ? words.asking : words.turnOn }}
        </button>
      }
      @default {
        <p class="hint">{{ words[state] }}</p>
      }
    }
    @if (phone.failed()) {
      <ah-alert variant="danger">{{ words.failed }}</ah-alert>
    }
  `,
  styleUrl: '../screen.scss',
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      justify-items: start;
    }

    p {
      margin: 0;
    }
  `,
})
export class PhoneAsk {
  protected readonly phone = inject(PhoneNews);
  protected readonly words = EVENING_EN.phone;
  readonly pushKey = input.required<string>();

  constructor() {
    void this.phone.check();
  }
}
