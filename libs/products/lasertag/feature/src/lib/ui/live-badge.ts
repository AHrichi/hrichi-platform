import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { badgeCode, badgeStep, badgeToken } from '@ah/products/lasertag/domain';
import { QrCode } from './qr-code';

/**
 * A rotating badge for any player whose key this phone holds: a guardian
 * shows their child's badge at the counter from their own phone.
 */
@Component({
  selector: 'lt-live-badge',
  imports: [QrCode],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (token(); as text) {
      <lt-qr-code [text]="text" [label]="label()" />
      <p class="code" dir="ltr">{{ code() }}</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: var(--space-2);
    }

    lt-qr-code {
      inline-size: min(14rem, 100%);
    }

    .code {
      margin: 0;
      font-family: var(--font-family-mono);
      font-size: var(--font-size-500);
      font-weight: var(--font-weight-bold);
      letter-spacing: 0.1em;
    }
  `,
})
export class LiveBadge {
  readonly badgeKey = input.required<string>();
  readonly playerId = input.required<string>();
  readonly label = input.required<string>();

  private readonly now = signal(new Date());
  private readonly step = computed(() => badgeStep(this.now()));
  protected readonly token = signal<string | null>(null);
  protected readonly code = signal('');

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    effect(() => {
      this.step();
      const key = this.badgeKey();
      const id = this.playerId();
      const at = new Date();
      void Promise.all([badgeToken(key, id, at), badgeCode(key, id, at)]).then(
        ([token, code]) => {
          this.token.set(token);
          this.code.set(`${code.slice(0, 3)} ${code.slice(3)}`);
        },
      );
    });
  }
}
