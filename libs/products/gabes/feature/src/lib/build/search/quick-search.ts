import { computed, inject, Injectable, signal } from '@angular/core';
import type { Params } from '@angular/router';
import {
  remoteErrorKind,
  type SiteBooking,
} from '@ah/products/gabes/data-access';
import {
  type Camp,
  type CampBooking,
  type Course,
  type CourseRequest,
  type CourseSession,
  daysBetween,
  type Lang,
  parkDay,
  type Screening,
  screeningDay,
  type Searchable,
  searchIn,
  searchLibrary,
} from '@ah/products/gabes/domain';
import { searchProcedures } from '@ah/products/gabes/domain/howto';
import type {
  OpenDaySignup,
  ReservationRequest,
} from '@ah/products/gabes/domain/site';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { ParkSession } from '../../park/park-session';
import { AREAS, type NavItem, PAGES, pageOf } from '../app-areas';
import { APP_VIDEOS } from '../howto/app-videos';
import { BuildStore } from '../build-store';
import { CalendarStore } from '../calendar/calendar-store';
import { CAMP_REMOTE } from '../camps/camp-store';
import { CampsI18n } from '../camps/camps-i18n';
import { COURSE_REMOTE } from '../courses/course-remote.token';
import { CoursesI18n } from '../courses/courses-i18n';
import { PageHelp } from '../help/page-help';
import type { BuildIconName } from '../shared/build-icon';
import { SITE_ADMIN } from '../website/site-admin.token';
import { WebsiteI18n } from '../website/website-i18n';
import { TAB_GROUPS } from '../website/website-tabs';
import { SEARCH_AR } from './i18n/search-copy.ar';
import {
  type FoundGroup,
  SEARCH_EN,
  type SearchCopy,
} from './i18n/search-copy.en';
import { SEARCH_FR } from './i18n/search-copy.fr';

export const SEARCH_COPY: Readonly<Record<Lang, SearchCopy>> = {
  en: SEARCH_EN,
  fr: SEARCH_FR,
  ar: SEARCH_AR,
};

/** Something the search can open. */
export interface Findable {
  readonly key: string;
  readonly icon: BuildIconName;
  readonly title: string;
  /** What it is and when, under its name. */
  readonly detail: string;
  readonly code?: string;
  readonly link: readonly string[];
  readonly params?: Params;
  readonly by: Searchable;
}

/** What answers the search, of one kind, the best first. */
export interface FoundPart {
  readonly group: FoundGroup;
  readonly list: readonly Findable[];
}

/** One with a day: what comes next is shown before what is over. */
type Dated = Findable & { readonly day: string };

/** What only the server knows. */
interface Read {
  readonly requests: readonly ReservationRequest[];
  readonly bookings: readonly SiteBooking[];
  readonly signups: readonly OpenDaySignup[];
  readonly films: readonly Screening[];
  readonly camps: readonly Camp[];
  readonly campers: readonly CampBooking[];
  readonly courses: readonly Course[];
  readonly dates: readonly CourseSession[];
  readonly pupils: readonly CourseRequest[];
}

const NOTHING: Read = {
  requests: [],
  bookings: [],
  signups: [],
  films: [],
  camps: [],
  campers: [],
  courses: [],
  dates: [],
  pupils: [],
};

/** Found by a word inside, not by its name: after everything else. */
const BY_A_WORD = 10;

/**
 * One search over the whole app (ADR-0052): who booked, by name, code or
 * phone; films, camps, courses and events; every page and the website's own parts;
 * guides and materials; the elements and palms. It only holds what this
 * person may open, and each answer opens the thing itself.
 */
@Injectable({ providedIn: 'root' })
export class QuickSearch {
  private readonly session = inject(ParkSession);
  private readonly site = inject(SITE_ADMIN);
  private readonly park = inject(PARK_REMOTE);
  private readonly campRemote = inject(CAMP_REMOTE);
  private readonly courseRemote = inject(COURSE_REMOTE);
  private readonly calendar = inject(CalendarStore);
  private readonly build = inject(BuildStore);
  private readonly web = inject(WebsiteI18n);
  private readonly camping = inject(CampsI18n);
  private readonly teaching = inject(CoursesI18n);
  private readonly help = inject(PageHelp);
  readonly i18n = this.web.build;
  readonly t = computed(() => SEARCH_COPY[this.i18n.lang()]);

  readonly query = signal('');
  readonly reading = signal(false);
  /** Why the bookings aren't in it; null when they are. */
  readonly missing = signal<'offline' | 'failed' | null>(null);
  private readonly read = signal<Read>(NOTHING);

