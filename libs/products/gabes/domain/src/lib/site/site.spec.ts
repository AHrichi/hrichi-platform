import { describe, expect, it } from 'vitest';
import {
  activeSeason,
  contentProblems,
  DEFAULT_CINEMA_PLAN,
  DEFAULT_SITE_CONTENT,
  findSeat,
  indexedPaths,
  isTicketCode,
  normalizePhone,
  parkJsonLd,
  pathOf,
  peopleOf,
  perRowOf,
  planCapacity,
  planProblems,
  planSeats,
  readPlan,
  type SeatingPlan,
  seatsOf,
  splitRow,
  MOTIFS,
  readSiteContent,
  offerActivities,
  readRequestState,
  youtubeId,
  trailerOf,
  freeChairs,
  chairLabel,
  qrPath,
  seatsLabel,
  readPublicSite,
  cleanReference,
  SEASON_IDS,
  SEASONS,
  reservationProblems,
  seasonGreeting,
  seasonWindowProblem,
  selectionProblem,
  nightPlacesLeft,
  selectionTotal,
  suggestedWindows,
  visibleSections,
  shownSections,
  pageSections,
  sectionFromTemplate,
  SECTION_TEMPLATES,
  newCustomId,
  isCustomId,
  styleOf,
  type SectionSetting,
  whatsAppLink,
  type ReservationDraft,
  type SiteTheme,
} from '../../site';

const theme = (over: Partial<SiteTheme> = {}): SiteTheme => ({
  mode: 'auto',
  fixed: 'none',
  windows: suggestedWindows(2027),
  greetings: {},
  heroImages: {},
  particles: 'light',
  motifs: true,
  ...over,
});

describe('seasons', () => {
  it('follows the dates in auto mode, the shorter window first', () => {
    const t = theme();
    expect(activeSeason(t, '2027-01-01')).toBe('new-year');
    expect(activeSeason(t, '2026-12-25')).toBe('christmas');
    expect(activeSeason(t, '2026-12-31')).toBe('new-year');
    expect(activeSeason(t, '2027-02-20')).toBe('ramadan');
    expect(activeSeason(t, '2027-03-10')).toBe('eid-al-fitr');
    // Mawlid falls inside summer: the shorter window wins.
    expect(activeSeason(t, '2027-08-14')).toBe('mawlid');
    expect(activeSeason(t, '2027-07-01')).toBe('summer');
    expect(activeSeason(t, '2027-10-01')).toBe('none');
  });

  it('gives every season three drawings that exist, and its particles', () => {
    for (const id of SEASON_IDS) {
      const look = SEASONS[id];
      expect(look.motifs).toHaveLength(3);
      for (const m of look.motifs) expect(MOTIFS[m]?.length).toBeGreaterThan(0);
      expect(look.particles).toBeTruthy();
    }
    expect(SEASONS.christmas.particles).toBe('snow');
    expect(SEASONS.ramadan.motifs[0]).toBe('lantern');
    expect(SEASONS.mawlid.motifs[0]).toBe('assida');
  });

  it('draws every motif on the 24 grid', () => {
    for (const strokes of Object.values(MOTIFS))
      for (const st of strokes) {
        const numbers = st.d.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
        expect(numbers.length).toBeGreaterThan(1);
        expect(st.d.startsWith('M')).toBe(true);
      }
  });

  it('keeps the fixed one whatever the day', () => {
    expect(
      activeSeason(theme({ mode: 'fixed', fixed: 'ramadan' }), '2027-07-01'),
    ).toBe('ramadan');
  });

  it('prefers the owner’s greeting', () => {
    const t = theme({
      greetings: { ramadan: { ar: 'مرحبا', fr: 'Salut', en: '' } },
    });
    expect(seasonGreeting(t, 'ramadan', 'fr')).toBe('Salut');
    expect(seasonGreeting(t, 'ramadan', 'en')).toBe('Ramadan Kareem');
  });

  it('refuses a backwards, a too long or a broken window', () => {
    expect(
      seasonWindowProblem({
        season: 'summer',
        from: '2027-09-01',
        to: '2027-06-01',
      }),
    ).toBe('backwards');
    expect(
      seasonWindowProblem({
        season: 'summer',
        from: '2027-01-01',
        to: '2027-12-01',
      }),
    ).toBe('too-long');
    expect(
      seasonWindowProblem({
        season: 'summer',
        from: '2027-02-30',
        to: '2027-03-01',
      }),
    ).toBe('bad-date');
    for (const w of suggestedWindows(2027))
      expect(seasonWindowProblem(w)).toBeNull();
  });
});

