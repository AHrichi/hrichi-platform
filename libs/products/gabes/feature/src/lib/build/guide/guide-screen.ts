import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  blankPalm,
  carryingPalms,
  elementPath,
  GUIDE_LINE_KINDS,
  type GuideStepId,
  nextGuideStep,
  nextPalmCode,
  type Palm,
  palmChecks,
  palmWalkGaps,
  placeFromFix,
} from '@ah/products/gabes/domain';
import { AhButton, AhNumberField } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { type GpsFailure, takeGpsFix } from '../shared/gps-fix';
import { guideSteps, LOCATED_KEY, phoneReadiness, stored } from './guide-state';
import { PageLead } from '../help/page-lead';

/** Where each step's work is done. */
const STEP_LINK: Record<GuideStepId, string> = {
  phone: '/tools/measure',
  walk: '/site/palms',
  plan: '/site/plan',
  cables: '/tools/calc',
  palms: '/site/palms',
  stock: '/tools/stock',
  safety: '/guides/safety',
  build: '/site/elements',
};

/**
 * The guide (ADR-0037, second addendum): the whole build in eight steps,
 * each one's progress read from what is recorded, the next one open. The
 * palm walk is done here with the phone: stand at a palm, add it where you
 * stand, tape its girth, walk to the next.
 */
@Component({
  selector: 'ga-guide-screen',
  imports: [PageLead, AhButton, AhNumberField, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-screen.html',
  styleUrls: ['../build.scss', './guide-screen.scss'],
})
export class GuideScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly links = STEP_LINK;

  private readonly located = signal(stored(LOCATED_KEY));
  protected readonly locating = signal(false);
  protected readonly message = signal('');
  /** The palm just added on the walk, waiting for its girth. */
  protected readonly walking = signal<string | null>(null);
  protected readonly girth = signal<number | null>(null);
  /** A step opened by hand; null follows the next step. */
  protected readonly opened = signal<GuideStepId | '' | null>(null);

  protected readonly phone = computed(() => phoneReadiness(this.located()));

  protected readonly steps = computed(() =>
    guideSteps(this.store, this.i18n.lang(), this.phone()),
  );
  protected readonly next = computed(() => nextGuideStep(this.steps()));
  protected readonly doneCount = computed(
    () => this.steps().filter((s) => s.complete).length,
  );
  protected readonly open = computed(() => this.opened() ?? this.next());

  /** Palms the walk hasn't finished: no place yet, or no girth. */
  protected readonly walkList = computed(() =>
    this.store
      .palms()
      .map((p) => ({ palm: p, gaps: palmWalkGaps(p) }))
      .filter((x) => x.gaps.length > 0),
  );

  /** Lines on the plan that don't reach their end, or have no pull saved. */
  protected readonly openLines = computed(() => {
    const s = this.store.state();
    const pulled = new Set([...s.loads.values()].map((l) => l.elementId));
    return this.store
      .elements()
      .filter((e) => GUIDE_LINE_KINDS.has(e.kind))
      .map((e) => {
        const path = elementPath(e, s.palms);
        return {
          element: e,
          drawn: path.complete && path.points.length >= 2,
          pulled: pulled.has(e.id),
        };
      })
      .filter((x) => !x.drawn || !x.pulled);
  });

  /** Each palm that carries something, with its three checks. */
  protected readonly palmRows = computed(() => {
    const s = this.store.state();
    const states = this.store.palmStates();
    return carryingPalms(s).map((p) => ({
      palm: p,
      checks: palmChecks(s, p.id, states.get(p.id)),
    }));
  });

  protected readonly walkingPalm = computed<Palm | null>(() => {
    const id = this.walking();
    return id ? (this.store.state().palms.get(id) ?? null) : null;
  });

  protected toggle(id: GuideStepId): void {
    this.opened.set(this.open() === id ? '' : id);
  }

  /** Asks for the GPS once, so the walk won't stop at a permission prompt. */
  protected async testGps(): Promise<void> {
    const t = this.i18n.t().guide;
    this.locating.set(true);
    try {
      const fix = await takeGpsFix(6);
      this.remember();
      this.message.set(t.gpsOk(this.i18n.n(fix.accuracyM, 0)));
    } catch (e) {
      this.message.set(
        this.i18n.t().plan.gpsFailed[e as GpsFailure] ??
          this.i18n.t().plan.gpsFailed.unavailable,
      );
    } finally {
      this.locating.set(false);
    }
  }

  /** The walk: a new palm where the phone stands. */
  protected async palmHere(): Promise<void> {
    const t = this.i18n.t();
    this.locating.set(true);
    this.message.set(t.plan.locating);
    try {
      const fix = await takeGpsFix();
      this.remember();
      const palm = blankPalm(
        crypto.randomUUID(),
        nextPalmCode(this.store.palms()),
        {
          at: placeFromFix(this.store.palms(), fix),
          lat: fix.lat,
          lon: fix.lon,
        },
      );
      await this.store.record('palm.saved', palm);
      this.walking.set(palm.id);
      this.girth.set(null);
      this.message.set(
        t.guide.walkAdded(palm.code, this.i18n.n(fix.accuracyM, 0)),
      );
    } catch (e) {
      this.message.set(
        t.plan.gpsFailed[e as GpsFailure] ?? t.plan.gpsFailed.unavailable,
      );
    } finally {
      this.locating.set(false);
    }
  }

  protected async saveGirth(): Promise<void> {
    const palm = this.walkingPalm();
    const cm = this.girth();
    if (!palm || cm === null || !(cm > 0)) return;
    await this.store.record('palm.saved', {
      ...palm,
      circumferenceBaseCm: cm,
    });
    this.message.set(this.i18n.t().guide.girthSaved(palm.code));
    this.walking.set(null);
    this.girth.set(null);
  }

  protected walkGaps(gaps: readonly ('place' | 'girth')[]): string {
    const g = this.i18n.t().guide.gaps;
    return this.i18n.app.list(gaps.map((x) => g[x]));
  }

  private remember(): void {
    this.located.set(true);
    try {
      globalThis.localStorage?.setItem(LOCATED_KEY, '1');
    } catch {
      // Not remembered: the guide asks again next time.
    }
  }
}
