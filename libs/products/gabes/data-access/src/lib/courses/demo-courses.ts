import {
  addDays,
  type Course,
  type CourseFields,
  type CourseGuest,
  type CoursePerson,
  type CourseRequest,
  type CourseSession,
  type CourseSessionFields,
  mayCertify,
  parkDay,
  waitingForDate,
} from '@ah/products/gabes/domain';
import {
  courseTotal,
  DEFAULT_SITE_CONTENT,
  EMPTY_COURSE_BODY,
  TICKET_ALPHABET,
} from '@ah/products/gabes/domain/site';
import { RemoteError } from '../remote-error';
import type {
  CoursePersonChange,
  CourseRemote,
  CourseRequestChange,
  ParkBrand,
} from './course-remote';

/**
 * The demo park's courses, in this tab only. DEMO PLACEHOLDERS: made-up
 * names, dates and prices, so every page has something to show. The texts
 * say what the owner writes there and teach nothing: what a safety or a
 * first aid course holds comes from whoever is qualified to give it.
 */
export const DEMO_COURSES: readonly Course[] = [
  {
    id: 'demo-course-1',
    slug: 'demo-premiers-secours',
    title: {
      fr: 'Démo · Premiers secours',
      ar: 'تجربة · الإسعافات الأولية',
      en: 'Demo · First aid',
    },
    body: {
      ...EMPTY_COURSE_BODY,
      summary: {
        fr: 'Texte de démonstration : le parc écrit ici une ou deux phrases sur la formation.',
        ar: 'نصّ تجريبي: يكتب المنتزه هنا جملة أو جملتين عن الدورة.',
        en: 'Demo text: the park writes a sentence or two about the course here.',
      },
      about: {
        fr: 'Texte de démonstration. Le programme vient de la personne qualifiée qui donne la formation.',
        ar: 'نصّ تجريبي. يأتي البرنامج من الشخص المؤهّل الذي يقدّم الدورة.',
        en: 'Demo text. The programme comes from the qualified person who gives the course.',
      },
      learn: {
        fr: 'Premier point, écrit par le parc\nDeuxième point, écrit par le parc',
        ar: 'النقطة الأولى، يكتبها المنتزه\nالنقطة الثانية، يكتبها المنتزه',
        en: 'First point, written by the park\nSecond point, written by the park',
      },
      durationMinutes: 180,
    },
    personMillimes: 40_000,
    groupMillimes: 350_000,
    maxPeople: 12,
    certificate: true,
    teamNote: '',
    published: true,
    archived: false,
    position: 1,
  },
  {
    id: 'demo-course-2',
    slug: 'demo-travail-en-hauteur',
    title: {
      fr: 'Démo · Travail en hauteur',
      ar: 'تجربة · العمل على ارتفاع',
      en: 'Demo · Working at height',
    },
    body: {
      ...EMPTY_COURSE_BODY,
      summary: {
        fr: 'Texte de démonstration, à remplacer par celui du parc.',
        ar: 'نصّ تجريبي، يُستبدل بنصّ المنتزه.',
        en: 'Demo text, to be replaced by the park’s own.',
      },
    },
    personMillimes: null,
    groupMillimes: null,
    maxPeople: 8,
    certificate: true,
    teamNote: '',
    published: true,
    archived: false,
    position: 2,
  },
  {
    id: 'demo-course-3',
    slug: 'demo-securite',
    title: { fr: 'Démo · Sécurité', ar: '', en: '' },
    body: EMPTY_COURSE_BODY,
    personMillimes: null,
    groupMillimes: null,
    maxPeople: 15,
    certificate: false,
    teamNote: 'Démo · Le texte reste à écrire.',
    published: false,
    archived: false,
    position: 3,
  },
];

export function demoSessions(now: Date): readonly CourseSession[] {
  const today = parkDay(now);
  const session = (
    id: string,
    days: number,
    over: Partial<CourseSession>,
  ): CourseSession => ({
    id,
    courseId: 'demo-course-1',
    kind: 'open',
    startsOn: addDays(today, days),
    days: 1,
    startsAt: '09:00',
    endsAt: '12:00',
    capacity: 12,
    place: 'Démo · Salle',
    instructor: 'Démo · Formateur',
    note: '',
    published: true,
    cancelled: false,
    ...over,
  });
  return [
    session('demo-session-0', -3, {}),
    session('demo-session-1', 9, {}),
    session('demo-session-2', 16, {
      courseId: 'demo-course-2',
      days: 2,
      endsAt: '16:00',
      capacity: 8,
      instructor: '',
    }),
    session('demo-session-3', 23, { capacity: 10 }),
    session('demo-session-4', 30, { kind: 'group', published: false }),
  ];
}