describe('cinema seats', () => {
  const base = DEFAULT_CINEMA_PLAN.zones[0]!;
  /** Deckchairs in two blocks of six (seats 1 to 12), daybeds for two. */
  const plan: SeatingPlan = {
    zones: [
      { ...base, id: 'deck', rows: 4, blocks: [6, 6], aisle: 1 },
      { ...base, id: 'vip', kind: 'daybed', rows: 1, blocks: [6], seatsPer: 2 },
    ],
  };

  it('starts from the park’s 50 chairs: 5 rows of 5 + 5', () => {
    expect(planSeats(DEFAULT_CINEMA_PLAN)).toBe(50);
    expect(DEFAULT_CINEMA_PLAN.zones[0]?.blocks).toEqual([5, 5]);
    expect(planProblems(DEFAULT_CINEMA_PLAN)).toEqual([]);
  });

  it('numbers seats across the blocks and cuts a row at the aisle', () => {
    const deck = plan.zones[0]!;
    expect(perRowOf(deck)).toBe(12);
    expect(findSeat(plan, 'deck:A12')).not.toBeNull();
    expect(findSeat(plan, 'deck:A13')).toBeNull();
    const row = seatsOf(deck).filter((x) => x.row === 0);
    const [left, right] = splitRow(deck, row);
    expect(left?.map((x) => x.id)).toEqual(
      ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'].map((x) => `deck:${x}`),
    );
    expect(right?.[0]?.id).toBe('deck:A7');
    expect(splitRow({ blocks: [4, 5] }, [1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, 8, 9],
    ]);
  });

  it('refuses blocks and aisles it cannot draw', () => {
    const z = plan.zones[0]!;
    const bad = (over: object) =>
      planProblems({ zones: [{ ...z, ...over }] as SeatingPlan['zones'] });
    expect(bad({ blocks: [] })).toContain('bad-size');
    expect(bad({ blocks: [5, 0] })).toContain('bad-size');
    expect(bad({ blocks: [4, 4, 4, 4, 4] })).toContain('bad-size');
    expect(bad({ blocks: [13, 12] })).toContain('bad-size');
    expect(bad({ aisle: 5 })).toContain('bad-size');
    expect(bad({ aisle: -1 })).toContain('bad-size');
    expect(bad({ blocks: [4, 5], aisle: 0 })).toEqual([]);
  });

  it('reads a plan saved before blocks as one block', () => {
    const { blocks: _b, aisle: _a, ...old } = plan.zones[0]!;
    const read = readPlan({ zones: [{ ...old, perRow: 8 }] }, plan);
    expect(read.zones[0]?.blocks).toEqual([8]);
    expect(read.zones[0]?.aisle).toBe(1);
  });

  it('reads a seat only in its one spelling', () => {
    expect(findSeat(plan, 'deck:A1')?.zone.id).toBe('deck');
    expect(findSeat(plan, 'deck:A01')).toBeNull();
    expect(findSeat(plan, 'deck:Z1')).toBeNull();
    expect(findSeat(plan, 'vip:A7')).toBeNull();
    expect(findSeat(plan, 'nope:A1')).toBeNull();
  });

  it('counts two people on a daybed', () => {
    expect(peopleOf(plan, ['vip:A1', 'deck:A1'])).toBe(3);
    expect(planCapacity(plan)).toBe(48 + 12);
  });

  it('refuses taken, unknown, too many and over capacity', () => {
    const taken = new Set(['deck:A1']);
    expect(selectionProblem(plan, taken, [], 10)).toBe('empty');
    expect(selectionProblem(plan, taken, ['deck:A1'], 10)).toBe('taken');
    expect(selectionProblem(plan, taken, ['deck:Q1'], 10)).toBe('unknown-seat');
    expect(
      selectionProblem(
        plan,
        taken,
        Array.from({ length: 9 }, (_, i) => `deck:B${i + 1}`),
        50,
      ),
    ).toBe('too-many');
    expect(selectionProblem(plan, taken, ['vip:A1'], 1)).toBe('over-capacity');
    expect(selectionProblem(plan, taken, ['deck:A2', 'vip:A1'], 3)).toBeNull();
  });

  it('says one number of places left: the night’s limit or the free seats', () => {
    const taken = new Set(['deck:A1', 'vip:A1']);
    // 47 free deckchairs + 5 free daybeds for two = 57 people.
    expect(nightPlacesLeft(plan, taken, 100)).toBe(57);
    // A night that lets in fewer people than the plan seats: its limit wins.
    expect(nightPlacesLeft(plan, taken, 39)).toBe(39);
    expect(nightPlacesLeft(plan, taken, -3)).toBe(0);
  });

  it('has no total while a zone has no price', () => {
    expect(selectionTotal(plan, ['deck:A1'])).toBeNull();
    const priced = {
      zones: plan.zones.map((z) => ({ ...z, priceMillimes: 10_000 })),
    };
    expect(selectionTotal(priced, ['deck:A1', 'vip:A1'])).toBe(20_000);
  });

  it('reads ticket codes without look-alike letters', () => {
    expect(isTicketCode('AB3K7MNP')).toBe(true);
    expect(isTicketCode('AB0K7MNP')).toBe(false);
    expect(isTicketCode('abcdefgh')).toBe(false);
  });
});

