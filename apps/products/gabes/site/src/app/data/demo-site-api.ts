import {
  type CampBooked,
  type CampBookingInput,
  campTotal,
  type CinemaTicket,
  type CourseAsked,
  type CourseRequestInput,
  courseTotal,
  DEFAULT_CAMP_SETTINGS,
  DEFAULT_SITE_CONTENT,
  type OpenDaySignupInput,
  EMPTY_COURSE_BODY,
  EMPTY_PUBLIC_SITE,
  isTicketCode,
  peopleOf,
  type PublicCamp,
  type PublicCamping,
  type PublicCourse,
  type PublicCourseSession,
  type PublicScreening,
  type PublicSite,
  readPublicSite,
  type RequestState,
  type ReservationInput,
  selectionProblem,
  selectionTotal,
  TICKET_ALPHABET,
} from '@ah/products/gabes/domain/site';
import {
  type Booked,
  type BookSeats,
  type SignedUp,
  SiteError,
  type SiteApi,
} from './site-api';
import snapshot from '../../content/published.json';

/**
 * The demo build: no server. DEMO PLACEHOLDERS: made-up movie nights; the
 * seats and tickets a visitor books are kept in this browser only, so the
 * whole booking can be tried and recorded for the tour.
 */
interface DemoBooking extends CinemaTicket {
  readonly screeningId: string;
}

const KEY = 'gabes-site.demo-bookings';
const REQUESTS = 'gabes-site.demo-requests';
const PRESET = 'gabes-site.demo-published';
const CAMPERS = 'gabes-site.demo-campers';
const LEARNERS = 'gabes-site.demo-learners';

function demoScreenings(now: Date): PublicScreening[] {
  const at = (days: number) => {
    const d = new Date(now.getTime() + days * 86_400_000);
    d.setUTCHours(20, 0, 0, 0); // 21:00 in Gabès
    return d.toISOString();
  };
  const L = (fr: string, ar: string, en: string) => ({ fr, ar, en });
  return [
    {
      id: 'demo-night-1',
      title: 'Démo · Soirée sous les étoiles',
      startsAt: at(3),
      synopsis: L(
        'Une soirée de démonstration : le vrai programme est publié par l’équipe.',
        'سهرة تجريبية: ينشر الفريق البرنامج الحقيقي.',
        'A demo night: the team publishes the real programme.',
      ),
      posterUrl: null,
      trailer: null,
      seating: null,
      capacityLeft: 80,
      bookable: true,
      // Six hours to pay, so the demo shows the time to pay.
      payWithinHours: 6,
    },
    {
      id: 'demo-night-2',
      title: 'Démo · Nuit du film d’aventure',
      startsAt: at(10),
      synopsis: null,
      posterUrl: null,
      trailer: null,
      seating: null,
      capacityLeft: 80,
      bookable: true,
      payWithinHours: null,
    },
  ];
}

/** DEMO PLACEHOLDERS: a made-up camping site with two camps. */
function demoCamping(now: Date): PublicCamping {
  const on = (days: number) =>
    new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  const L = (fr: string, ar: string, en: string) => ({ fr, ar, en });
  const camp = (over: Partial<PublicCamp>): PublicCamp => ({
    id: '',
    title: '',
    startsOn: '',
    nights: 1,
    arrive: '17:00',
    leave: '11:00',
    story: null,
    posterUrl: null,
    adultMillimes: null,
    childMillimes: null,
    placesLeft: 0,
    bookable: true,
    ...over,
  });
  return {
    site: {
      ...DEFAULT_CAMP_SETTINGS,
      childUnder: 12,
      facilities: ['toilets', 'water', 'fire', 'lights', 'parking'],
      extras: [
        {
          id: 'sleeping-bag',
          name: L('Sac de couchage', 'كيس نوم', 'Sleeping bag'),
          priceMillimes: 8_000,
        },
      ],
    },
    camps: [
      camp({
        id: 'demo-camp-1',
        title: 'Démo · Nuit sous les palmiers',
        startsOn: on(4),
        nights: 2,
        story: L(
          'Un camp de démonstration : les vrais camps sont publiés par l’équipe.',
          'مخيّم تجريبي: ينشر الفريق المخيّمات الحقيقية.',
          'A demo camp: the team publishes the real ones.',
        ),
        adultMillimes: 90_000,
        childMillimes: 60_000,
        placesLeft: 10,
      }),
      camp({
        id: 'demo-camp-2',
        title: 'Démo · Camp du printemps',
        startsOn: on(18),
        placesLeft: 0,
      }),
    ],
  };
}

