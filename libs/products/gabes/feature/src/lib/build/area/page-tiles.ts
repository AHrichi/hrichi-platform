import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ParkSession } from '../../park/park-session';
import { groupsIn, type NavItem } from '../app-areas';
import { BuildI18n } from '../build-i18n';
import { BuildIcon } from '../shared/build-icon';
import { PageFacts } from './page-facts';

/**
 * A tile per page: its icon, name and what is in it now, under a small
 * heading for the pages that go together. Pages the person may not open are
 * left out (their routes refuse them anyway).
 */
@Component({
  selector: 'ga-page-tiles',
  imports: [BuildIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let n = i18n.t().nav;
    @let f = facts.facts();
    @for (g of groups(); track g.group) {
      @if (g.group && groups().length > 1) {
        <h2>{{ i18n.t().groups[g.group] }}</h2>
      }
      <nav
        class="tiles"
        [attr.aria-label]="g.group ? i18n.t().groups[g.group] : label()"
      >
        @for (p of g.pages; track p.key) {
          <a
            class="tile"
            [routerLink]="p.path"
            [attr.data-tour]="'tile-' + p.key"
          >
            <ga-icon [name]="p.icon" />
            <strong>{{ n[p.key] }}</strong>
            @if (f[p.key]) {
              <span>{{ f[p.key] }}</span>
            }
          </a>
        }
      </nav>
    }
  `,
  styleUrl: './page-tiles.scss',
})
export class PageTiles {
  protected readonly i18n = inject(BuildI18n);
  protected readonly facts = inject(PageFacts);
  private readonly session = inject(ParkSession);

  readonly pages = input.required<readonly NavItem[]>();
  readonly label = input.required<string>();

  protected readonly groups = computed(() =>
    groupsIn(this.pages().filter((p) => !p.needs || this.session.can(p.needs))),
  );
}
