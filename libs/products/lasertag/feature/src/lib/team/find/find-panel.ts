import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { GUIDES } from '@ah/products/lasertag/domain/gear';
import { BarqI18n } from '../../i18n/barq-i18n';
import { FIND } from '../i18n/find.en';
import { WORDS } from '../i18n/words.en';
import { TeamI18n } from '../team-i18n';
import { AREAS, pageOf, TEAM_PAGES } from '../team-map';
import { Finder } from './finder';
import { type Findable, search } from './search';

/**
 * Every page of the team's app in one list, and a box to search them, the
 * guides and the words (ADR-0074). Nobody has to know where a thing lives.
 */
@Component({
  selector: 'lt-find-panel',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './find-panel.html',
  styleUrls: ['../../screens/screen.scss', './find-panel.scss'],
})
export class FindPanel {
  private readonly i18n = inject(BarqI18n);
  private readonly team = inject(TeamI18n);
  private readonly finder = inject(Finder);
  private readonly router = inject(Router);
  private readonly box =
    viewChild.required<ElementRef<HTMLInputElement>>('box');

  protected readonly words = this.team.pick(FIND);
  private readonly glossary = this.team.pick(WORDS);
  /** The meanings may still be in English beside translated pages. */
  protected readonly voice = this.team.voice(WORDS);
  protected readonly typed = signal('');

  private readonly pages = computed<readonly Findable[]>(() =>
    TEAM_PAGES.map((page) => {
      const { title, line, steps } = this.team.t().pages[page.key];
      return {
        id: page.key,
        kind: 'page',
        title,
        line,
        path: page.path,
        also: `${this.words().also[page.key]} ${steps.join(' ')}`,
      };
    }),
  );
  private readonly guides = computed<readonly Findable[]>(() =>
    GUIDES.map(({ id }) => {
      const { title, use } = this.team.guides()[id];
      return {
        id: `guide-${id}`,
        kind: 'guide',
        title,
        line: use,
        path: `/guides/${id}`,
        also: 'how to guide',
      };
    }),
  );
  private readonly meanings = computed<readonly Findable[]>(() =>
    this.glossary().flatMap((group) =>
      group.words.map((w) => ({
        id: `word-${w.id}`,
        kind: 'word' as const,
        title: w.word,
        line: w.means,
        path: pageOf('words').path,
        fragment: w.id,
        also: 'meaning',
      })),
    ),
  );

  /** Before anything is typed: the whole app, area by area. */
  protected readonly areas = computed(() => {
    const pages = this.pages();
    return AREAS.map(({ area }) => ({
      key: area,
      name: this.team.t().areas[area],
      pages: TEAM_PAGES.flatMap((page, i) =>
        page.area === area ? [pages[i]] : [],
      ),
    }));
  });
  protected readonly results = computed(() =>
    search(
      [...this.pages(), ...this.guides(), ...this.meanings()],
      this.typed(),
    ),
  );
  protected readonly said = computed(() => {
    const n = this.results().length;
    return n
      ? this.words().found(this.i18n.num(n))
      : this.words().none(this.typed().trim());
  });

  constructor() {
    // It arrives after the dialog has opened, so it takes the focus itself.
    // On a phone that would hide the list behind the keyboard.
    afterNextRender(() => {
      if (globalThis.matchMedia?.('(pointer: fine)').matches) {
        this.box().nativeElement.focus();
      }
    });
  }

  protected kindOf(thing: Findable): string | null {
    if (thing.kind === 'guide') return this.words().guide;
    return thing.kind === 'word' ? this.words().word : null;
  }

  protected close(): void {
    this.finder.open.set(false);
  }

  /** Enter opens the best answer. */
  protected first(event: Event): void {
    event.preventDefault();
    const best = this.results()[0];
    if (!best) return;
    this.close();
    void this.router.navigate([best.path], { fragment: best.fragment });
  }
}
