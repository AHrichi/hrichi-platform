import {
  type CoursePerson,
  type CourseRequest,
  type CourseSession,
  type CourseFields,
  courseGuestProblems,
  courseName,
  courseProblems,
  courseSlug,
  datesFor,
  mayCertify,
  missingLangs,
  newSession,
  readNames,
  sessionClashes,
  sessionCounts,
  sessionEndsOn,
  sessionPhase,
  sessionProblems,
  sessionTodos,
  waitingForDate,
} from './courses';
import { type CalendarItem, canMove, flagsOf } from './calendar';
import { logAreaOf } from './team-log';
import {
  courseRequestInput,
  courseRequestProblems,
  type CourseRequestDraft,
  courseTotal,
  EMPTY_COURSE_BODY,
  linesOf,
  maxAsked,
  type PublicCourse,
  readCourseBody,
  readPublicCourses,
} from './site/courses';
import { readRequestState } from './site/reservations';
import { DEFAULT_SITE_CONTENT } from './site/default-content';
import {
  courseJsonLd,
  coursesJsonLd,
  indexedPaths,
  pathOf,
} from './site/site-seo';

const L = (fr = '', ar = '', en = '') => ({ fr, ar, en });
const TODAY = '2027-01-10';

const session = (over: Partial<CourseSession> = {}): CourseSession => ({
  id: 's1',
  courseId: 'c1',
  kind: 'open',
  startsOn: '2027-01-20',
  days: 2,
  startsAt: '09:00',
  endsAt: '12:00',
  capacity: 10,
  place: 'Salle',
  instructor: 'Test A',
  note: '',
  published: true,
  cancelled: false,
  ...over,
});

const request = (over: Partial<CourseRequest> = {}): CourseRequest => ({
  id: 'r1',
  ref: 'ABCDEFGH',
  courseId: 'c1',
  sessionId: 's1',
  who: 'person',
  organisation: '',
  name: 'Test',
  phone: '+21620123456',
  people: 1,
  wishDay: null,
  slot: 'any',
  note: '',
  lang: 'fr',
  source: 'online',
  status: 'confirmed',
  totalMillimes: 50_000,
  paidAt: null,
  staffNote: '',
  createdAt: '2027-01-01T10:00:00Z',
  ...over,
});

const person = (over: Partial<CoursePerson> = {}): CoursePerson => ({
  id: 'p1',
  requestId: 'r1',
  fullName: 'Test',
  came: null,
  certificateNo: null,
  certificateAt: null,
  ...over,
});

const fields = (over: Partial<CourseFields> = {}): CourseFields => ({
  title: L('Essai'),
  body: EMPTY_COURSE_BODY,
  personMillimes: null,
  groupMillimes: null,
  maxPeople: 12,
  certificate: false,
  teamNote: '',
  published: false,
  archived: false,
  ...over,
});

const shown = (over: Partial<PublicCourse> = {}): PublicCourse => ({
  id: 'c1',
  slug: 'essai',
  title: L('Essai'),
  body: EMPTY_COURSE_BODY,
  personMillimes: 50_000,
  groupMillimes: null,
  maxPeople: 12,
  certificate: true,
  sessions: [
    {
      id: 's1',
      startsOn: '2027-01-20',
      days: 1,
      startsAt: '09:00',
      endsAt: '12:00',
      place: '',
      placesLeft: 3,
    },
  ],
  ...over,
});

