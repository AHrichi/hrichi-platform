import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  type ArenaMap as ArenaMapData,
  arenaOf,
  type CalendarBody,
  calendarBody,
  type CalendarProblem,
  calendarProblem,
  FIRST_VENUE_BOOKING,
  GEAR_STATUSES,
  type GearStatus,
  type Kit,
  kitsOf,
  type ManualCheck,
  type OpeningCheck,
  openingList,
  PACKAGES,
  SLOT_LENGTHS,
  type StaffRole,
  VENUE_LIMITS,
} from '@ah/products/lasertag/domain';
import {
  AhAlert,
  AhButton,
  AhCheckItem,
  AhFoldSection,
  AhNumberField,
  AhProgressBar,
  AhSegmentedControl,
  AhStepper,
  AhSwitch,
} from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession } from '../../state/barq-session';
import { VenueDesk } from '../../state/venue-desk';
import { ArenaMap } from '../../ui/arena-map';
import { TeamI18n } from '../team-i18n';
import { pageOf } from '../team-map';

type Section = 'opening' | 'calendar' | 'map' | 'kits' | 'team';

/** Pages of their own under the Venue. */
const CARDS = ['events', 'launch'] as const;

/** Monday first, as the week is lived here; the numbers are JavaScript's. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const HOURS = Array.from({ length: 25 }, (_, h) => h);
/** What a day gets when it is switched on. */
const USUAL: [number, number] = [14, 22];

/**
 * The venue's set-up: opening list, hours and prices, arena, kits, team.
 * Each is folded behind its name and one line that says how it stands, so
 * the whole venue reads at a glance and one thing is changed at a time.
 */
