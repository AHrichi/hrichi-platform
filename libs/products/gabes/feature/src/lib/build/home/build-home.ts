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
import { ParkSession } from '../../park/park-session';
import { BuildI18n } from '../build-i18n';
import { HUBS, pagesIn } from '../app-areas';
import { PageTiles } from '../area/page-tiles';
import { BuildStore } from '../build-store';
import { ComingUp } from '../calendar/coming-up';
import { BuildIcon } from '../shared/build-icon';
import {
  guideSteps,
  LOCATED_KEY,
  phoneReadiness,
  stored,
} from '../guide/guide-state';

/**
 * Today (ADR-0039): is this phone ready to work with no signal, what is
 * waiting to be sent, what needs attention, today's pages, and the way into
 * each area.
 */
@Component({
  selector: 'ga-build-home',
  imports: [
    AhFoldSection,
    AhButton,
    BuildIcon,
    ComingUp,
    PageTiles,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build-home.html',
  styleUrls: ['../build.scss', './build-home.scss'],
})
export class BuildHome {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly session = inject(ParkSession);
  protected readonly stages = ELEMENT_STAGES;
  /** Today's own pages, and a way into each of the other areas. */
  protected readonly todayPages = pagesIn('today');
  protected readonly areas = HUBS;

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