describe('a course', () => {
  it('is saved with a name, and shown only with the owner’s words', () => {
    expect(courseProblems(fields())).toEqual([]);
    expect(courseProblems(fields({ title: L(' ') }))).toEqual([
      'missing-title',
    ]);
    expect(courseProblems(fields({ published: true }))).toEqual([
      'nothing-to-read',
    ]);
    const body = { ...EMPTY_COURSE_BODY, about: L('', '', 'Text') };
    expect(courseProblems(fields({ published: true, body }))).toEqual([]);
    expect(
      courseProblems(fields({ maxPeople: 0, personMillimes: -1 })),
    ).toEqual(['bad-places', 'bad-price']);
  });

  it('says which languages visitors would read in another', () => {
    const body = { ...EMPTY_COURSE_BODY, summary: L('a', 'b', '') };
    expect(missingLangs({ title: L('a', '', 'c'), body })).toEqual([
      'ar',
      'en',
    ]);
  });

  it('gets an address of its own from its name', () => {
    expect(courseSlug(L('Premiers secours & sécurité'), [])).toBe(
      'premiers-secours-securite',
    );
    expect(courseSlug(L('Essai'), ['essai', 'essai-2'])).toBe('essai-3');
    // Arabic letters can't be in it.
    expect(courseSlug(L('', 'دورة'), [])).toBe('formation');
    expect(courseSlug(L('', 'دورة', 'Rescue'), [])).toBe('rescue');
    expect(courseSlug(L('x'.repeat(80)), [])).toHaveLength(50);
  });

  it('is named in the reader’s language, or in one it has', () => {
    expect(courseName(L('Essai', 'تجربة'), 'ar')).toBe('تجربة');
    expect(courseName(L('Essai'), 'en')).toBe('Essai');
  });

  it('reads what was stored, and nothing it doesn’t know', () => {
    expect(readCourseBody(null)).toEqual(EMPTY_COURSE_BODY);
    const read = readCourseBody({
      summary: { fr: 'a'.repeat(400) },
      durationMinutes: 90.5,
      minAge: 16,
      pictureUrl: 'http://x.test/a.jpg',
      secret: 'x',
    });
    expect(read.summary).toEqual(L('a'.repeat(300)));
    expect(read).toMatchObject({
      durationMinutes: null,
      minAge: 16,
      pictureUrl: null,
    });
    expect(read).not.toHaveProperty('secret');
  });
});

describe('what visitors get', () => {
  it('leaves out a course with no name and a date that doesn’t read', () => {
    const [course, ...rest] = readPublicCourses([
      {
        id: 'c1',
        slug: 'essai',
        title: { fr: 'Essai' },
        maxPeople: 8,
        personMillimes: 40_000,
        sessions: [
          {
            id: 'a',
            startsOn: '2027-02-31',
            startsAt: '09:00',
            endsAt: '10:00',
          },
          {
            id: 'b',
            startsOn: '2027-02-01',
            days: 2,
            startsAt: '09:00',
            endsAt: '10:00',
            placesLeft: 4,
          },
        ],
      },
      { id: 'c2', slug: 'vide', title: { fr: ' ' } },
      'nonsense',
    ]);
    expect(rest).toEqual([]);
    expect(course).toMatchObject({
      maxPeople: 8,
      groupMillimes: null,
      certificate: false,
      sessions: [{ id: 'b', days: 2, placesLeft: 4, place: '' }],
    });
    expect(readPublicCourses(null)).toEqual([]);
  });

  it('has one address for the courses, with the course in the query', () => {
    expect(pathOf('fr', 'courses')).toBe('/fr/formations');
    expect(pathOf('en', 'courses', 'essai')).toBe('/en/courses?c=essai');
  });

  it('is found by search engines from the first course on', () => {
    const [one] = readPublicCourses([
      {
        id: 'c1',
        slug: 'test-course',
        title: L('Test'),
        body: { summary: L('Une ligne') },
        personMillimes: 40_000,
        maxPeople: 8,
        sessions: [
          {
            id: 's1',
            startsOn: '2027-01-20',
            days: 2,
            startsAt: '09:00',
            endsAt: '12:00',
            place: '',
            placesLeft: 3,
          },
        ],
      },
    ]) as [PublicCourse];
    expect(indexedPaths(DEFAULT_SITE_CONTENT)).not.toContain('/fr/formations');
    expect(indexedPaths(DEFAULT_SITE_CONTENT, [one])).toContain(
      '/fr/formations',
    );
    const said = courseJsonLd(DEFAULT_SITE_CONTENT, one, 'en');
    expect(said).toMatchObject({
      '@type': 'Course',
      // Not translated: the words there are.
      name: 'Test',
      description: 'Une ligne',
      offers: { price: '40.000', priceCurrency: 'TND' },
      hasCourseInstance: [{ startDate: '2027-01-20', endDate: '2027-01-21' }],
    });
    // Nothing is said about a price or a date that isn't there.
    const bare = courseJsonLd(
      DEFAULT_SITE_CONTENT,
      { ...one, personMillimes: null, sessions: [] },
      'fr',
    );
    expect(Object.keys(bare)).not.toContain('offers');
    expect(Object.keys(bare)).not.toContain('hasCourseInstance');
    expect(coursesJsonLd([one], 'fr')).toMatchObject({
      itemListElement: [
        {
          position: 1,
          url: expect.stringMatching(/formations\?c=test-course$/),
        },
      ],
    });
  });

  it('reads a list line by line, dashes or not', () => {
    expect(linesOf('- Un\n\n• Deux\n  Trois ')).toEqual([
      'Un',
      'Deux',
      'Trois',
    ]);
  });
});

