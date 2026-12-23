import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  type ScreeningLog,
  type SiteScreening,
} from '@ah/products/gabes/data-access';
import {
  type DoorProblem,
  doorProblem,
  filmLeft,
  type FilmStep,
  headcount,
  isDate,
  parkDay,
  type Screening,
  screeningDay,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { CalendarBack, CalendarReturn } from '../build/calendar/calendar-back';
import { GabesI18n } from '../i18n/gabes-i18n';
import { CheckSync } from '../park/check-sync';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';
import { ScreeningForm } from './screening-form';
import { SITE_ADMIN } from '../build/website/site-admin.token';
import { PageLead } from '../build/help/page-lead';

type ShowState = 'today' | 'upcoming' | 'cancelled' | 'past';

interface Row {
  readonly s: Screening;
  readonly state: ShowState;
  /** Server counts and this phone's unsent ones. */
  readonly inside: number;
  readonly waiting: number;
  /** Why this phone's counts were refused, said in words. */
  readonly refused: readonly string[];
}

const VARIANT: Record<ShowState, BadgeVariant> = {
  today: 'accent',
  upcoming: 'info',
  cancelled: 'neutral',
  past: 'neutral',
};

const REASONS = [
  'cancelled',
  'no-licence',
  'not-today',
  'full',
  'empty',
] as const;

/**
 * Feature 18: movie nights. Owners and supervisors plan them
 * (`screenings.manage`): the film, the time, the venue's capacity and
 * the screening licence. Staff count people in and out at the door; the
 * counts are saved on the phone first, and nobody comes in past capacity
 * or without a licence, here or on the server.
 */
@Component({
  selector: 'ga-screenings-screen',
  imports: [
    PageLead,
    AhBadge,
    AhButton,
    CalendarBack,
    NgTemplateOutlet,
    RouterLink,
    ScreeningForm,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './screenings-screen.html',
  styleUrls: [
    '../inputs/inputs.scss',
    '../register/register.scss',
    './screenings-screen.scss',
  ],
})
export class ScreeningsScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  private readonly board = inject(ParkBoard);
  private readonly sync = inject(CheckSync);
  private readonly remote = inject(PARK_REMOTE);
  private readonly site = inject(SITE_ADMIN);
  private readonly route = inject(ActivatedRoute);
  private readonly toCalendar = inject(CalendarReturn);
  private readonly router = inject(Router);

  private readonly log = signal<ScreeningLog | null>(null);
  /** The day a new night is being planned for; null: none is. */
  protected readonly adding = signal<string | null>(null);
  /** What the website shows of each night, by id; null: not known. */
  private readonly onSite = signal<ReadonlyMap<string, SiteScreening> | null>(
    null,
  );
  protected readonly message = signal('');
  protected readonly failure = signal('');
  /** Read out after each tap at the door. */
  protected readonly announcement = signal('');
  private readonly today = signal(parkDay(new Date()));

  protected readonly loaded = computed(() => this.log() !== null);

  private readonly rows = computed<readonly Row[]>(() => {
    const log = this.log();
    if (!log) return [];
    const today = this.today();
    const known = new Set(log.counts.map((c) => c.id));
    const local = this.sync.waitingDoors().filter((c) => !known.has(c.id));
    const t = this.i18n.t().screenings;
    return log.screenings.map((s) => {
      const mine = local.filter((c) => c.screeningId === s.id);
      const pending = mine.filter((c) => c.status === 'pending');
      const day = screeningDay(s);
      return {
        s,
        state: s.cancelled
          ? 'cancelled'
          : day === today
            ? 'today'
            : day > today
              ? 'upcoming'
              : 'past',
        // Those counted in by hand, and those let in with a ticket.
        inside: headcount(
          s.id,
          [...log.counts, ...pending],
          s.ticketEntries ?? 0,
        ),
        waiting: pending.length,
        refused: mine
          .filter((c) => c.status === 'rejected')
          .map((c) => t.refused(this.reason(c.error))),
      };
    });
  });

  protected readonly coming = computed(() =>
    this.rows()
      .filter((r) => r.state !== 'past' && screeningDay(r.s) >= this.today())
      .sort((a, b) => a.s.startsAt.localeCompare(b.s.startsAt)),
  );

  protected readonly earlier = computed(() =>
    this.rows()
      .filter((r) => screeningDay(r.s) < this.today())
      .sort((a, b) => b.s.startsAt.localeCompare(a.s.startsAt)),
  );

  constructor() {
    void this.load().then(() => this.openAsked());
    const reload = () => void this.load();
    this.sync.whenSent(reload);
    inject(DestroyRef).onDestroy(() => this.sync.stopWhenSent(reload));
  }

  /** A film is on today: the door comes before planning the next one. */
  protected readonly tonight = computed(() =>
    this.rows().some((r) => r.state === 'today'),
  );

  protected variant(state: ShowState): BadgeVariant {
    return VARIANT[state];
  }

  protected stateText(row: Row): string {
    return this.i18n.t().screenings.states[row.state];
  }

  protected when(s: Screening): string {
    return this.i18n
      .t()
      .screenings.when(
        this.i18n.day(screeningDay(s)),
        this.i18n.time(s.startsAt),
      );
  }

  protected problemAt(row: Row, delta: 1 | -1): DoorProblem | null {
    return doorProblem(row.s, row.inside, delta, this.today());
  }

  protected canCount(row: Row): boolean {
    return (
      this.session.can('checks.record') &&
      row.state === 'today' &&
      !!row.s.licenceRef
    );
  }

  protected async count(row: Row, delta: 1 | -1): Promise<void> {
    this.today.set(parkDay(new Date()));
    if (this.problemAt(row, delta)) return;
    await this.sync.saveDoorCount({
      id: crypto.randomUUID(),
      screeningId: row.s.id,
      delta,
      at: new Date().toISOString(),
      by: this.board.currentStaffId(),
    });
    const now = this.rows().find((r) => r.s.id === row.s.id);
    this.announcement.set(
      this.i18n.t().screenings.counted(this.i18n.num(now?.inside ?? 0)),
    );
  }

  /** The calendar asks for a new night on a day, or for one to change. */
  private openAsked(): void {
    if (!this.session.can('screenings.manage')) return;
    const asked = this.route.snapshot.queryParamMap;
    const day = asked.get('new');
    const film = asked.get('edit');
    if (film) {
      // The address this had before each film got its own page.
      void this.router.navigate(['/screenings', film], {
        queryParams: { edit: 1, back: asked.get('back') },
        replaceUrl: true,
      });
    } else if (day && isDate(day)) this.add(day);
  }

  /** Cancelled: back to the calendar if that is where it came from. */
  protected leave(): void {
    this.adding.set(null);
    this.toCalendar.go(this.route);
  }

  protected add(day = parkDay(new Date())): void {
    this.adding.set(day);
    this.message.set('');
    this.failure.set('');
  }

  /** Planned: on to its page, for the poster, the story and the rest. */
  protected onSaved(saved: Screening): void {
    this.adding.set(null);
    if (this.toCalendar.go(this.route, screeningDay(saved))) return;
    void this.router.navigate(['/screenings', saved.id]);
  }

  /** What the night still needs (ADR-0052). */
  protected left(row: Row): readonly FilmStep[] {
    return filmLeft(row.s, this.onSite()?.get(row.s.id) ?? null);
  }

  protected leftText(row: Row): string {
    const t = this.i18n.t().screenings;
    return this.i18n.list(this.left(row).map((step) => t.steps[step]));
  }

  /** On the website, off it, or not known (the website couldn't be read). */
  protected siteState(s: Screening): 'on' | 'off' | null {
    const known = this.onSite();
    if (!known) return null;
    return known.get(s.id)?.published ? 'on' : 'off';
  }

  private async loadSite(): Promise<void> {
    try {
      const nights = await this.site.screenings();
      this.onSite.set(new Map(nights.map((n) => [n.id, n])));
    } catch {
      this.onSite.set(null);
    }
  }

  /** `door-closed: full` and the like, in words. */
  private reason(error: string | null): string {
    const door = this.i18n.t().screenings.door;
    const found = REASONS.find((r) => error?.includes(`door-closed: ${r}`));
    return found ? door[found] : door.other;
  }

  private async load(): Promise<void> {
    this.today.set(parkDay(new Date()));
    try {
      this.log.set(await this.remote.screenings());
      void this.loadSite();
    } catch {
      this.log.update((l) => l ?? { screenings: [], counts: [] });
      this.failure.set(this.i18n.t().screenings.offline);
    }
  }
}
