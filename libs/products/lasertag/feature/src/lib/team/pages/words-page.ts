import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WORDS } from '../i18n/words.en';
import { TeamI18n } from '../team-i18n';
import { pageOf } from '../team-map';

/** Every special word of the app, in plain language, with where to see it. */
@Component({
  selector: 'lt-words-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (group of groups(); track group.title; let i = $index) {
      <section
        class="card"
        [attr.aria-labelledby]="'words-' + i"
        [attr.data-tour]="i === 0 ? 'words-first' : null"
      >
        <h2 [id]="'words-' + i">{{ group.title }}</h2>
        <dl>
          @for (entry of group.words; track entry.id) {
            <div
              [class.asked]="asked() === entry.id"
              [attr.data-word]="entry.id"
            >
              <dt>{{ entry.word }}</dt>
              <dd>
                {{ entry.means }}
                @if (entry.see; as see) {
                  <a [routerLink]="see.path">{{ see.title }}</a>
                }
              </dd>
            </div>
          }
        </dl>
      </section>
    }
  `,
  styleUrls: ['../../screens/screen.scss', './pages.scss'],
  styles: `
    dl {
      display: grid;
      gap: var(--space-1);
      margin: 0;
    }

    dl div {
      display: grid;
      grid-template-columns: minmax(0, 11rem) minmax(0, 1fr);
      gap: var(--space-1) var(--space-4);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      scroll-margin-block: var(--space-9);
    }

    .asked {
      background: var(--color-accent-subtle);
    }

    dt {
      font-weight: var(--font-weight-semibold);
    }

    dd {
      margin: 0;
    }

    dd a {
      color: var(--color-accent-default);
      font-weight: var(--font-weight-medium);
    }

    @media (width < 40rem) {
      dl div {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  // English inside a page in another language, until someone translates it.
  host: { '[attr.lang]': 'voice.lang()', '[attr.dir]': 'voice.dir()' },
})
export class WordsPage {
  private readonly team = inject(TeamI18n);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  private readonly words = this.team.pick(WORDS);
  protected readonly voice = this.team.voice(WORDS);

  /** The word a link asked for. */
  protected readonly asked = toSignal(inject(ActivatedRoute).fragment);
  protected readonly groups = computed(() =>
    this.words().map((group) => ({
      title: group.title,
      words: group.words.map((entry) => ({
        ...entry,
        see: entry.page && {
          path: pageOf(entry.page).path,
          title: this.team.t().pages[entry.page].title,
        },
      })),
    })),
  );

  constructor() {
    effect((onCleanup) => {
      const id = this.asked();
      if (!id) return;
      // After the router has put the page at its top.
      const timer = setTimeout(() =>
        [...this.host.querySelectorAll<HTMLElement>('[data-word]')]
          .find((row) => row.dataset['word'] === id)
          ?.scrollIntoView?.({ block: 'center' }),
      );
      onCleanup(() => clearTimeout(timer));
    });
  }
}
