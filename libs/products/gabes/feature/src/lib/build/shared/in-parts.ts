import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  type Signal,
} from '@angular/core';
import { AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';

/** A list that starts short: its first `step` items, then more on demand. */
export interface Parts<T> {
  readonly items: Signal<readonly T[]>;
  /** How many are not shown yet. */
  readonly rest: Signal<number>;
  more(): void;
}

/** The filters give another list: it starts short again. */
export function inParts<T>(list: Signal<readonly T[]>, step: number): Parts<T> {
  const limit = linkedSignal<readonly T[], number>({
    source: list,
    computation: () => step,
  });
  return {
    items: computed(() => list().slice(0, limit())),
    rest: computed(() => Math.max(0, list().length - limit())),
    more: () => limit.update((n) => n + step * 2),
  };
}

/** "Show 24 more", under a list in parts; nothing once all are there. */
@Component({
  selector: 'ga-more',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rest() > 0) {
      <button ahButton="secondary" type="button" (click)="more.emit()">
        {{ i18n.t().common.showMore(i18n.n(rest(), 0)) }}
      </button>
    }
  `,
  styles: `
    :host {
      display: block;
      margin-block: var(--space-4);
    }
  `,
})
export class More {
  protected readonly i18n = inject(BuildI18n);
  readonly rest = input.required<number>();
  readonly more = output<void>();
}