describe('reservation requests', () => {
  const ok: ReservationDraft = {
    kind: 'team-building',
    activities: ['tyrolienne'],
    day: '2027-01-10',
    slot: 'morning',
    people: '25',
    name: 'Salma',
    phone: '22 123 456',
    note: '',
    consent: true,
  };

  it('accepts a complete request', () => {
    expect(reservationProblems(ok, '2027-01-01')).toEqual([]);
  });

  it('names each problem', () => {
    expect(
      reservationProblems(
        {
          ...ok,
          kind: null,
          day: '2026-12-31',
          people: '0',
          name: ' ',
          phone: '12',
          consent: false,
        },
        '2027-01-01',
      ),
    ).toEqual([
      'missing-kind',
      'past-day',
      'bad-people',
      'missing-name',
      'bad-phone',
      'no-consent',
    ]);
    expect(
      reservationProblems({ ...ok, day: '2027-12-31' }, '2027-01-01'),
    ).toEqual(['too-far']);
  });

  it('writes Tunisian numbers with their country', () => {
    expect(normalizePhone('22 123 456')).toBe('+21622123456');
    expect(normalizePhone('+216 22-123-456')).toBe('+21622123456');
    expect(normalizePhone('0021622123456')).toBe('+21622123456');
    expect(normalizePhone('+33 6 12 34 56 78')).toBe('+33612345678');
    expect(normalizePhone('+216 2212')).toBeNull();
    expect(normalizePhone('call me')).toBeNull();
    expect(whatsAppLink('22 123 456', 'Bonjour')).toBe(
      'https://wa.me/21622123456?text=Bonjour',
    );
  });
});

describe('hiding the movie nights', () => {
  const withCinema = (visible: boolean, section = true) => ({
    ...DEFAULT_SITE_CONTENT,
    activities: DEFAULT_SITE_CONTENT.activities.map((a) =>
      a.kind === 'cinema' ? { ...a, visible } : a,
    ),
    layout: {
      ...DEFAULT_SITE_CONTENT.layout,
      sections: DEFAULT_SITE_CONTENT.layout.sections.map((s) =>
        s.id === 'cinema' ? { ...s, visible: section } : s,
      ),
    },
  });

  it('takes them off the home page and the menus, by the activity or the section', () => {
    expect(shownSections(withCinema(true))).toContain('cinema');
    expect(shownSections(withCinema(false))).not.toContain('cinema');
    expect(shownSections(withCinema(true, false))).not.toContain('cinema');
    expect(indexedPaths(withCinema(false))).not.toContain('/fr/cinema');
    expect(indexedPaths(withCinema(true))).toContain('/fr/cinema');
  });
});