/**
 * DEMO PLACEHOLDERS: two made-up courses, one with dates and prices, one
 * where both are said on asking. They say they are a demo and nothing
 * about what is taught: the owner writes that.
 */
function demoCourses(now: Date): PublicCourse[] {
  const on = (days: number) =>
    new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  const L = (fr: string, ar: string, en: string) => ({ fr, ar, en });
  const summary = L(
    'Une formation de démonstration : les vrais textes sont écrits par l’équipe.',
    'دورة تجريبية: يكتب الفريق النصوص الحقيقية.',
    'A demo course: the team writes the real words.',
  );
  const session = (
    id: string,
    over: Partial<PublicCourseSession>,
  ): PublicCourseSession => ({
    id,
    startsOn: on(9),
    days: 1,
    startsAt: '09:00',
    endsAt: '12:00',
    place: 'Démo · Salle',
    placesLeft: 8,
    ...over,
  });
  return [
    {
      id: 'demo-course-1',
      slug: 'demo-premiers-secours',
      title: L(
        'Démo · Premiers secours',
        'تجربة · الإسعافات الأولية',
        'Demo · First aid',
      ),
      body: {
        ...EMPTY_COURSE_BODY,
        summary,
        about: L(
          'Ici, l’équipe présente la formation avec ses propres mots.',
          'هنا يقدّم الفريق الدورة بكلماته.',
          'Here the team presents the course in its own words.',
        ),
        learn: L(
          'Ce qu’on y apprend, une ligne par point\nÉcrit par la personne qui la donne',
          'ما يتعلّمه المشاركون، سطر لكل نقطة\nيكتبه من يقدّم الدورة',
          'What people learn, one line each\nWritten by whoever gives it',
        ),
        instructor: 'Démo · Formateur',
        durationMinutes: 180,
        minAge: 16,
      },
      personMillimes: 40_000,
      groupMillimes: 350_000,
      maxPeople: 12,
      certificate: true,
      sessions: [
        session('demo-session-1', { placesLeft: 8 }),
        session('demo-session-2', { startsOn: on(16), placesLeft: 0 }),
        session('demo-session-3', {
          startsOn: on(23),
          days: 2,
          endsAt: '16:00',
          placesLeft: 3,
        }),
      ],
    },
    {
      id: 'demo-course-2',
      slug: 'demo-travail-en-hauteur',
      title: L(
        'Démo · Travail en hauteur',
        'تجربة · العمل على ارتفاع',
        'Demo · Working at heights',
      ),
      body: { ...EMPTY_COURSE_BODY, summary },
      personMillimes: null,
      groupMillimes: null,
      maxPeople: 8,
      certificate: false,
      sessions: [],
    },
  ];
}

export class DemoSiteApi implements SiteApi {
  private readonly started = new Date();

  async publicSite(): Promise<PublicSite | null> {
    const base = this.preset() ?? EMPTY_PUBLIC_SITE;
    return {
      ...base,
      screenings: this.nights().map((s) => ({
        ...s,
        capacityLeft:
          s.capacityLeft -
          this.bookings(s.id).reduce((n, b) => n + b.people, 0),
      })),
      camping: base.camping ?? this.camping(),
      courses: base.courses.length ? base.courses : this.courses(),
    };
  }

  /** The nights "published" in this browser, else the demo's two. */
  private nights(): readonly PublicScreening[] {
    const set = this.preset()?.screenings ?? [];
    return set.length ? set : demoScreenings(this.started);
  }

