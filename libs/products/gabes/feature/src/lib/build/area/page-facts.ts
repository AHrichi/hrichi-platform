import { computed, inject, Injectable } from '@angular/core';
import { GUIDES, isApproved, palmUsable } from '@ah/products/gabes/domain';
import type { NavKey } from '../app-areas';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';

/** One line per page, saying what is in it now, for its tile. */
@Injectable({ providedIn: 'root' })
export class PageFacts {
  private readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);

  private count(kind: string): number {
    return this.store.elements().filter((e) => e.kind === kind).length;
  }

  readonly facts = computed((): Record<NavKey, string> => {
    const f = this.i18n.t().home.facts;
    const n = (v: number) => this.i18n.n(v, 0);
    const palmsClosed = [...this.store.palmStates().values()].filter(
      (s) => !palmUsable(s),
    ).length;
    const drafts = GUIDES.filter(
      (g) => !isApproved(this.store.state().approvals, g.id, this.i18n.lang()),
    ).length;
    return {
      home: '',
      tasks: f.tasks,
      teammates: f.teammates,
      guide: '',
      plan: f.plan,
      elements: f.elements(n(this.store.elements().length)),
      palms: f.palms(n(this.store.palms().length), n(palmsClosed)),
      calc: f.calc,
      measure: f.measure,
      tests: f.tests,
      diary: f.diary,
      stock: f.stock(n(this.store.shopping().length)),
      library: f.library(n(this.store.items().length)),
      weather: f.weather,
      safety: f.safety(n(drafts)),
      howto: f.howto,
      knots: f.knots,
      walls: f.walls(n(this.count('climbing-wall'))),
      'park-3d': f.park3d,
      paintball: f.paintball(n(this.count('paintball-field'))),
      houses: f.houses(n(this.count('house'))),
      signs: f.signs,
      team: f.team,
      log: f.log,
      resources: f.resources,
      calendar: f.calendar,
      website: f.website,
      requests: f.requests,
      screenings: f.screenings,
      gate: f.gate,
      camps: f.camps,
      courses: f.courses,
      notifications: f.notifications,
    };
  });
}
