import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { type AhFixItem, FixLocator } from './fix-locator';

let nextFixListId = 0;

/**
 * What to fix, each line a way to it (ADR-0047): where it is, what to do,
 * and "Show me", which takes the person there (FixLocator). The first few
 * are listed; the rest open on demand, so a long list doesn't bury the page.
 */
@Component({
  selector: 'ah-fix-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fix-list.html',
  styleUrl: './fix-list.scss',
  host: { class: 'ah-fix-list' },
})
export class FixList {
  readonly heading = input.required<string>();
  readonly items = input.required<readonly AhFixItem[]>();
  /** A line under the heading: why these block, say. */
  readonly hint = input('');
  /** The button's words on each line. */
  readonly showLabel = input('Show me');
  /** "Show all 12". */
  readonly moreLabel = input<(n: string) => string>((n) => `Show all ${n}`);
  readonly lessLabel = input('Show fewer');
  /** Lines shown before "Show all". */
  readonly max = input(4);
  /** A line was shown: its item, and whether its field was found. */
  readonly shown = output<{ item: AhFixItem; found: boolean }>();

  protected readonly locator = inject(FixLocator, { optional: true });
  protected readonly headingId = `ah-fix-list-${++nextFixListId}`;
  protected readonly all = signal(false);
  protected readonly visible = computed(() =>
    this.all() ? this.items() : this.items().slice(0, this.max()),
  );
  protected readonly hidden = computed(
    () => this.items().length - this.visible().length,
  );

  /** Takes the person to the first thing to fix. */
  async showFirst(): Promise<boolean> {
    const first = this.items()[0];
    return first ? this.show(first) : false;
  }

  protected async show(item: AhFixItem): Promise<boolean> {
    const found = (await this.locator?.go(item.path, item.what)) ?? false;
    this.shown.emit({ item, found });
    return found;
  }
}