  /**
   * What the owner "published", set by a tour or an end-to-end test in
   * this browser (an open day, offers): the demo build has no server to
   * publish to. Read as a real answer is, so a bad one changes nothing.
   */
  private preset(): PublicSite | null {
    try {
      const raw = globalThis.localStorage?.getItem(PRESET);
      return raw ? readPublicSite(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  async takenSeats(screeningId: string): Promise<string[]> {
    // A few taken already, so the plan looks like a real night.
    const seeded = [
      'chairs:B4',
      'chairs:B5',
      'chairs:C7',
      'chairs:A3',
      'chairs:E9',
    ];
    return [...seeded, ...this.bookings(screeningId).flatMap((b) => b.seats)];
  }

  async bookSeats(b: BookSeats): Promise<Booked> {
    const show = this.nights().find((s) => s.id === b.screeningId);
    if (!show) throw new SiteError('closed');
    const plan =
      show.seating ?? (this.preset()?.content ?? DEFAULT_SITE_CONTENT).cinema;
    const taken = new Set(await this.takenSeats(b.screeningId));
    const left =
      (await this.publicSite())?.screenings.find((s) => s.id === show.id)
        ?.capacityLeft ?? 0;
    const problem = selectionProblem(plan, taken, b.seats, left);
    if (problem === 'taken') throw new SiteError('taken');
    if (problem === 'over-capacity') throw new SiteError('full');
    if (problem) throw new SiteError('bad');
    const code = Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (n) => TICKET_ALPHABET[n % TICKET_ALPHABET.length],
    ).join('');
    const payBy = show.payWithinHours
      ? new Date(
          Math.min(
            Date.now() + show.payWithinHours * 3_600_000,
            Date.parse(show.startsAt),
          ),
        ).toISOString()
      : null;
    const booking: DemoBooking = {
      code,
      screeningId: show.id,
      screeningTitle: show.title,
      startsAt: show.startsAt,
      seats: [...b.seats],
      people: peopleOf(plan, b.seats),
      totalMillimes: selectionTotal(plan, b.seats),
      name: b.name,
      status: 'booked',
      payBy,
      paid: false,
    };
    this.save([...this.all(), booking]);
    return {
      code,
      people: booking.people,
      totalMillimes: booking.totalMillimes,
      payBy,
    };
  }

  /** The demo's camps, less the places booked in this browser. */
  private camping(): PublicCamping {
    const demo = demoCamping(this.started);
    const taken = this.counts(CAMPERS);
    return {
      ...demo,
      camps: demo.camps.map((c) => ({
        ...c,
        placesLeft: Math.max(0, c.placesLeft - (taken[c.id] ?? 0)),
      })),
    };
  }

  /** Places taken in this browser, by camp or by course date. */
  private counts(key: string): Record<string, number> {
    try {
      return JSON.parse(
        globalThis.localStorage?.getItem(key) ?? '{}',
      ) as Record<string, number>;
    } catch {
      return {};
    }
  }

  async bookCamp(input: CampBookingInput): Promise<CampBooked> {
    const camping = this.preset()?.camping ?? this.camping();
    const camp = camping.camps.find((c) => c.id === input.camp);
    const people = input.adults + input.children;
    if (!camp?.bookable) throw new SiteError('closed');
    if (people > camp.placesLeft) throw new SiteError('full');
    const ref = Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (n) => TICKET_ALPHABET[n % TICKET_ALPHABET.length],
    ).join('');
    const state: RequestState = {
      ref,
      kind: 'camp',
      day: camp.startsOn,
      slot: 'any',
      people,
      status: 'new',
    };
    try {
      const taken = this.counts(CAMPERS);
      globalThis.localStorage?.setItem(
        CAMPERS,
        JSON.stringify({
          ...taken,
          [camp.id]: (taken[camp.id] ?? 0) + people,
        }),
      );
      globalThis.localStorage?.setItem(
        REQUESTS,
        JSON.stringify([...this.requests(), state]),
      );
    } catch {
      // Not kept: the reference still shows now.
    }
    return {
      ref,
      people,
      totalMillimes: campTotal(camp, camping.site.extras, input),
    };
  }

  /** The demo's courses, less the places asked for in this browser. */
  private courses(): PublicCourse[] {
    const taken = this.counts(LEARNERS);
    return demoCourses(this.started).map((c) => ({
      ...c,
      sessions: c.sessions.map((s) => ({
        ...s,
        placesLeft: Math.max(0, s.placesLeft - (taken[s.id] ?? 0)),
      })),
    }));
  }

  async requestCourse(input: CourseRequestInput): Promise<CourseAsked> {
    const preset = this.preset()?.courses ?? [];
    const course = (preset.length ? preset : this.courses()).find(
      (c) => c.id === input.course,
    );
    const session =
      course?.sessions.find((s) => s.id === input.session) ?? null;
    if (!course || (input.session && !session)) throw new SiteError('closed');
    if (session && input.people > session.placesLeft) {
      throw new SiteError('full');
    }
    const ref = Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (n) => TICKET_ALPHABET[n % TICKET_ALPHABET.length],
    ).join('');
    const state: RequestState = {
      ref,
      kind: 'course',
      title: course.title,
      day: session?.startsOn ?? input.day,
      dated: session !== null,
      slot: input.slot,
      time: session?.startsAt ?? null,
      people: input.people,
      status: 'new',
    };
    try {
      if (session) {
        const taken = this.counts(LEARNERS);
        globalThis.localStorage?.setItem(
          LEARNERS,
          JSON.stringify({
            ...taken,
            [session.id]: (taken[session.id] ?? 0) + input.people,
          }),
        );
      }
      globalThis.localStorage?.setItem(
        REQUESTS,
        JSON.stringify([...this.requests(), state]),
      );
    } catch {
      // Not kept: the reference still shows now.
    }
    return {
      ref,
      people: input.people,
      totalMillimes: courseTotal(course, input.who, input.people),
    };
  }

