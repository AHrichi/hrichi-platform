import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ELEMENT_STAGES,
  nextGuideStep,
  GUIDES,
  isApproved,
  palmUsable,
  progress,
  elementInspectionStatus,
  poursDue,
} from '@ah/products/gabes/domain';
import { AhButton, AhFoldSection } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { NAV_NEEDS, type NavKey } from '../build-layout';
import { BuildStore } from '../build-store';
import { ParkSession } from '../../park/park-session';
import { BuildIcon } from '../shared/build-icon';
import {
  guideSteps,
  LOCATED_KEY,
  phoneReadiness,
  stored,
} from '../guide/guide-state';

/**
 * The build's overview: is this phone ready to work with no signal, what
 * is waiting to be sent, what needs attention, and the way into each part.
 */
/** One tile per part of the work, in its order (the guide has its card). */
export const HOME_TILES = [
  'plan',
  'elements',
  'palms',
  'calc',
  'measure',
  'tests',
  'diary',
  'stock',
  'library',
  'weather',
  'safety',
  'howto',
  'knots',
  'walls',
  'park-3d',
  'paintball',
  'houses',
  'signs',
  'team',
] as const satisfies readonly NavKey[];

@Component({
  selector: 'ga-build-home',
  imports: [AhFoldSection, AhButton, BuildIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build-home.html',
  styleUrls: ['../build.scss', './build-home.scss'],
})
export class BuildHome {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly session = inject(ParkSession);
  protected readonly stages = ELEMENT_STAGES;

  protected readonly installed = signal(
    typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller,
  );
  protected readonly persisted = signal<boolean | null>(null);
  protected readonly syncText = signal('');

  /** The guide's next step, for the card at the top. */
  protected readonly guide = computed(() => {
    const steps = guideSteps(
      this.store,
      this.i18n.lang(),
      phoneReadiness(stored(LOCATED_KEY)),
    );
    const next = nextGuideStep(steps);
    return {
      next,
      index: next ? steps.findIndex((s) => s.id === next) + 1 : steps.length,
      total: steps.length,
    };
  });

  protected readonly progress = computed(() => progress(this.store.elements()));
  protected readonly total = computed(() => this.store.elements().length);
  protected readonly walls = computed(
    () =>
      this.store.elements().filter((e) => e.kind === 'climbing-wall').length,
  );
  protected readonly fields = computed(
    () =>
      this.store.elements().filter((e) => e.kind === 'paintball-field').length,
  );
  protected readonly houses = computed(
    () => this.store.elements().filter((e) => e.kind === 'house').length,
  );
  private readonly inspectionViews = computed(() => {
    const now = new Date();
    const all = this.store.inspections();
    return this.store
      .elements()
      .map((e) => elementInspectionStatus(e, all, now));
  });
  protected readonly closedElements = computed(() => this.store.closed().size);
  /** Upkeep checks due within 3 days (overdue ones close the element). */
  protected readonly upkeepSoon = computed(
    () =>
      [...this.store.upkeepViews().values()]
        .flat()
        .filter((v) => v.status === 'soon').length,
  );
  protected readonly inspectToday = computed(
    () => this.inspectionViews().filter((s) => !s.closed && s.dueToday).length,
  );
  protected readonly poursDue = computed(
    () => poursDue(this.store.pours(), new Date()).length,
  );
  protected readonly palmsClosed = computed(
    () =>
      [...this.store.palmStates().values()].filter((s) => !palmUsable(s))
        .length,
  );

  /** Guides not yet approved in the reader's language. */
  protected readonly drafts = computed(
    () =>
      GUIDES.filter(
        (g) =>
          !isApproved(this.store.state().approvals, g.id, this.i18n.lang()),
      ).length,
  );

  /** One tile per part of the work, each with what is in it now. */
  protected readonly tiles = computed(() => {
    const f = this.i18n.t().home.facts;
    const n = (v: number) => this.i18n.n(v, 0);
    const facts: Record<(typeof HOME_TILES)[number], string> = {
      plan: f.plan,
      elements: f.elements(n(this.total())),
      palms: f.palms(n(this.store.palms().length), n(this.palmsClosed())),
      calc: f.calc,
      measure: f.measure,
      tests: f.tests,
      diary: f.diary,
      stock: f.stock(n(this.store.shopping().length)),
      library: f.library(n(this.store.items().length)),
      weather: f.weather,
      safety: f.safety(n(this.drafts())),
      howto: f.howto,
      knots: f.knots,
      walls: f.walls(n(this.walls())),
      'park-3d': f.park3d,
      paintball: f.paintball(n(this.fields())),
      houses: f.houses(n(this.houses())),
      signs: f.signs,
      team: f.team,
    };
    // A tile for a page the person can't open is left out.
    return HOME_TILES.filter((key) => {
      const need = NAV_NEEDS[key];
      return !need || this.session.can(need);
    }).map((key) => ({ key, fact: facts[key] }));
  });

  constructor() {
    void navigator.storage?.persisted?.().then((p) => this.persisted.set(p));
  }

  protected async keep(): Promise<void> {
    const granted = (await navigator.storage?.persist?.()) ?? false;
    this.persisted.set(granted);
  }

  protected async syncNow(): Promise<void> {
    const t = this.i18n.t().home;
    const r = await this.store.syncNow();
    if (!r) return;
    this.syncText.set(
      r.stoppedBy === 'offline'
        ? t.syncOffline
        : r.stoppedBy === 'auth'
          ? t.syncAuth
          : r.stoppedBy === 'server'
            ? t.syncServer
            : t.synced(
                this.i18n.n(r.sent + r.photosSent, 0),
                this.i18n.n(r.received, 0),
              ),
    );
  }

  protected share(stage: (typeof ELEMENT_STAGES)[number]): number {
    const total = this.total();
    return total === 0 ? 0 : (this.progress()[stage] / total) * 100;
  }
}