@Component({
  selector: 'lt-venue-page',
  imports: [
    AhAlert,
    AhButton,
    AhCheckItem,
    AhFoldSection,
    AhNumberField,
    AhProgressBar,
    AhSegmentedControl,
    AhStepper,
    AhSwitch,
    ArenaMap,
    NgTemplateOutlet,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './venue-page.html',
  styleUrls: ['../../screens/screen.scss', './pages.scss', './venue-page.scss'],
})
export class VenuePage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(VenueDesk);
  private readonly session = inject(BarqSession);

  protected readonly manager = this.desk.manager;
  protected readonly locked = computed(
    () => !this.manager() || this.desk.busy(),
  );
  protected readonly cards = computed(() => {
    const t = this.team.t();
    return CARDS.map((key) => ({
      path: pageOf(key).path,
      title: t.pages[key].title,
      text: t.venue.cards[key],
    }));
  });
  /** The section someone last changed: its answer shows there. */
  protected readonly touched = signal<Section | null>(null);
  protected readonly said = signal('');

  // The opening list
  protected readonly opening = computed(() => {
    const venue = this.desk.venue();
    if (!venue) return [];
    const t = this.team.t().venue;
    return openingList({
      maps: venue.maps,
      gear: venue.gear,
      calendarSet: venue.calendarSet,
      teamSize: venue.team.length,
      checks: venue.checks,
    }).map((line) => ({
      ...line,
      label: t.checks[line.id][0],
      hint: line.at
        ? `${t.checks[line.id][1]} ${t.doneOn(this.i18n.day(line.at.slice(0, 10)))}`
        : t.checks[line.id][1],
    }));
  });
  protected readonly openingDone = computed(
    () => this.opening().filter((l) => l.done).length,
  );

  // Hours and prices: a draft that only a new saved calendar replaces.
  private readonly saved = computed(() =>
    JSON.stringify(
      calendarBody(this.desk.venue()?.calendar ?? FIRST_VENUE_BOOKING),
    ),
  );
  protected readonly draft = linkedSignal<CalendarBody>(
    () => JSON.parse(this.saved()) as CalendarBody,
  );
  protected readonly changed = computed(
    () =>
      JSON.stringify(this.draft()) !== this.saved() ||
      this.desk.venue()?.calendarSet === false,
  );
  protected readonly calendarWrong = computed<CalendarProblem | null>(() =>
    calendarProblem(this.draft()),
  );
  protected readonly outside = signal(0);
  protected readonly hours = HOURS;
  protected readonly days = computed(() =>
    WEEK.map((day) => {
      const [from, to] = this.draft().hours[day];
      return {
        day,
        name: this.team.t().venue.days[day],
        open: to > from || from > 0,
        from,
        to,
      };
    }),
  );
  protected readonly slots = computed(() =>
    SLOT_LENGTHS.map((m) => ({
      value: String(m),
      label: this.team.t().venue.minutes(this.i18n.num(m)),
    })),
  );
  protected readonly packages = PACKAGES;
  protected readonly limits = VENUE_LIMITS;

  // The arena
  protected readonly map = computed<ArenaMapData | null>(
    () => this.desk.venue()?.maps[0] ?? null,
  );
  /** The drawn arena set up here, if there is one: nothing to measure. */
  protected readonly drawn = computed(() => {
    const map = this.map();
    return map?.plan ? { map: arenaOf(map), name: map.plan.name } : null;
  });
  protected readonly width = linkedSignal(
    () => this.map()?.size?.widthM ?? null,
  );
  protected readonly length = linkedSignal(
    () => this.map()?.size?.lengthM ?? null,
  );

  // Kits
  private readonly allKits = computed(() =>
    kitsOf(this.desk.venue()?.gear ?? []),
  );
  /** The kits that exist, and the numbers waiting for one. */
  protected readonly kits = computed(() =>
    this.allKits().filter((k) => !k.planned),
  );
  protected readonly planned = computed(() =>
    this.allKits().filter((k) => k.planned),
  );
  protected readonly statuses = GEAR_STATUSES;
  /** How a kit is made. */
  protected readonly guides = ['build-blaster', 'build-vest'] as const;
  protected readonly more = signal(2);

  // The team
  protected readonly handle = signal('');
  protected readonly role = signal<StaffRole>('game-master');
  protected readonly roles = computed(() => {
    const t = this.team.t().venue.roles;
    return (['game-master', 'manager'] as const).map((value) => ({
      value,
      label: t[value],
    }));
  });
  /** The person someone is about to remove. */
  protected readonly leaving = signal<string | null>(null);
  protected readonly me = computed(() => this.session.player()?.id ?? null);

  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  /** How each section stands, said while it is folded. */
  protected readonly sums = computed(() => {
    const t = this.team.t().venue;
    const n = (value: number) => this.i18n.num(value);
    const venue = this.desk.venue();
    const size = this.map()?.size;
    const kits = this.kits();
    const draft = this.draft();
    const hours = this.changed()
      ? venue?.calendarSet === false
        ? t.calendarExample
        : t.unsaved
      : t.calendarSum(
          n(this.days().filter((d) => d.open).length),
          n(draft.prices.open / 1000),
        );
    return {
      opening: t.openingSum(n(this.openingDone()), n(this.opening().length)),
      hours,
      arena: size
        ? `${n(size.widthM)} × ${n(size.lengthM)} ${t.metres}`
        : t.unmeasured,
      kits: kits.length
        ? t.kitsSum(n(kits.filter((k) => k.ready).length), n(kits.length))
        : t.kitsNone,
      team: t.teamSum(n(venue?.team.length ?? 0)),
    };
  });

  /** Read once: ticking the last line must not fold the list under a finger. */
  private readonly unfinished = this.openingDone() < this.opening().length;

  /** Open at first: what a link asked for, or else what is left to do. */
  protected starts(section: string): boolean {
    const asked = this.fragment();
    return asked ? asked === section : section === 'opening' && this.unfinished;
  }

  private begin(section: Section): void {
    this.touched.set(section);
    this.said.set('');
    this.outside.set(0);
  }

  private end(done: boolean): void {
    if (done) this.said.set(this.team.t().venue.saved);
  }

  protected async tick(id: OpeningCheck, done: boolean): Promise<void> {
    this.begin('opening');
    await this.desk.manage((api, slug) =>
      api.setCheck(slug, id as ManualCheck, done),
    );
  }

  protected setDay(day: number, hours: readonly [number, number]): void {
    this.edit({
      hours: this.draft().hours.map((h, i) =>
        i === day ? [hours[0], hours[1]] : h,
      ),
    });
  }

  protected openDay(day: number, open: boolean): void {
    this.setDay(day, open ? USUAL : [0, 0]);
  }

  protected setSlot(minutes: string): void {
    const slotMin = SLOT_LENGTHS.find((m) => String(m) === minutes);
    if (slotMin) this.edit({ slotMin });
  }

  protected edit(change: Partial<CalendarBody>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  /** Typed in dinars, kept in millimes. */
  protected price(kind: 'open' | 'private', dinars: number | null): void {
    if (dinars === null) return;
    this.edit({
      prices: { ...this.draft().prices, [kind]: Math.round(dinars * 1000) },
    });
  }

  protected extra(id: (typeof PACKAGES)[number], dinars: number | null): void {
    if (dinars === null) return;
    const prices = this.draft().prices;
    this.edit({
      prices: {
        ...prices,
        packages: { ...prices.packages, [id]: Math.round(dinars * 1000) },
      },
    });
  }

  protected async saveCalendar(event: Event): Promise<void> {
    event.preventDefault();
    this.begin('calendar');
    const outside = await this.desk.saveCalendar(this.draft());
    if (outside === null) return;
    this.outside.set(outside);
    this.end(outside === 0);
  }

  protected async saveMap(event: Event): Promise<void> {
    event.preventDefault();
    const [map, widthM, lengthM] = [this.map(), this.width(), this.length()];
    if (!map || widthM === null || lengthM === null) return;
    this.begin('map');
    this.end(
      await this.desk.manage((api, slug) =>
        api.measureMap(slug, map.id, { widthM, lengthM }),
      ),
    );
  }

  protected async addKits(): Promise<void> {
    this.begin('kits');
    this.end(
      await this.desk.manage((api, slug) => api.addKits(slug, this.more())),
    );
  }

  /** Both halves work: the kit joins the others. */
  protected async build({ vest, blaster }: Kit): Promise<void> {
    this.begin('kits');
    this.end(
      await this.desk.manage(async (api) => {
        if (blaster) await api.setGearStatus(blaster.id, 'ready');
        return api.setGearStatus(vest.id, 'ready');
      }),
    );
  }

  protected async setStatus(gearId: string, status: string): Promise<void> {
    this.begin('kits');
    this.end(
      await this.desk.manage((api) =>
        api.setGearStatus(gearId, status as GearStatus),
      ),
    );
  }

  protected async addMember(event: Event): Promise<void> {
    event.preventDefault();
    this.begin('team');
    const done = await this.desk.manage((api, slug) =>
      api.addStaff(slug, this.handle(), this.role()),
    );
    this.end(done);
    if (done) this.handle.set('');
  }

  protected async remove(playerId: string): Promise<void> {
    this.leaving.set(null);
    this.begin('team');
    const done = await this.desk.manage((api, slug) =>
      api.removeStaff(slug, playerId),
    );
    this.end(done);
    if (done && playerId === this.me()) {
      await this.session.refresh();
      await this.desk.load();
    }
  }
}