describe('asking for a course', () => {
  const draft = (
    over: Partial<CourseRequestDraft> = {},
  ): CourseRequestDraft => ({
    courseId: 'c1',
    sessionId: 's1',
    who: 'person',
    organisation: '',
    people: 1,
    day: '',
    slot: 'any',
    name: 'Test',
    phone: '20123456',
    note: '',
    consent: true,
    ...over,
  });

  it('takes a date with places, or no date at all', () => {
    expect(courseRequestProblems(draft(), shown(), TODAY)).toEqual([]);
    expect(
      courseRequestProblems(draft({ sessionId: null }), shown(), TODAY),
    ).toEqual([]);
    expect(
      courseRequestProblems(draft({ sessionId: 'gone' }), shown(), TODAY),
    ).toEqual(['no-session']);
    expect(courseRequestProblems(draft(), null, TODAY)).toContain('no-course');
  });

  it('asks a group for its name, and says every other thing to fix', () => {
    expect(
      courseRequestProblems(
        draft({ who: 'group', sessionId: null, people: 40 }),
        shown(),
        TODAY,
      ),
    ).toEqual(['missing-organisation']);
    expect(
      courseRequestProblems(
        draft({
          sessionId: null,
          people: 0,
          day: '2027-01-09',
          name: '',
          phone: 'x',
          consent: false,
        }),
        shown(),
        TODAY,
      ),
    ).toEqual([
      'bad-people',
      'bad-day',
      'missing-name',
      'bad-phone',
      'no-consent',
    ]);
  });

  it('never asks for more places than there are', () => {
    expect(maxAsked('person', null)).toBe(10);
    expect(maxAsked('group', null)).toBe(200);
    expect(maxAsked('group', { placesLeft: 3 })).toBe(3);
    expect(courseRequestProblems(draft({ people: 4 }), shown(), TODAY)).toEqual(
      ['too-many'],
    );
  });

  it('sends a wished day only without a date, and a group only its name', () => {
    expect(
      courseRequestInput(
        draft({ day: '2027-02-01', slot: 'morning', organisation: 'X' }),
        'fr',
      ),
    ).toMatchObject({
      session: 's1',
      day: null,
      slot: 'any',
      organisation: '',
      phone: '+21620123456',
    });
    expect(
      courseRequestInput(
        draft({ sessionId: null, day: '2027-02-01', slot: 'morning' }),
        'ar',
      ),
    ).toMatchObject({ session: null, day: '2027-02-01', slot: 'morning' });
  });

  it('prices each person, or a group that fits; null when not set', () => {
    const price = {
      personMillimes: 50_000,
      groupMillimes: 400_000,
      maxPeople: 12,
    };
    expect(courseTotal(price, 'person', 3)).toBe(150_000);
    expect(courseTotal(price, 'group', 12)).toBe(400_000);
    expect(courseTotal(price, 'group', 13)).toBe(650_000);
    expect(
      courseTotal({ ...price, personMillimes: null }, 'person', 1),
    ).toBeNull();
  });

  it('is followed by its reference, with or without a day', () => {
    const raw = {
      ref: 'ABCDEFGH',
      kind: 'course',
      title: { fr: 'Essai' },
      day: null,
      slot: 'any',
      time: null,
      dated: false,
      people: 2,
      status: 'new',
    };
    expect(readRequestState(raw)).toMatchObject({
      kind: 'course',
      day: null,
      dated: false,
      title: L('Essai'),
    });
    // Only a course may have no day.
    expect(readRequestState({ ...raw, kind: 'family' })).toBeNull();
  });
});

