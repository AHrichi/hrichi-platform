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
import { TeamI18n } from '../team-i18n';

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
        <ul class="guides">
          @for (guide of group.guides; track guide.id) {
            <li>
              <a class="card" [routerLink]="['/staff/guides', guide.id]">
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
  `,
  styleUrls: ['../../screens/screen.scss', './pages.scss'],
  styles: `
    section {
      display: grid;
      gap: var(--space-3);
    }

    .guides {
      display: grid;
      gap: var(--space-3);
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .guides .card {
      align-content: start;
      gap: var(--space-2);
      box-sizing: border-box;
      block-size: 100%;
      color: inherit;
      text-decoration: none;
    }

    .guides .card:hover {
      border-color: var(--color-accent-default);
    }

    .guides .card:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
  `,
})
export class GuidesPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  private readonly memory = inject(GuideMemory);

  protected readonly groups = computed(() => {
    const words = this.team.guides();
    const at = this.memory.steps();
    return KINDS.map((kind) => ({
      kind,
      guides: GUIDES.filter((g) => g.kind === kind).map(({ id }) => ({
        id,
        title: words[id].title,
        use: words[id].use,
        count: words[id].steps.length,
        at: at[id],
      })),
    }));
  });
}
