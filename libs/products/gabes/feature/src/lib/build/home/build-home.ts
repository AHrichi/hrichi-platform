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
import { AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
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
@Component({
  selector: 'ga-build-home',
  imports: [AhButton, BuildIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build-home.html',
  styleUrls: ['../build.scss', './build-home.scss'],
})
export class BuildHome {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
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
    return [
      { key: 'elements', fact: f.elements(n(this.total())) },
      {
        key: 'palms',
        fact: f.palms(n(this.store.palms().length), n(this.palmsClosed())),
      },
      { key: 'calc', fact: f.calc },
      { key: 'measure', fact: f.measure },
      { key: 'stock', fact: f.stock(n(this.store.shopping().length)) },
      { key: 'library', fact: f.library(n(this.store.items().length)) },
      { key: 'weather', fact: f.weather },
      { key: 'safety', fact: f.safety(n(this.drafts())) },
    ] as const;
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
