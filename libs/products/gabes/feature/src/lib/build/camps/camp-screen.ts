import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
  type Camp,
  campCounts,
  campPhase,
  type CampPlan,
  campTodos,
  type CampTodo,
  EMPTY_CAMP_PLAN,
  fillPlan,
  type Forecast,
  holding,
  NO_FORECAST,
  nightsWeather,
  planAgain,
  readyPlan,
  type RollCall,
  tentProblems,
} from '@ah/products/gabes/domain';
import {
  AhBadge,
  AhButton,
  AhFoldSection,
  AhProgressBar,
  AhSwitch,
} from '@ah/ui';
import { isolate } from '../../i18n/isolate';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { TeamNotifications } from '../notifications/team-notifications';
import { CampForm } from './camp-form';
import { CampList, type CampListKind } from './camp-list';
import { CampPeople } from './camp-people';
import { CampRollCall } from './camp-roll-call';
import { CampSheet } from './camp-sheet';
import { CampStore } from './camp-store';
import { CampTents } from './camp-tents';
import { CampsI18n } from './camps-i18n';

const LISTS: readonly CampListKind[] = [
  'programme',
  'supplies',
  'shifts',
  'checks',
];

/** The part of the page where each thing left to do is done. */
const WHERE: Readonly<Record<CampTodo['kind'], string>> = {
  answer: 'people',
  over: 'people',
  tents: 'tents',
  packing: 'supplies',
  checks: 'checks',
  'no-plan': 'programme',
  'no-watch': 'shifts',
};

/**
 * One camp (ADR-0050): what is left to do, who comes, the tents, the plan
 * and the roll call, each in its own fold, and a sheet to print for the
 * night.
 */