  readonly found = computed<readonly FoundPart[]>(() => {
    const q = this.query();
    if (!q.trim()) return [];
    const named = (group: FoundGroup, all: readonly Findable[]) => {
      const hits = searchIn(q, all, (x) => x.by);
      return {
        group,
        score: hits[0]?.score ?? 0,
        list: hits.map((h) => h.thing),
      };
    };
    // The kind with the best answer first: a page's name typed whole comes
    // before the visitors whose name only looks like it.
    return [
      named('people', this.people()),
      named('planned', this.planned()),
      named('pages', this.pages()),
      this.guides(q),
      named('site', this.onSite()),
    ]
      .filter((p) => p.list.length > 0)
      .sort((a, b) => b.score - a.score);
  });

  /** Before anything is typed: the pages of every day. */
  readonly start = computed<readonly Findable[]>(() =>
    PAGES.filter(
      (p) => (p.group === 'every-day' || p.key === 'home') && this.may(p),
    ).map((p) => this.pageFound(p)),
  );

  /** Reads what the server holds; what was read before stays meanwhile. */
  async load(): Promise<void> {
    if (this.reading()) return;
    this.reading.set(true);
    this.missing.set(null);
    const books = this.session.can('bookings.manage');
    const nights = this.session.can('screenings.manage');
    const camps = this.session.can('camps.manage');
    const teaches = this.session.can('courses.manage');
    const known = this.read();
    // Only what they may see is asked for. One that fails leaves the
    // others, and what was known of it stays.
    const ask = async <T>(
      may: boolean,
      work: () => Promise<readonly T[]>,
      before: readonly T[],
    ): Promise<readonly T[]> => {
      if (!may) return [];
      try {
        return await work();
      } catch (error) {
        this.missing.set(
          remoteErrorKind(error) === 'offline' ? 'offline' : 'failed',
        );
        return before;
      }
    };
    const [
      requests,
      bookings,
      signups,
      films,
      campList,
      campers,
      courses,
      dates,
      pupils,
    ] = await Promise.all([
      ask(books, () => this.site.requests(), known.requests),
      ask(books, () => this.site.bookings(), known.bookings),
      ask(books, () => this.site.openDaySignups(), known.signups),
      ask(
        nights || books,
        () => this.park.screenings().then((log) => log.screenings),
        known.films,
      ),
      ask(camps, () => this.campRemote.camps(), known.camps),
      ask(camps, () => this.campRemote.bookings(), known.campers),
      ask(teaches, () => this.courseRemote.courses(), known.courses),
      ask(teaches, () => this.courseRemote.sessions(), known.dates),
      ask(teaches, () => this.courseRemote.requests(), known.pupils),
      books ? this.calendar.look() : null,
    ]);
    this.read.set({
      requests,
      bookings,
      signups,
      films,
      camps: campList,
      campers,
      courses,
      dates,
      pupils,
    });
    this.reading.set(false);
  }

  private may(p: NavItem): boolean {
    return !p.needs || this.session.can(p.needs);
  }

  // --------------------------------------------------------------- people --