const request = (
  id: string,
  sessionId: string | null,
  name: string,
  people: number,
  over: Partial<CourseRequest> = {},
): CourseRequest => ({
  id,
  ref: `DEMF${id.replace(/\D/g, '').padStart(2, '2')}XY`.slice(0, 8),
  courseId: 'demo-course-1',
  sessionId,
  who: 'person',
  organisation: '',
  name,
  phone: '+21620000000',
  people,
  wishDay: null,
  slot: 'any',
  note: '',
  lang: 'fr',
  source: 'online',
  status: 'confirmed',
  totalMillimes: null,
  paidAt: null,
  staffNote: '',
  createdAt: '2026-12-20T10:00:00Z',
  ...over,
});

const code = () =>
  Array.from(
    { length: 8 },
    () => TICKET_ALPHABET[Math.floor(Math.random() * TICKET_ALPHABET.length)],
  ).join('');

export class DemoCourses implements CourseRemote {
  private taught: readonly Course[] = DEMO_COURSES;
  private dates: readonly CourseSession[];
  private asked: readonly CourseRequest[];
  private people: readonly CoursePerson[] = [];
  private made = 0;

  constructor(private readonly now = () => new Date()) {
    const today = parkDay(now());
    this.dates = demoSessions(now());
    this.asked = [
      request('r7', null, 'Démo · Mouna', 14, {
        who: 'group',
        organisation: 'Démo · Association',
        status: 'new',
        wishDay: addDays(today, 20),
        slot: 'afternoon',
        note: 'Nous sommes 14 bénévoles.',
      }),
      request('r8', null, 'Démo · Karim', 1, {
        courseId: 'demo-course-2',
        status: 'new',
        lang: 'ar',
      }),
      request('r3', 'demo-session-1', 'Démo · Amel', 2, {
        paidAt: '2026-12-21T09:00:00Z',
      }),
      request('r4', 'demo-session-1', 'Démo · Yassine', 1),
      request('r5', 'demo-session-1', 'Démo · Rim', 1, {
        status: 'new',
        lang: 'ar',
        note: 'Une attestation est-elle remise ?',
      }),
      request('r6', 'demo-session-4', 'Démo · Hôtel', 10, {
        who: 'group',
        organisation: 'Démo · Hôtel',
        source: 'team',
        phone: null,
      }),
      request('r2', 'demo-session-0', 'Démo · Sami', 1),
      request('r9', 'demo-session-0', 'Démo · Leïla', 2),
    ].map((r) => this.priced(r));
    const name = (requestId: string, fullName: string, came: boolean | null) =>
      ({
        id: `demo-person-${++this.made}`,
        requestId,
        fullName,
        came,
        certificateNo: null,
        certificateAt: null,
      }) satisfies CoursePerson;
    this.people = [
      name('r2', 'Démo · Sami', true),
      name('r9', 'Démo · Leïla', true),
      name('r9', 'Démo · Hedi', null),
      name('r3', 'Démo · Amel', null),
      name('r4', 'Démo · Yassine', null),
      name('r5', 'Démo · Rim', null),
      name('r8', 'Démo · Karim', null),
    ];
  }

  async courses(): Promise<readonly Course[]> {
    return [...this.taught].sort((a, b) => a.position - b.position);
  }

  async addCourse(slug: string, fields: CourseFields): Promise<string> {
    const id = `demo-course-new-${++this.made}`;
    this.taught = [...this.taught, { ...fields, id, slug, position: 0 }];
    return id;
  }

  async saveCourse(id: string, fields: CourseFields): Promise<void> {
    this.taught = this.taught.map((c) =>
      c.id === id
        ? { ...c, ...fields, published: fields.published && !fields.archived }
        : c,
    );
  }

  async order(ids: readonly string[]): Promise<void> {
    this.taught = this.taught.map((c) =>
      ids.includes(c.id) ? { ...c, position: ids.indexOf(c.id) + 1 } : c,
    );
  }

  async sessions(): Promise<readonly CourseSession[]> {
    return [...this.dates].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  }

  async addSession(
    courseId: string,
    fields: CourseSessionFields,
  ): Promise<string> {
    const id = `demo-session-new-${++this.made}`;
    this.dates = [...this.dates, { ...fields, id, courseId }];
    return id;
  }

  async saveSession(id: string, fields: CourseSessionFields): Promise<void> {
    this.dates = this.dates.map((s) => (s.id === id ? { ...s, ...fields } : s));
  }

  async requests(): Promise<readonly CourseRequest[]> {
    return this.asked;
  }

  async waiting(): Promise<number> {
    return waitingForDate(this.asked, this.dates).length;
  }

