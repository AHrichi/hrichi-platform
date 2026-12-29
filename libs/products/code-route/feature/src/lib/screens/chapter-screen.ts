import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  afterNextRender,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CHAPTERS,
  crossingOrder,
  rulesOf,
  SCENARIOS,
  signsOf,
} from '@ah/products/code-route/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore } from '../state/progress-store';
import { CrossroadsPicture } from '../ui/crossroads-picture';
import { CrIcon } from '../ui/icon';
import { RuleCard } from '../ui/rule-card';
import { SignPicture } from '../ui/sign-picture';

/** One chapter: its rules, its crossroads or its signs. */
@Component({
  selector: 'cr-chapter-screen',
  imports: [
    AhAlert,
    AhButton,
    CrIcon,
    CrossroadsPicture,
    RouterLink,
    RuleCard,
    SignPicture,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chapter-screen.html',
  styleUrls: ['./screen.scss', './chapter-screen.scss'],
})
export class ChapterScreen {
  protected readonly i18n = inject(RouteI18n);
  protected readonly progress = inject(ProgressStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);

  /** From the address. */
  readonly id = input.required<string>();

  protected readonly chapter = computed(
    () => CHAPTERS.find((c) => c.id === this.id()) ?? CHAPTERS[0],
  );
  private readonly at = computed(() => CHAPTERS.indexOf(this.chapter()));
  protected readonly number = computed(() => this.at() + 1);
  protected readonly before = computed(() => CHAPTERS[this.at() - 1] ?? null);
  protected readonly after = computed(() => CHAPTERS[this.at() + 1] ?? null);
  protected readonly counts = computed(() => {
    const rules = rulesOf(this.chapter());
    const known = this.progress.known();
    return {
      all: rules.length,
      known: rules.filter((rule) => known.has(rule.id)).length,
    };
  });

  /** The crossroads whose order is shown. */
  protected readonly shown = signal<ReadonlySet<string>>(new Set());
  protected readonly scenarios = SCENARIOS.map((scenario) => ({
    ...scenario,
    places: Object.fromEntries(
      (crossingOrder(scenario.cars) ?? []).map((step, i) => [step.car, i + 1]),
    ),
  }));
  protected readonly signsOf = signsOf;
  protected readonly none = {};

  constructor() {
    // A search result opens the chapter at the rule it found.
    effect(() => {
      const anchor = this.fragment();
      this.chapter();
      if (!anchor) return;
      afterNextRender(
        () => {
          const found = this.host.querySelector<HTMLElement>(
            `[data-anchor="${CSS.escape(anchor)}"]`,
          );
          found?.scrollIntoView?.({ block: 'start' });
          found?.focus?.({ preventScroll: true });
        },
        { injector: this.injector },
      );
    });
  }

  protected toggle(id: string): void {
    this.shown.update((shown) => {
      const next = new Set(shown);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }
}