describe('trailers', () => {
  it('finds the video in any YouTube link the owner pastes', () => {
    const id = 'dQw4w9WgXcQ';
    for (const link of [
      id,
      `https://www.youtube.com/watch?v=${id}&t=10s`,
      `youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}?si=abc`,
      `https://m.youtube.com/shorts/${id}`,
      `https://www.youtube-nocookie.com/embed/${id}`,
    ]) {
      expect(youtubeId(link)).toBe(id);
    }
    expect(youtubeId('https://vimeo.com/123')).toBeNull();
    expect(youtubeId('https://evil.test/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(youtubeId('hello')).toBeNull();
  });

  it('reads a night’s trailer from the server', () => {
    expect(trailerOf('dQw4w9WgXcQ', null)).toEqual({
      kind: 'youtube',
      id: 'dQw4w9WgXcQ',
    });
    expect(trailerOf(null, 'https://x.test/a.mp4')).toEqual({
      kind: 'video',
      url: 'https://x.test/a.mp4',
    });
    expect(trailerOf('bad', 'http://x.test/a.mp4')).toBeNull();
    const site = readPublicSite({
      screenings: [
        {
          id: 's',
          startsAt: '2027-01-01T19:00:00Z',
          trailerYoutube: 'dQw4w9WgXcQ',
        },
      ],
    });
    expect(site.screenings[0]?.trailer).toEqual({
      kind: 'youtube',
      id: 'dQw4w9WgXcQ',
    });
  });
});

describe('printed chair tickets', () => {
  it('lists the free chairs front row first, labelled as printed', () => {
    const plan = DEFAULT_CINEMA_PLAN;
    const all = freeChairs(plan, new Set());
    expect(all).toHaveLength(planSeats(plan));
    const first = all[0]!;
    expect(chairLabel(plan, first.id)).toBe('A1');
    const left = freeChairs(plan, new Set([first.id]));
    expect(left).toHaveLength(all.length - 1);
    expect(left.some((s) => s.id === first.id)).toBe(false);
  });

  it('draws a QR code a phone can scan', () => {
    const { size, d } = qrPath('https://example.test/fr/billet?code=K7M2QX9A');
    expect(size).toBeGreaterThan(21);
    expect(d).toMatch(/^M\d+ \d+h\d+/);
  });
});

describe('checking a request by its reference', () => {
  const raw = {
    ref: 'K7M2QX9A',
    kind: 'family',
    day: '2027-01-10',
    slot: 'afternoon',
    people: 6,
    status: 'confirmed',
  };

  it('reads the server’s answer, and nothing that isn’t one', () => {
    expect(readRequestState(raw)).toEqual({ ...raw, time: null });
    expect(readRequestState({ ...raw, time: '09:30' })?.time).toBe('09:30');
    expect(readRequestState({ ...raw, time: 'noon' })?.time).toBeNull();
    expect(readRequestState(null)).toBeNull();
    expect(readRequestState({ ...raw, status: 'lost' })).toBeNull();
    expect(readRequestState({ ...raw, day: '10/01/2027' })).toBeNull();
    expect(readRequestState({ ...raw, people: '6' })).toBeNull();
  });

  it('takes a reference as people type it', () => {
    expect(cleanReference(' k7m2-qx9a ')).toBe('K7M2QX9A');
    expect(isTicketCode(cleanReference('k7m2 qx9a'))).toBe(true);
  });

  it('keeps its address free: no offer may be called "suivi"', () => {
    const c = {
      ...DEFAULT_SITE_CONTENT,
      offers: DEFAULT_SITE_CONTENT.offers.map((o, i) =>
        i === 0 ? { ...o, slug: 'suivi' } : o,
      ),
    };
    expect(contentProblems(c)).toContainEqual({
      kind: 'duplicate-slug',
      at: 'offers.0.slug',
    });
  });

  it('has its own page, which a link can open on one reference', () => {
    expect(pathOf('fr', 'check')).toBe('/fr/suivi');
    expect(pathOf('en', 'check', 'K7M2QX9A')).toBe('/en/check?ref=K7M2QX9A');
  });
});

describe('site content', () => {
  it('the defaults can be published', () => {
    expect(contentProblems(DEFAULT_SITE_CONTENT)).toEqual([]);
  });

  it('points at a missing translation and a doubled address', () => {
    const c = {
      ...DEFAULT_SITE_CONTENT,
      texts: {
        ...DEFAULT_SITE_CONTENT.texts,
        heroTitle: { ...DEFAULT_SITE_CONTENT.texts.heroTitle, ar: '' },
      },
      offers: [
        ...DEFAULT_SITE_CONTENT.offers,
        { ...DEFAULT_SITE_CONTENT.offers[0]!, slug: 'tyrolienne' },
      ],
    };
    const p = contentProblems(c);
    expect(p).toContainEqual({
      kind: 'missing-text',
      at: 'texts.heroTitle.ar',
    });
    expect(p).toContainEqual({
      kind: 'duplicate-slug',
      at: 'activities.1.slug',
    });
  });

  it('refuses a plain-http or script image', () => {
    const c = {
      ...DEFAULT_SITE_CONTENT,
      heroImage: {
        url: 'javascript:alert(1)',
        alt: DEFAULT_SITE_CONTENT.texts.tagline,
      },
    };
    expect(contentProblems(c)).toContainEqual({
      kind: 'bad-image',
      at: 'heroImage',
    });
  });

  it('reads the decoration settings, with defaults for older documents', () => {
    expect(DEFAULT_SITE_CONTENT.theme.particles).toBe('light');
    expect(DEFAULT_SITE_CONTENT.theme.motifs).toBe(true);
    const old = readSiteContent(
      { theme: { mode: 'auto' } },
      DEFAULT_SITE_CONTENT,
    );
    expect(old.theme.particles).toBe('light');
    expect(old.theme.motifs).toBe(true);
    const set = readSiteContent(
      { theme: { particles: 'off', motifs: false } },
      DEFAULT_SITE_CONTENT,
    );
    expect(set.theme.particles).toBe('off');
    expect(set.theme.motifs).toBe(false);
    const bad = readSiteContent(
      { theme: { particles: 'storm', motifs: 'yes' } },
      DEFAULT_SITE_CONTENT,
    );
    expect(bad.theme.particles).toBe('light');
    expect(bad.theme.motifs).toBe(true);
  });

  it('reads an older or broken document without breaking', () => {
    const read = readSiteContent(
      {
        brandName: 'Park',
        layout: {
          sections: [
            { id: 'faq', visible: false },
            { id: 'bogus' },
            { id: 'faq' },
          ],
        },
        texts: { heroTitle: { fr: 'Salut' } },
        cinema: { zones: [{ id: 'BAD' }] },
      },
      DEFAULT_SITE_CONTENT,
    );
    expect(read.brandName).toBe('Park');
    expect(read.texts.heroTitle.fr).toBe('Salut');
    expect(read.texts.heroTitle.ar).toBe(
      DEFAULT_SITE_CONTENT.texts.heroTitle.ar,
    );
    expect(read.layout.sections[0]).toEqual({ id: 'hero', visible: true });
    // The open day (ADR-0043) goes under the hero; the owner's order follows.
    expect(read.layout.sections[1]).toEqual({ id: 'openday', visible: true });
    expect(read.layout.sections[2]).toEqual({ id: 'faq', visible: false });
    // Sections it didn't list come back where the defaults put them.
    expect(read.layout.sections).toHaveLength(
      DEFAULT_SITE_CONTENT.layout.sections.length,
    );
    expect(visibleSections(read.layout)).not.toContain('faq');
    expect(read.cinema).toBe(DEFAULT_SITE_CONTENT.cinema);
    expect(readSiteContent(null, DEFAULT_SITE_CONTENT)).toBe(
      DEFAULT_SITE_CONTENT,
    );
  });

  it('round-trips through JSON', () => {
    const back = readSiteContent(
      JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT)),
      DEFAULT_SITE_CONTENT,
    );
    expect(back).toEqual(DEFAULT_SITE_CONTENT);
  });
});