  async addRequest(courseId: string, guest: CourseGuest): Promise<string> {
    const id = `demo-request-new-${++this.made}`;
    this.asked = [
      this.priced(
        request(id, guest.sessionId, guest.name, guest.people, {
          ...guest,
          ref: code(),
          courseId,
          source: 'team',
          status: guest.sessionId ? 'confirmed' : 'new',
          createdAt: this.now().toISOString(),
        }),
      ),
      ...this.asked,
    ];
    if (guest.who === 'person') await this.addPersons(id, [guest.name]);
    return id;
  }

  async changeRequest(id: string, change: CourseRequestChange): Promise<void> {
    const old = this.asked.find((r) => r.id === id);
    if (!old) throw new RemoteError('rejected', 'not-allowed');
    const next: CourseRequest = { ...old, ...change };
    const mine = this.people.filter((p) => p.requestId === id);
    if (next.people < mine.length) this.refuse('more-names-than-people');
    if (next.status === 'confirmed' && !next.sessionId) {
      this.refuse('check constraint');
    }
    if (next.sessionId !== old.sessionId) {
      if (mine.some((p) => p.certificateNo)) this.refuse('has-certificates');
      this.people = this.people.map((p) =>
        p.requestId === id ? { ...p, came: null } : p,
      );
    }
    const reprice =
      (next.people !== old.people || next.who !== old.who) &&
      next.totalMillimes === old.totalMillimes;
    this.asked = this.asked.map((r) =>
      r.id === id ? (reprice ? this.priced(next) : next) : r,
    );
  }

  async planRequest(id: string, session: CourseSessionFields): Promise<string> {
    const asked = this.asked.find((r) => r.id === id);
    if (!asked || asked.status === 'declined') this.refuse('no-request');
    const made = await this.addSession((asked as CourseRequest).courseId, {
      ...session,
      published: session.kind === 'open' && session.published,
    });
    await this.changeRequest(id, { sessionId: made, status: 'confirmed' });
    return made;
  }

  async persons(
    sessionIds: readonly string[],
  ): Promise<readonly CoursePerson[]> {
    const on = new Set(
      this.asked
        .filter((r) => r.sessionId && sessionIds.includes(r.sessionId))
        .map((r) => r.id),
    );
    return this.people.filter((p) => on.has(p.requestId));
  }

  async addPersons(requestId: string, names: readonly string[]): Promise<void> {
    const places = this.asked.find((r) => r.id === requestId)?.people ?? 0;
    const there = this.people.filter((p) => p.requestId === requestId).length;
    if (there + names.length > places) this.refuse('more-names-than-people');
    this.people = [
      ...this.people,
      ...names.map((fullName) => ({
        id: `demo-person-${++this.made}`,
        requestId,
        fullName,
        came: null,
        certificateNo: null,
        certificateAt: null,
      })),
    ];
  }

  async changePersons(
    ids: readonly string[],
    change: CoursePersonChange,
  ): Promise<void> {
    this.people = this.people.map((p) => {
      if (!ids.includes(p.id)) return p;
      const next = { ...p, ...change };
      return next.came
        ? next
        : { ...next, certificateNo: null, certificateAt: null };
    });
  }

  async removePerson(id: string): Promise<void> {
    if (this.people.find((p) => p.id === id)?.certificateNo) {
      this.refuse('not-allowed');
    }
    this.people = this.people.filter((p) => p.id !== id);
  }

  async giveCertificates(sessionId: string): Promise<number> {
    const session = this.dates.find((s) => s.id === sessionId);
    const course = this.taught.find((c) => c.id === session?.courseId);
    if (!session || !course) return this.refuse('no-certificates');
    if (!mayCertify(session, course, parkDay(this.now()))) {
      this.refuse('no-certificates');
    }
    const yes = new Set(
      this.asked
        .filter((r) => r.sessionId === sessionId && r.status === 'confirmed')
        .map((r) => r.id),
    );
    let given = 0;
    this.people = this.people.map((p) => {
      if (!yes.has(p.requestId) || !p.came || p.certificateNo) return p;
      given++;
      return {
        ...p,
        certificateNo: code(),
        certificateAt: this.now().toISOString(),
      };
    });
    return given;
  }

  async brand(): Promise<ParkBrand> {
    return DEFAULT_SITE_CONTENT;
  }

  /** As the database prices a request. */
  private priced(r: CourseRequest): CourseRequest {
    const course = this.taught.find((c) => c.id === r.courseId);
    return course
      ? { ...r, totalMillimes: courseTotal(course, r.who, r.people) }
      : r;
  }

  private refuse(why: string): never {
    throw new RemoteError('rejected', why);
  }
}
