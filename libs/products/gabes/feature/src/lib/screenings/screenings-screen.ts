import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  remoteErrorKind,
  type ScreeningLog,
  type SiteScreening,
} from '@ah/products/gabes/data-access';
import {
  type DoorProblem,
  doorProblem,
  headcount,
  isDate,
  parkDay,
  type Screening,
  screeningDay,
  type ScreeningDraft,
  screeningDraftOf,
  screeningFromDraft,
  type ScreeningProblem,
  screeningProblems,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, AhHint, AhSwitch, type BadgeVariant } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { CalendarBack, CalendarReturn } from '../build/calendar/calendar-back';
import { GabesI18n } from '../i18n/gabes-i18n';
import { CheckSync } from '../park/check-sync';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';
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
    AhHint,
    AhSwitch,
    CalendarBack,
    NgTemplateOutlet,
    RouterLink,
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

  private readonly log = signal<ScreeningLog | null>(null);
  protected readonly draft = signal<ScreeningDraft | null>(null);
  /** The draft's "Put it on the website" box. */
  protected readonly draftOnSite = signal(true);
  /** What the website shows of each night, by id; null: not known. */
  private readonly onSite = signal<ReadonlyMap<string, SiteScreening> | null>(
    null,
  );
  protected readonly problems = signal<readonly ScreeningProblem[]>([]);
  protected readonly confirming = signal<string | null>(null);
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly busy = signal(false);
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

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  /** The calendar asks for a new night on a day, or for one to change. */
  private openAsked(): void {
    if (!this.session.can('screenings.manage')) return;
    const asked = this.route.snapshot.queryParamMap;
    const day = asked.get('new');
    const film = this.log()?.screenings.find((s) => s.id === asked.get('edit'));
    if (film) this.open(film);
    else if (day && isDate(day)) this.open(null, day);
  }

  /** Cancelled: back to the calendar if that is where it came from. */
  protected leave(): void {
    this.draft.set(null);
    this.toCalendar.go(this.route);
  }

  protected open(s: Screening | null, day = parkDay(new Date())): void {
    const tonight = `${day}T20:30`;
    this.draft.set(screeningDraftOf(s, tonight));
    // A new night goes on the website unless unticked; an old one keeps its state.
    this.draftOnSite.set(s ? this.siteState(s) !== 'off' : true);
    this.problems.set([]);
    this.message.set('');
    this.failure.set('');
  }

  protected patch(change: Partial<ScreeningDraft>): void {
    this.draft.update((d) => (d ? { ...d, ...change } : d));
  }

  protected has(p: ScreeningProblem): boolean {
    return this.problems().includes(p);
  }

  protected problemText(p: ScreeningProblem): string {
    const t = this.i18n.t().screenings;
    switch (p) {
      case 'missing-title':
        return t.missingTitle;
      case 'bad-time':
        return t.badTime;
      case 'bad-capacity':
        return t.badCapacity;
      case 'too-long':
        return t.tooLong;
    }
  }

  /** On the website, off it, or not known (the website couldn't be read). */
  protected siteState(s: Screening): 'on' | 'off' | null {
    const known = this.onSite();
    if (!known) return null;
    return known.get(s.id)?.published ? 'on' : 'off';
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    if (!d) return;
    const problems = screeningProblems(d);
    this.problems.set(problems);
    if (problems.length > 0) return;
    const onSite = this.draftOnSite();
    await this.act(async () => {
      const saved = await this.remote.saveScreening(screeningFromDraft(d));
      // One step for the team: saved here, shown (or not) on the website.
      const before = this.onSite()?.get(saved.id);
      if ((before?.published ?? false) !== onSite) {
        await this.site.setScreeningPublic(saved.id, {
          published: onSite,
          posterUrl: before?.posterUrl ?? null,
          synopsis: before?.synopsis ?? null,
          trailerYoutube: before?.trailerYoutube ?? null,
          trailerVideoUrl: before?.trailerVideoUrl ?? null,
          payWithinHours: before?.payWithinHours ?? null,
        });
      }
      this.draft.set(null);
      this.message.set(this.i18n.t().screenings.saved(saved.title));
      this.toCalendar.go(this.route, screeningDay(saved));
    });
  }

  protected async setCancelled(s: Screening, cancelled: boolean) {
    const t = this.i18n.t().screenings;
    await this.act(async () => {
      await this.remote.setScreeningCancelled(s.id, cancelled);
      this.confirming.set(null);
      this.message.set(cancelled ? t.cancelledDone : t.restoredDone);
    });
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

  private async act(change: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    const t = this.i18n.t().screenings;
    this.busy.set(true);
    this.failure.set('');
    this.message.set('');
    try {
      await change();
      await this.load();
    } catch (error) {
      this.failure.set(
        remoteErrorKind(error) === 'offline'
          ? t.offline
          : /not-allowed|row-level/i.test(String(error))
            ? t.notAllowed
            : t.failed,
      );
    } finally {
      this.busy.set(false);
    }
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