  private readonly people = computed<readonly Findable[]>(() => {
    const { requests, bookings, signups, films, camps, campers } = this.read();
    const { courses, dates, pupils } = this.read();
    const r = this.web.t().requests;
    const film = new Map(films.map((f) => [f.id, f]));
    const camp = new Map(camps.map((c) => [c.id, c]));
    const filmPage = this.session.can('screenings.manage');
    const out: Dated[] = [];
    for (const q of requests) {
      out.push({
        key: `request:${q.id}`,
        day: q.day,
        icon: 'requests',
        title: q.name,
        detail: line(
          r.kinds[q.kind],
          this.camping.day(q.day),
          r.statuses[q.status],
        ),
        code: q.ref,
        link: ['/requests'],
        params: { view: 'requests', find: q.ref },
        by: { title: q.name, code: q.ref, phone: q.phone },
      });
    }
    for (const b of bookings) {
      const f = film.get(b.screeningId);
      const day = f ? screeningDay(f) : '';
      out.push({
        key: `ticket:${b.id}`,
        day,
        icon: 'screenings',
        title: b.name,
        detail: line(
          f?.title,
          day && this.camping.day(day),
          r.bookingStatuses[b.status],
        ),
        code: b.code,
        ...(filmPage && f
          ? { link: ['/screenings', f.id], params: { find: b.code } }
          : {
              link: ['/requests'],
              params: { view: 'bookings', find: b.code },
            }),
        by: { title: b.name, code: b.code, phone: b.phone },
      });
    }
    for (const b of campers) {
      const c = camp.get(b.campId);
      if (!c) continue;
      out.push({
        key: `camper:${b.id}`,
        day: c.startsOn,
        icon: 'camps',
        title: b.name,
        detail: line(
          c.title,
          this.camping.day(c.startsOn),
          this.camping.t().folk.statuses[b.status],
        ),
        code: b.ref,
        link: ['/camps', c.id],
        params: { find: b.ref },
        by: { title: b.name, code: b.ref, phone: b.phone },
      });
    }
    const taught = new Map(courses.map((c) => [c.id, c]));
    const date = new Map(dates.map((d) => [d.id, d]));
    for (const q of pupils) {
      const s = q.sessionId ? date.get(q.sessionId) : undefined;
      out.push({
        key: `pupil:${q.id}`,
        day: s?.startsOn ?? q.wishDay ?? '',
        icon: 'courses',
        title: q.organisation || q.name,
        detail: line(
          this.teaching.name(taught.get(q.courseId)),
          s && this.camping.day(s.startsOn),
          this.teaching.t().folk.statuses[q.status],
        ),
        code: q.ref,
        link: s ? ['/courses', s.id] : ['/courses'],
        params: { find: q.ref },
        by: {
          title: line(q.organisation, q.name),
          code: q.ref,
          phone: q.phone,
        },
      });
    }
    for (const s of signups) {
      out.push({
        key: `signup:${s.id}`,
        day: s.day,
        icon: 'requests',
        title: s.name,
        detail: line(
          r.tabOpenDay,
          this.camping.day(s.day),
          r.signupStatuses[s.status],
        ),
        code: s.ref,
        link: ['/requests'],
        params: { view: 'openday', find: s.ref },
        by: { title: s.name, code: s.ref, phone: s.phone },
      });
    }
    return soonest(out);
  });

  // -------------------------------------------------------------- planned --

  private readonly planned = computed<readonly Findable[]>(() => {
    const { films, camps, courses, dates } = this.read();
    const filmPage = this.session.can('screenings.manage');
    const out: Dated[] = [];
    for (const f of films) {
      const day = screeningDay(f);
      out.push({
        key: `film:${f.id}`,
        day,
        icon: 'screenings',
        title: f.title,
        detail: line(this.camping.day(day), this.i18n.app.time(f.startsAt)),
        ...(filmPage
          ? { link: ['/screenings', f.id] }
          : {
              link: ['/calendar'],
              params: { day, open: `film:${f.id}` },
            }),
        by: { title: f.title },
      });
    }
    for (const c of camps) {
      out.push({
        key: `camp:${c.id}`,
        day: c.startsOn,
        icon: 'camps',
        title: c.title,
        detail: this.camping.stay(c),
        link: ['/camps', c.id],
        by: { title: c.title },
      });
    }
    const taught = new Map(courses.map((c) => [c.id, c]));
    for (const d of dates) {
      const title = this.teaching.name(taught.get(d.courseId));
      out.push({
        key: `course-date:${d.id}`,
        day: d.startsOn,
        icon: 'courses',
        title,
        detail: line(this.teaching.when(d), d.place),
        link: ['/courses', d.id],
        by: { title, words: `${d.place} ${d.instructor}` },
      });
    }
    for (const e of this.calendar.all()) {
      if (e.type !== 'event') continue;
      out.push({
        key: `event:${e.id}`,
        day: e.from,
        icon: 'calendar',
        title: e.title,
        detail: line(this.camping.day(e.from), e.place),
        link: ['/calendar'],
        params: { day: e.from, open: `event:${e.id}` },
        by: { title: e.title, words: `${e.place} ${e.note}` },
      });
    }
    return soonest(out);
  });

  // ---------------------------------------------------------------- pages --

  private readonly pages = computed<readonly Findable[]>(() => {
    const areas = AREAS.filter((a) => a.key !== 'today').map((a) => {
      const words = this.i18n.t().areas[a.key];
      return {
        key: `area:${a.key}`,
        icon: a.icon,
        title: words.title,
        detail: words.lead,
        link: [a.path],
        by: { title: words.title },
      };
    });
    const pages = PAGES.filter((p) => this.may(p)).map((p) =>
      this.pageFound(p),
    );
    return [...pages, ...areas, ...this.insides()];
  });