  /** Kept in this browser, so the check page can find it (as `new`). */
  async requestReservation(input: ReservationInput): Promise<string> {
    const ref = Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (n) => TICKET_ALPHABET[n % TICKET_ALPHABET.length],
    ).join('');
    const state: RequestState = {
      ref,
      kind: input.kind,
      day: input.day,
      slot: input.slot,
      people: input.people,
      status: 'new',
    };
    try {
      globalThis.localStorage?.setItem(
        REQUESTS,
        JSON.stringify([...this.requests(), state]),
      );
    } catch {
      // Not kept: the reference still shows now.
    }
    return ref;
  }

  async requestStatus(ref: string): Promise<RequestState | null> {
    return this.requests().find((r) => r.ref === ref) ?? null;
  }

  /** Kept as a request the check page finds, as confirmed. */
  /** The demo checks no puzzle (ADR-0048). */
  prepareForm(): void {
    // Nothing to solve.
  }

  async signUpOpenDay(input: OpenDaySignupInput): Promise<SignedUp> {
    // The open day the build has, else one three weeks on.
    const day =
      this.preset()?.content.openDay.day ||
      readPublicSite(snapshot).content.openDay.day ||
      new Date(this.started.getTime() + 20 * 86_400_000)
        .toISOString()
        .slice(0, 10);
    const ref = Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (n) => TICKET_ALPHABET[n % TICKET_ALPHABET.length],
    ).join('');
    const state: RequestState = {
      ref,
      kind: 'open-day',
      day,
      slot: 'any',
      people: input.people,
      status: 'confirmed',
    };
    try {
      globalThis.localStorage?.setItem(
        REQUESTS,
        JSON.stringify([...this.requests(), state]),
      );
    } catch {
      // Not kept: the reference still shows now.
    }
    return { ref, day, people: input.people };
  }

  private requests(): RequestState[] {
    try {
      const raw = globalThis.localStorage?.getItem(REQUESTS);
      return raw ? (JSON.parse(raw) as RequestState[]) : [];
    } catch {
      return [];
    }
  }

  async ticket(code: string): Promise<CinemaTicket | null> {
    if (!isTicketCode(code)) return null;
    const found = this.all().find((b) => b.code === code);
    if (!found) return null;
    return {
      code: found.code,
      screeningTitle: found.screeningTitle,
      startsAt: found.startsAt,
      seats: found.seats,
      people: found.people,
      totalMillimes: found.totalMillimes,
      name: found.name,
      status: found.status,
      payBy: found.payBy ?? null,
      paid: found.paid ?? false,
    };
  }

  private bookings(screeningId: string): DemoBooking[] {
    return this.all().filter((b) => b.screeningId === screeningId);
  }

  private all(): DemoBooking[] {
    try {
      const raw = globalThis.localStorage?.getItem(KEY);
      return raw ? (JSON.parse(raw) as DemoBooking[]) : [];
    } catch {
      return [];
    }
  }

  private save(list: DemoBooking[]): void {
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(list));
    } catch {
      // Not kept: the ticket still shows now.
    }
  }
}