describe('addresses and search', () => {
  it('words each page in its language', () => {
    expect(pathOf('fr', 'activity', 'tyrolienne')).toBe(
      '/fr/activites/tyrolienne',
    );
    expect(pathOf('en', 'book')).toBe('/en/book');
    expect(pathOf('ar', 'offer', 'team-building')).toBe('/ar/team-building');
  });

  it('lists every page to find in the three languages', () => {
    const paths = indexedPaths(DEFAULT_SITE_CONTENT);
    expect(paths).toContain('/ar/activites/tyrolienne');
    expect(paths).toContain('/en/team-building');
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('says only what the owner gave', () => {
    const ld = parkJsonLd(DEFAULT_SITE_CONTENT, 'fr', [], []) as Record<
      string,
      unknown
    >;
    expect(ld['telephone']).toBeUndefined();
    expect(ld['geo']).toBeUndefined();
    expect(ld['sameAs']).toEqual([
      'https://www.instagram.com/adventuresgabes/',
    ]);
  });
});

describe('seats as people read them', () => {
  it('drops the zone id and puts them in order', () => {
    expect(
      seatsLabel(
        ['chairs:A6', 'chairs:A7', 'chairs:A5', 'chairs:A4'],
        null,
        'fr',
      ),
    ).toBe('A4, A5, A6, A7');
    expect(
      seatsLabel(['chairs:B10', 'chairs:B9', 'chairs:A2'], null, 'fr'),
    ).toBe('A2, B9, B10');
  });

  it('names the zones when a booking spans more than one', () => {
    const plan: SeatingPlan = {
      ...DEFAULT_CINEMA_PLAN,
      zones: [
        {
          ...DEFAULT_CINEMA_PLAN.zones[0]!,
          id: 'chairs',
          name: { fr: 'Chaises', ar: 'كراسي', en: 'Chairs' },
        },
        {
          ...DEFAULT_CINEMA_PLAN.zones[0]!,
          id: 'deck',
          name: { fr: 'Transats', ar: 'كراسي استرخاء', en: 'Deckchairs' },
        },
      ],
    };
    expect(seatsLabel(['deck:B1', 'chairs:A5', 'chairs:A4'], plan, 'fr')).toBe(
      'Chaises A4, A5 · Transats B1',
    );
    expect(seatsLabel(['deck:B1', 'chairs:A4'], plan, 'en')).toBe(
      'Chairs A4 · Deckchairs B1',
    );
  });
});

describe('what an offer takes in', () => {
  const team = DEFAULT_SITE_CONTENT.offers.find(
    (o) => o.slug === 'team-building',
  )!;

  it('a team day can have the cinema and the camping', () => {
    expect(team.activities).toContain('cinema-plein-air');
    expect(team.activities).toContain('camping');
    const { list, named } = offerActivities(DEFAULT_SITE_CONTENT, team);
    expect(named).toBe(true);
    expect(list.map((a) => a.slug)).toEqual(team.activities);
    expect(
      DEFAULT_SITE_CONTENT.activities.find((a) => a.slug === 'camping')?.kind,
    ).toBe('camping');
  });

  it('leaves out hidden ones, and falls back to the park when none is left', () => {
    const c = {
      ...DEFAULT_SITE_CONTENT,
      activities: DEFAULT_SITE_CONTENT.activities.map((a) =>
        a.slug === 'paintball' ? { ...a, visible: false } : a,
      ),
    };
    expect(offerActivities(c, team).list.map((a) => a.slug)).not.toContain(
      'paintball',
    );
    const none = { ...team, activities: ['gone'] };
    const back = offerActivities(c, none);
    expect(back.named).toBe(false);
    expect(back.list.length).toBe(6);
  });

  it('content saved before keeps the default list; bad slugs are dropped', () => {
    const raw = JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT));
    for (const o of raw.offers) delete o.activities;
    raw.offers[1].activities = ['mini-golf', 'Bad Slug', 'mini-golf', 42];
    const read = readSiteContent(raw, DEFAULT_SITE_CONTENT);
    expect(read.offers[0]!.activities).toEqual(team.activities);
    expect(read.offers[1]!.activities).toEqual(['mini-golf']);
  });
});