  private pageFound(p: NavItem): Findable {
    const title = this.i18n.t().nav[p.key];
    const { line: about, steps } = this.help.t().pages[p.key];
    return {
      key: `page:${p.key}`,
      icon: p.icon,
      title,
      detail: about,
      link: [p.path],
      by: { title, words: [about, ...steps].join(' ') },
    };
  }

  /** The parts of the pages that have several. */
  private insides(): Findable[] {
    const out: Findable[] = [];
    if (this.session.can('site.manage')) {
      const { tabs, groups } = this.web.t();
      const page = pageOf('website');
      const name = this.i18n.t().nav.website;
      for (const g of TAB_GROUPS) {
        for (const tab of g.tabs) {
          out.push({
            key: `website:${tab}`,
            icon: page.icon,
            title: tabs[tab],
            detail: line(name, groups[g.id]),
            link: [page.path],
            params: { tab },
            by: { title: tabs[tab], words: `${name} ${groups[g.id]}` },
          });
        }
      }
    }
    if (this.session.can('camps.manage')) {
      const title = this.camping.t().tabs.site;
      const page = pageOf('camps');
      const name = this.i18n.t().nav.camps;
      out.push({
        key: 'camps:site',
        icon: page.icon,
        title,
        detail: name,
        link: [page.path],
        params: { tab: 'site' },
        by: { title, words: name },
      });
    }
    for (const c of this.read().courses) {
      const title = this.teaching.name(c);
      out.push({
        key: `course:${c.id}`,
        icon: 'courses',
        title,
        detail: this.i18n.t().nav.courses,
        link: ['/courses/course', c.id],
        by: { title },
      });
    }
    return out;
  }

  // ---------------------------------------------------- guides, materials --

  private guides(q: string): FoundPart & { readonly score: number } {
    const nav = this.i18n.t().nav;
    const steps = searchProcedures(q).map((p): Findable => {
      const kind = p.kind === 'safety' ? 'safety' : 'knots';
      const title = this.i18n.local(p.title);
      return {
        key: `guide:${p.id}`,
        icon: kind,
        title,
        detail: nav[kind],
        link: ['/guides/do', p.id],
        by: { title },
      };
    });
    const items = searchLibrary([...this.build.state().items.values()], q).map(
      (item): Findable => {
        const title = this.i18n.local(item.name);
        return {
          key: `item:${item.id}`,
          icon: 'library',
          title,
          detail: nav.library,
          link: ['/guides/library', item.id],
          by: { title },
        };
      },
    );
    const videos = searchIn(
      q,
      APP_VIDEOS.map((v): Findable => {
        const title = this.i18n.local(v.title);
        return {
          key: `video:${v.id}`,
          icon: 'howto',
          title,
          detail: nav.howto,
          link: ['/guides/howto', v.id],
          by: { title, words: this.i18n.local(v.lead) },
        };
      }),
      (x) => x.by,
    ).map((x) => x.thing);
    const all = [...steps, ...items, ...videos];
    const named = searchIn(q, all, (x) => x.by);
    const first = new Set(named.map((x) => x.thing));
    return {
      group: 'guides',
      score: named[0]?.score ?? BY_A_WORD,
      list: [...first, ...all.filter((x) => !first.has(x))],
    };
  }

  // ------------------------------------------------------------- the site --

  private readonly onSite = computed<readonly Findable[]>(() => {
    const { elements, palms } = this.build.state();
    const nav = this.i18n.t().nav;
    return [
      ...[...elements.values()].map((e): Findable => ({
        key: `element:${e.id}`,
        icon: 'elements',
        title: e.name || e.code,
        detail: nav.elements,
        code: e.code,
        link: ['/site/elements', e.id, 'file'],
        by: { title: e.name, code: e.code },
      })),
      ...[...palms.values()].map((p): Findable => ({
        key: `palm:${p.id}`,
        icon: 'palms',
        title: p.code,
        detail: nav.palms,
        link: ['/site/palms', p.id],
        by: { title: p.code, code: p.code },
      })),
    ];
  });
}

const line = (...parts: readonly (string | undefined)[]): string =>
  parts.filter(Boolean).join(' · ');

/** What comes next first, then what is over, the latest first. */
function soonest(list: readonly Dated[]): readonly Findable[] {
  const today = parkDay(new Date());
  const far = (x: Dated) => {
    if (!x.day) return Number.MAX_SAFE_INTEGER;
    const days = daysBetween(today, x.day);
    return days >= 0 ? days : 100_000 - days;
  };
  return list
    .map((x) => ({ x, at: far(x) }))
    .sort((a, b) => a.at - b.at)
    .map(({ x }) => x);
}
