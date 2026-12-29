import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type GuideKind, GUIDES } from '@ah/products/lasertag/domain/gear';
import { BarqI18n } from '../../i18n/barq-i18n';
import { GuideMemory } from '../guide-memory';
import { GuideBook } from '../guide-words';
import { TeamI18n } from '../team-i18n';
import { pageOf } from '../team-map';

const KINDS: readonly GuideKind[] = ['run', 'arena', 'build', 'care'];

/** Every guide, by what someone came to do. */
@Component({
  selector: 'lt-guides-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = team.t().guides;
    <p class="hint">{{ t.draft }}</p>
    @for (group of groups(); track group.kind) {
      <section
        [attr.aria-labelledby]="'kind-' + group.kind"
        [attr.data-tour]="group.kind === 'run' ? 'guides-list' : null"
      >
        <h2 [id]="'kind-' + group.kind">{{ t.kinds[group.kind] }}</h2>
        <ul class="cards guides">
          @for (guide of group.guides; track guide.id) {
            <li>
              <a class="card door" [routerLink]="['/guides', guide.id]">
                <strong>{{ guide.title }}</strong>
                <span>{{ guide.use }}</span>
                <span class="hint">{{
                  guide.at === undefined
                    ? t.steps(i18n.num(guide.count))
                    : t.resume(i18n.num(guide.at + 1))
                }}</span>
              </a>
            </li>
          }
        </ul>
      </section>
    }
    <ul class="links">
      <li>
        <a [routerLink]="words.path">{{ team.t().pages.words.title }}</a>
        <span class="hint">{{ team.t().pages.words.line }}</span>
      </li>
    </ul>
  `,
  styleUrls: ['../../screens/screen.scss', './pages.scss'],
  styles: `
    section {
      display: grid;
      gap: var(--space-3);
    }

    /* Two guides in a group are as wide as three in the next. */
    .guides {
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
    }
  `,
})
export class GuidesPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  private readonly book = inject(GuideBook);
  private readonly memory = inject(GuideMemory);
  protected readonly words = pageOf('words');

  protected readonly groups = computed(() => {
    const names = this.team.guides();
    const words = this.book.guides();
    const at = this.memory.steps();
    return KINDS.map((kind) => ({
      kind,
      guides: GUIDES.filter((g) => g.kind === kind).map(({ id }) => ({
        id,
        title: names[id].title,
        use: names[id].use,
        count: words[id].steps.length,
        at: at[id],
      })),
    }));
  });
}