describe('the design engine (ADR-0042)', () => {
  const D = DEFAULT_SITE_CONTENT;
  const withSections = (sections: SectionSetting[]) => ({
    ...D,
    layout: { ...D.layout, sections },
  });
  const story = (): SectionSetting => ({
    id: 'custom-abc123',
    visible: true,
    ...sectionFromTemplate('story'),
  });

  it('reads an older document: built-in look, the default font', () => {
    const c = readSiteContent(
      { layout: { sections: [{ id: 'faq', visible: false }] } },
      D,
    );
    expect(c.layout.design).toEqual({ font: 'sans', corners: 'soft' });
    expect(c.layout.sections[2]).toEqual({ id: 'faq', visible: false });
    expect(styleOf(c.layout.sections[2]!).tone).toBe('auto');
    // The other sections keep their places after it.
    expect(c.layout.sections.map((s) => s.id)).toContain('location');
  });

  it('keeps an owner’s section and its look, and drops a broken one', () => {
    const c = readSiteContent(
      {
        layout: {
          design: { font: 'serif', corners: 'banana' },
          sections: [
            {
              id: 'custom-abc123',
              visible: true,
              ...sectionFromTemplate('story'),
            },
            { id: 'custom-zzz', custom: { layout: 'carousel' } },
            { id: 'custom-NOPE!', custom: sectionFromTemplate('text').custom },
            { id: 'why', style: { tone: 'dark', width: 'huge' } },
          ],
        },
      },
      D,
    );
    expect(c.layout.design).toEqual({ font: 'serif', corners: 'soft' });
    const ids = c.layout.sections.map((s) => s.id);
    expect(ids.slice(0, 4)).toEqual([
      'hero',
      'openday',
      'custom-abc123',
      'why',
    ]);
    expect(ids).not.toContain('custom-zzz');
    expect(c.layout.sections[2]?.custom?.layout).toBe('photo-start');
    expect(c.layout.sections[3]?.style).toEqual({
      tone: 'dark',
      width: 'normal',
      space: 'normal',
      align: 'start',
    });
  });

  it('every ready-made section can be published as it comes', () => {
    for (const t of SECTION_TEMPLATES) {
      const c = withSections([
        ...D.layout.sections,
        { id: 'custom-t1', visible: true, ...sectionFromTemplate(t) },
      ]);
      expect(contentProblems(c), t).toEqual([]);
    }
  });

  it('asks for what an owner’s section needs, in every language', () => {
    const s = story();
    const c = withSections([
      ...D.layout.sections,
      {
        ...s,
        custom: {
          ...s.custom!,
          title: { fr: 'Histoire', ar: '', en: 'Story' },
          image: {
            url: 'http://x.test/a.jpg',
            alt: { fr: '', ar: '', en: '' },
          },
          button: {
            label: { fr: 'Voir', ar: 'شاهد', en: 'See' },
            target: 'url',
            url: 'javascript:alert(1)',
          },
        },
      },
    ]);
    const at = `layout.sections.${D.layout.sections.length}.custom`;
    expect(contentProblems(c)).toEqual([
      { kind: 'missing-text', at: `${at}.title.ar` },
      { kind: 'bad-image', at: `${at}.image` },
      { kind: 'bad-link', at: `${at}.button.url` },
    ]);
  });

  it('cards need one to six, each with a title', () => {
    const h = sectionFromTemplate('highlights');
    const c = withSections([
      ...D.layout.sections,
      {
        id: 'custom-h1',
        visible: true,
        ...h,
        custom: { ...h.custom, items: [] },
      },
    ]);
    expect(contentProblems(c).map((p) => p.kind)).toEqual(['too-many']);
  });

  it('the home page draws the owner’s sections where they are', () => {
    const c = withSections([
      { id: 'hero', visible: true },
      story(),
      { id: 'faq', visible: true },
      { ...story(), id: 'custom-hidden', visible: false },
    ]);
    expect(pageSections(c).map((s) => s.id)).toEqual([
      'hero',
      'custom-abc123',
      'faq',
    ]);
    // The menus follow only the built-in ones.
    expect(visibleSections(c.layout)).toEqual(['hero', 'faq']);
  });

  it('hides the movie nights everywhere when the cinema is hidden', () => {
    const c = {
      ...withSections([
        { id: 'hero', visible: true },
        { id: 'cinema', visible: true },
        story(),
      ]),
      activities: D.activities.map((a) =>
        a.kind === 'cinema' ? { ...a, visible: false } : a,
      ),
    };
    expect(pageSections(c).map((s) => s.id)).toEqual(['hero', 'custom-abc123']);
  });

  it('makes ids no other section has', () => {
    const rolls = [0, 0, 0.5];
    const id = newCustomId(['custom-000000'], () => rolls.shift() ?? 0.9);
    expect(id).not.toBe('custom-000000');
    expect(isCustomId(id)).toBe(true);
    expect(isCustomId('custom-')).toBe(false);
    expect(isCustomId('hero')).toBe(false);
  });
});
