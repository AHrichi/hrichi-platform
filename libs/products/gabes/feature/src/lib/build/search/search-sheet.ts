import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  model,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AhModal } from '@ah/ui';
import { BuildIcon } from '../shared/build-icon';
import { More } from '../shared/in-parts';
import type { FoundGroup } from './i18n/search-copy.en';
import { QuickSearch } from './quick-search';

/** Of each kind, before "Show more". */
const FIRST = 4;

/**
 * The quick search (ADR-0052), from the top of every page or with Ctrl+K:
 * type a name, a booking's code, the end of a phone number or a page.
 * Enter opens the first answer; the arrows go through them.
 */
@Component({
  selector: 'ga-search',
  imports: [AhModal, BuildIcon, More, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-sheet.html',
  styleUrl: './search-sheet.scss',
})
export class SearchSheet {
  protected readonly search = inject(QuickSearch);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly open = model(false);

  /** The kinds shown whole; what is typed next folds them again. */
  private readonly whole = linkedSignal<string, ReadonlySet<FoundGroup>>({
    source: () => this.search.query(),
    computation: () => new Set(),
  });
  protected readonly parts = computed(() =>
    this.search.found().map((p) => {
      // One more is shown rather than folded behind a button.
      const all = this.whole().has(p.group) || p.list.length <= FIRST + 1;
      const list = all ? p.list : p.list.slice(0, FIRST);
      return { group: p.group, list, rest: p.list.length - list.length };
    }),
  );
  protected readonly typed = computed(() => this.search.query().trim());
  /** Said to a screen reader as the answers change. */
  protected readonly said = computed(() => {
    const t = this.search.t();
    if (!this.typed()) return '';
    const n = this.search.found().reduce((sum, p) => sum + p.list.length, 0);
    if (n) return t.found(this.search.i18n.n(n, 0));
    return this.search.reading()
      ? t.reading
      : `${t.none(this.typed())} ${t.noneHint}`;
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        this.search.query.set('');
        void this.search.load();
      });
    });
  }

  protected type(event: Event): void {
    this.search.query.set((event.target as HTMLInputElement).value);
  }

  protected showAll(group: FoundGroup): void {
    this.whole.update((all) => new Set([...all, group]));
  }

  /** Enter in the box: the first answer. */
  protected async first(event: Event): Promise<void> {
    event.preventDefault();
    const top = this.parts()[0]?.list[0];
    if (!top) return;
    this.open.set(false);
    await this.router.navigate([...top.link], { queryParams: top.params });
  }

  /** The arrows go from the box through the answers, and back. */
  protected move(event: Event, by: 1 | -1): void {
    const stops = [
      ...this.host.nativeElement.querySelectorAll<HTMLElement>(
        '#quick-search, a.hit',
      ),
    ];
    const at = stops.indexOf(event.target as HTMLElement);
    const next = at < 0 ? undefined : stops[at + by];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }
}