describe('a date', () => {
  it('ends on its last day, and is over the day after', () => {
    const s = session();
    expect(sessionEndsOn(s)).toBe('2027-01-21');
    expect(sessionPhase(s, '2027-01-19')).toBe('coming');
    expect(sessionPhase(s, '2027-01-21')).toBe('now');
    expect(sessionPhase(s, '2027-01-22')).toBe('past');
  });

  it('says what is wrong with it', () => {
    expect(sessionProblems(session(), TODAY)).toEqual([]);
    expect(
      sessionProblems(
        session({
          startsOn: '2027-02-31',
          days: 31,
          startsAt: '12:00',
          endsAt: '12:00',
          capacity: 0,
        }),
        TODAY,
      ),
    ).toEqual(['bad-day', 'bad-days', 'time-order', 'bad-places']);
    expect(sessionProblems(session({ startsOn: '2030-01-01' }), TODAY)).toEqual(
      ['too-far'],
    );
  });

  it('finds the same instructor or place at the same time', () => {
    const others = [
      session({ id: 'x', startsOn: '2027-01-21', instructor: ' test a ' }),
      session({ id: 'after', startsAt: '12:00', endsAt: '14:00' }),
      session({ id: 'off', cancelled: true }),
      session({ id: 'else', instructor: 'B', place: '' }),
      session({ id: 'day', startsOn: '2027-01-22' }),
    ];
    expect(
      sessionClashes(session(), others).map((c) => [c.session.id, c.on]),
    ).toEqual([['x', ['instructor', 'place']]]);
    // Nothing written is not the same nothing.
    expect(
      sessionClashes(session({ instructor: '', place: '' }), [
        session({ id: 'x', instructor: '', place: '' }),
      ]),
    ).toEqual([]);
  });

  it('starts from the last one, or from what a visitor asked', () => {
    const last = session({ days: 3, startsAt: '08:30', endsAt: '11:30' });
    expect(newSession({ maxPeople: 12 }, last, TODAY)).toMatchObject({
      kind: 'open',
      days: 3,
      startsAt: '08:30',
      capacity: 12,
      instructor: 'Test A',
      startsOn: '2027-01-24',
      published: true,
    });
    expect(
      newSession(
        { maxPeople: 12 },
        last,
        TODAY,
        request({
          who: 'group',
          people: 30,
          wishDay: '2027-03-01',
          slot: 'afternoon',
        }),
      ),
    ).toMatchObject({
      kind: 'group',
      startsOn: '2027-03-01',
      startsAt: '14:00',
      endsAt: '17:00',
      capacity: 30,
      published: false,
    });
  });
});

