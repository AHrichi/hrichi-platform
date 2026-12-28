import { inject, Injectable } from '@angular/core';
import type { WayId } from '@ah/products/lasertag/domain/arena';
import { TeamI18n } from '../team-i18n';
import { pageOf } from '../team-map';
import { WAY_LINKS } from './way-links';

/** A step's words, and the names of the pages and guides that help. */
@Injectable({ providedIn: 'root' })
export class WayWords {
  private readonly team = inject(TeamI18n);

  of(id: WayId): { readonly label: string; readonly hint: string } {
    const t = this.team.t();
    // Steps of the opening list keep the words they have there.
    const [label, hint] =
      id in t.way.steps
        ? t.way.steps[id as keyof typeof t.way.steps]
        : t.venue.checks[id as keyof typeof t.venue.checks];
    return { label, hint };
  }

  links(id: WayId) {
    return (WAY_LINKS[id] ?? []).map((link) =>
      'page' in link
        ? {
            path: pageOf(link.page).path,
            fragment: link.fragment,
            name: this.team.t().pages[link.page].title,
          }
        : {
            path: `/staff/guides/${link.guide}`,
            fragment: undefined,
            name: this.team.guides()[link.guide].title,
          },
    );
  }
}