@Component({
  selector: 'ga-camp-screen',
  imports: [
    AhBadge,
    AhButton,
    AhFoldSection,
    AhProgressBar,
    AhSwitch,
    CampForm,
    CampList,
    CampPeople,
    CampRollCall,
    CampSheet,
    CampTents,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camp-screen.html',
  styleUrls: ['../build.scss', './camps.scss'],
})
export class CampScreen {
  protected readonly i18n = inject(CampsI18n);
  protected readonly isolate = isolate;
  protected readonly store = inject(CampStore);
  private readonly park = inject(PARK_REMOTE);
  private readonly router = inject(Router);
  private readonly arrived = inject(TeamNotifications).arrived;

  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  protected readonly camp = computed(
    () => this.store.camps().find((c) => c.id === this.id()) ?? null,
  );
  protected readonly bookings = computed(() =>
    this.store.bookingsOf(this.id()),
  );

  protected readonly editing = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly message = signal('');
  protected readonly calls = signal<readonly RollCall[]>([]);
  protected readonly crew = signal<readonly string[]>([]);
  private readonly forecast = signal<Forecast>(NO_FORECAST);
  protected readonly lists = LISTS;

  protected readonly counts = computed(() => campCounts(this.bookings()));
  protected readonly phase = computed(() => {
    const c = this.camp();
    return c ? campPhase(c, this.store.today()) : 'coming';
  });
  protected readonly todos = computed(() => {
    const c = this.camp();
    return c
      ? campTodos(c, this.bookings(), this.store.settings(), this.store.today())
      : [];
  });
  protected readonly nights = computed(() => {
    const c = this.camp();
    return c && this.phase() !== 'past'
      ? nightsWeather(c, this.forecast(), this.store.settings().windLimitKmh)
      : [];
  });
  /** Forecast nights, or null when none of them is in the forecast yet. */
  protected readonly knownNights = computed(() =>
    this.nights().filter((n) => n.night !== null),
  );
  protected readonly empty = computed(() => {
    const plan = this.camp()?.plan ?? EMPTY_CAMP_PLAN;
    return LISTS.some((k) => !plan[k].length);
  });
  /** Other camps with a plan worth taking, the latest first. */
  protected readonly models = computed(() =>
    this.store
      .camps()
      .filter((c) => c.id !== this.id() && c.plan.programme.length > 0)
      .reverse(),
  );
  protected readonly placed = computed(() => {
    const all = holding(this.bookings());
    const wrong = tentProblems(all, this.store.settings().pitches);
    return { all: all.length, done: all.length - wrong.size };
  });
  protected readonly lastCall = computed(() => {
    const c = this.calls()[0];
    const t = this.i18n.t().roll;
    return c
      ? t.summary(this.i18n.list([t.kinds[c.kind], this.i18n.when(c.at)]))
      : t.never;
  });

  constructor() {
    void this.store.load();
    void this.park
      .forecast()
      .then((f) => this.forecast.set(f))
      .catch(() => null);
    void this.park
      .today()
      .then((day) => this.crew.set(day.staff.map((s) => s.fullName)))
      .catch(() => null);
    effect(() => {
      const id = this.id();
      if (id) untracked(() => void this.loadCalls(id));
    });
    // A place booked while the page is open shows by itself.
    effect(() => {
      if (this.arrived()) untracked(() => void this.store.load());
    });
  }

  protected async loadCalls(id = this.id()): Promise<void> {
    try {
      this.calls.set(await this.store.remote.rollCalls(id));
    } catch {
      // The rest of the camp still works; the counts come with the next look.
    }
  }

  /** A list's one-line summary, next to its folded title. */
  protected summary(kind: CampListKind, plan: CampPlan): string {
    const t = this.i18n.t().plan;
    const n = (x: number) => this.i18n.num(x);
    switch (kind) {
      case 'programme':
        return t.programme.summary(n(plan.programme.length));
      case 'supplies':
        return t.supplies.summary(
          n(plan.supplies.filter((s) => s.done).length),
          n(plan.supplies.length),
        );
      case 'shifts':
        return t.team.summary(
          n(plan.shifts.filter((s) => s.who.trim()).length),
          n(plan.shifts.length),
        );
      case 'checks':
        return t.checks.summary(
          n(plan.checks.filter((c) => c.doneAt).length),
          n(plan.checks.length),
        );
    }
  }

  protected titleOf(kind: CampListKind): string {
    const t = this.i18n.t().plan;
    return kind === 'shifts' ? t.team.title : t[kind].title;
  }

  protected value(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected fill(): void {
    const c = this.camp();
    if (!c) return;
    const ready = readyPlan(c, this.store.settings(), this.i18n.lang());
    void this.store.changePlan(c.id, (plan) => fillPlan(plan, ready));
    this.message.set(this.i18n.t().plan.filled);
  }

  protected copyFrom(id: string): void {
    const c = this.camp();
    const from = this.models().find((m) => m.id === id);
    if (!c || !from) return;
    const again = planAgain(from.plan);
    void this.store.changePlan(c.id, (plan) => fillPlan(plan, again));
    this.message.set(this.i18n.t().plan.filled);
  }

  protected async set(change: Partial<Camp>): Promise<void> {
    const c = this.camp();
    if (!c) return;
    this.cancelling.set(false);
    await this.store.run(() =>
      this.store.remote.saveCamp(c.id, { ...c, ...change }),
    );
  }

  /** Opens the part where a thing left to do is done, and goes to it. */
  protected goTo(kind: CampTodo['kind']): void {
    const title = document.getElementById(`camp-${WHERE[kind]}`);
    title
      ?.closest('ah-fold-section')
      ?.dispatchEvent(new CustomEvent('ah-reveal'));
    title?.scrollIntoView?.({ block: 'start' });
    title?.querySelector('button')?.focus({ preventScroll: true });
  }

  protected toSettings(): void {
    void this.router.navigate(['/camps'], { queryParams: { tab: 'site' } });
  }

  protected print(): void {
    globalThis.print?.();
  }
}
