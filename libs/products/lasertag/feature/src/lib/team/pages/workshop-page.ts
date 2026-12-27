import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { GUIDES } from '@ah/products/lasertag/domain/gear';
import { AhAlert } from '@ah/ui';
import { TeamI18n } from '../team-i18n';
import { pageOf } from '../team-map';

const CARDS = ['shot', 'parts', 'wiring', 'shell', 'test'] as const;

/** The Workshop's door: the way of a shot, then a card for each page. */
@Component({
  selector: 'lt-workshop-page',
  imports: [AhAlert, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = team.t();
    <section class="card" aria-labelledby="path-title">
      <h2 id="path-title">{{ t.workshop.path }}</h2>
      <ol class="path">
        @for (step of t.workshop.pathSteps; track $index) {
          <li>
            <span class="stop">{{ step }}</span>
            @if (t.workshop.pathLinks[$index]; as link) {
              <span class="link">{{ link }}</span>
            }
          </li>
        }
      </ol>
      <p class="hint">{{ t.workshop.pathNote }}</p>
    </section>

    <ul class="cards" data-tour="workshop-cards">
      @for (card of cards(); track card.key) {
        <li>
          <a class="card" [routerLink]="card.path">
            <strong>{{ card.title }}</strong>
            <span class="hint">{{ card.text }}</span>
          </a>
        </li>
      }
    </ul>

    <section class="card" aria-labelledby="build-title">
      <h2 id="build-title">{{ t.workshop.build }}</h2>
      <ul class="links">
        @for (guide of guides; track guide.id) {
          <li>
            <a [routerLink]="['/staff/guides', guide.id]">{{
              team.guides()[guide.id].title
            }}</a>
          </li>
        }
      </ul>
    </section>
    <ah-alert variant="info">{{ t.workshop.honest }}</ah-alert>
  `,
  styleUrls: ['../../screens/screen.scss', './pages.scss'],
  styles: `
    .path {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .path li {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }

    .stop {
      padding-block: var(--space-2);
      padding-inline: var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-accent-subtle);
      font-weight: var(--font-weight-semibold);
    }

    .link {
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }

    .link::after {
      content: ' →';
    }

    :host-context([dir='rtl']) .link::after {
      content: ' ←';
    }

    .cards {
      display: grid;
      gap: var(--space-4);
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .cards .card {
      gap: var(--space-2);
      block-size: 100%;
      box-sizing: border-box;
      color: inherit;
      text-decoration: none;
    }

    .cards .card:hover {
      border-color: var(--color-accent-default);
    }

    .cards .card:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
  `,
})
export class WorkshopPage {
  protected readonly team = inject(TeamI18n);
  protected readonly guides = GUIDES.filter((g) => g.kind === 'build');
  protected readonly cards = computed(() => {
    const t = this.team.t();
    return CARDS.map((key) => ({
      key,
      path: pageOf(key).path,
      title: t.pages[key].title,
      text: t.workshop.cards[key],
    }));
  });
}