describe('who comes', () => {
  const requests = [
    request({ people: 3, paidAt: '2027-01-02T09:00:00Z' }),
    request({ id: 'r2', people: 2 }),
    request({ id: 'r3', status: 'new', people: 6 }),
    request({ id: 'r4', status: 'declined', people: 9 }),
    request({ id: 'r5', sessionId: null, status: 'new' }),
  ];
  const persons = [
    person({ came: true, certificateNo: 'ABCDEFGH' }),
    person({ id: 'p2', came: true }),
    person({ id: 'p3', requestId: 'r2', came: false }),
    person({ id: 'p4', requestId: 'r2' }),
    person({ id: 'p5', requestId: 'r3' }),
  ];

  it('counts places, money, names and certificates', () => {
    expect(sessionCounts(session(), requests, persons)).toEqual({
      people: 11,
      placesLeft: -1,
      toAnswer: 1,
      unpaid: 1,
      unpaidMillimes: 50_000,
      paidMillimes: 50_000,
      unnamed: 1,
      unmarked: 1,
      came: 2,
      certificates: 1,
      toCertify: 1,
    });
  });

  it('says what is left to do, when it is time to', () => {
    const kinds = (today: string, over: Partial<CourseSession> = {}) =>
      sessionTodos(
        session({ instructor: '', ...over }),
        { certificate: true },
        requests,
        persons,
        today,
      ).map((t) => t.kind);
    expect(kinds(TODAY)).toEqual(['answer', 'over', 'instructor']);
    expect(kinds('2027-01-15')).toContain('names');
    // On the last day, the attendance and the certificates; not before.
    expect(kinds('2027-01-20')).not.toContain('attendance');
    expect(kinds('2027-01-21')).toEqual([
      'answer',
      'instructor',
      'names',
      'attendance',
      'certificates',
    ]);
    expect(kinds(TODAY, { cancelled: true })).toEqual([]);
  });

  it('gives certificates from the last day, for a course that has them', () => {
    const s = session();
    expect(mayCertify(s, { certificate: true }, '2027-01-20')).toBe(false);
    expect(mayCertify(s, { certificate: true }, '2027-01-21')).toBe(true);
    expect(mayCertify(s, { certificate: false }, '2027-01-22')).toBe(false);
    expect(
      mayCertify(
        session({ cancelled: true }),
        { certificate: true },
        '2027-02-01',
      ),
    ).toBe(false);
  });

  it('keeps whoever waits for a date, also when theirs is called off', () => {
    expect(waitingForDate(requests, [session()]).map((r) => r.id)).toEqual([
      'r5',
    ]);
    expect(
      waitingForDate(requests, [session({ cancelled: true })]).map((r) => r.id),
    ).toEqual(['r1', 'r2', 'r3', 'r5']);
  });

  it('offers the coming dates of the same course, the first first', () => {
    const all = [
      session({ id: 'b', startsOn: '2027-02-02' }),
      session({ id: 'a', startsOn: '2027-02-01' }),
      session({ id: 'past', startsOn: '2027-01-01' }),
      session({ id: 'other', courseId: 'c2' }),
      session({ id: 'off', cancelled: true }),
      session(),
    ];
    expect(datesFor(request(), all, TODAY).map((s) => s.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('reads pasted names, whatever is between them', () => {
    expect(
      readNames('1. Amira  Ben Ali\n2) Sami\n\n- sami\nرامي، ليلى; Zoé\tInès'),
    ).toEqual(['Amira Ben Ali', 'Sami', 'رامي', 'ليلى', 'Zoé', 'Inès']);
  });

  it('checks what the team writes down', () => {
    const guest = { ...request(), phone: '' };
    expect(courseGuestProblems(guest)).toEqual([]);
    expect(
      courseGuestProblems({
        ...guest,
        name: ' ',
        who: 'group',
        people: 0,
        phone: '12',
        wishDay: 'x',
      }),
    ).toEqual([
      'missing-name',
      'missing-organisation',
      'bad-people',
      'bad-phone',
      'bad-day',
    ]);
  });
});

describe('a course beside the rest', () => {
  const item: CalendarItem = {
    type: 'course',
    id: 's1',
    title: 'Essai',
    from: '2027-01-20',
    to: '2027-01-21',
    at: '09:00',
    until: '12:00',
    people: 11,
    cancelled: false,
    capacity: 10,
    group: false,
    published: true,
    place: '',
    instructor: '',
    toAnswer: 1,
  };

  it('is flagged on the calendar like a camp, and moves until it begins', () => {
    const open = { week: [], exceptions: [] };
    expect(flagsOf(item, open, TODAY)).toEqual(['answer', 'over']);
    expect(canMove(item, TODAY)).toBe(true);
    expect(canMove(item, '2027-01-21')).toBe(false);
  });

  it('is in the action log', () => {
    expect(logAreaOf('course')).toBe('plans');
    expect(logAreaOf('course_person')).toBe('visitors');
  });
});
