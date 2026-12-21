import { describe, expect, it } from 'vitest';
import {
  canSignUp,
  contentProblems,
  DEFAULT_OPEN_DAY,
  DEFAULT_SITE_CONTENT,
  discountPercent,
  dinars,
  liveCountdowns,
  maxPeople,
  NO_DEAL,
  type OpenDay,
  openDaySignupProblems,
  openDayState,
  offerEnded,
  parseDinars,
  readSiteContent,
  shownOffers,
  type SiteCountdown,
  timeLeft,
  tunisInstant,
  tunisToday,
} from '../../site';

const at = (iso: string) => Date.parse(iso);

describe('the open day (ADR-0043)', () => {
  const day: OpenDay = {
    ...DEFAULT_OPEN_DAY,
    enabled: true,
    day: '2027-01-10',
    from: '09:00',
    to: '18:00',
    limit: 100,
    perSignup: 6,
  };

  it('reads Tunis time, UTC+1 all year', () => {
    expect(tunisInstant('2027-01-10', '09:00')).toBe(
      at('2027-01-10T08:00:00Z'),
    );
    expect(tunisInstant('2027-07-10', '09:00')).toBe(
      at('2027-07-10T08:00:00Z'),
    );
    expect(tunisInstant('2027-02-30')).toBeNull();
    expect(tunisInstant('2027-01-10', '25:00')).toBeNull();
    expect(tunisToday(at('2027-01-09T23:30:00Z'))).toBe('2027-01-10');
  });

  it('is off, soon, on, then past', () => {
    expect(openDayState({ ...day, enabled: false }, 0)).toBe('off');
    expect(openDayState({ ...day, day: '' }, 0)).toBe('off');
    expect(openDayState(day, at('2027-01-10T07:59:00Z'))).toBe('soon');
    expect(openDayState(day, at('2027-01-10T08:00:00Z'))).toBe('on');
    expect(openDayState(day, at('2027-01-10T17:00:00Z'))).toBe('past');
  });

  it('keeps to the places left and the per-sign-up cap', () => {
    const now = at('2027-01-01T00:00:00Z');
    expect(maxPeople(day, 0)).toBe(6);
    expect(maxPeople(day, 97)).toBe(3);
    expect(canSignUp(day, now, 99)).toBe(true);
    expect(canSignUp(day, now, 100)).toBe(false);
    expect(canSignUp(day, at('2027-01-11T00:00:00Z'), 0)).toBe(false);
    const draft = { name: 'Salma', phone: '22 123 456', people: 4 };
    expect(openDaySignupProblems(draft, 6)).toEqual([]);
    expect(openDaySignupProblems({ ...draft, people: 4 }, 3)).toEqual([
      'bad-people',
    ]);
    expect(
      openDaySignupProblems({ name: ' ', phone: '12', people: 0 }, 6),
    ).toEqual(['missing-name', 'bad-phone', 'bad-people']);
  });

  it('is only checked when switched on, then all of it', () => {
    const off = {
      ...DEFAULT_SITE_CONTENT,
      openDay: { ...day, enabled: false, day: '' },
    };
    expect(contentProblems(off)).toEqual([]);
    const bad = {
      ...DEFAULT_SITE_CONTENT,
      openDay: {
        ...day,
        day: '10/01',
        to: '08:00',
        limit: 0,
        entry: 'special' as const,
      },
    };
    expect(contentProblems(bad).map((p) => p.at)).toEqual([
      'openDay.day',
      'openDay.to',
      'openDay.limit',
      'openDay.priceMillimes',
    ]);
    expect(contentProblems({ ...DEFAULT_SITE_CONTENT, openDay: day })).toEqual(
      [],
    );
  });
});

describe('countdowns', () => {
  const c = (id: string, when: string, visible = true): SiteCountdown => ({
    id,
    title: { fr: 'Nouveau', ar: 'جديد', en: 'New' },
    body: { fr: '', ar: '', en: '' },
    at: when,
    image: null,
    visible,
  });

  it('shows the visible ones soonest first, until a day after', () => {
    const now = at('2027-01-10T12:00:00Z');
    const list = [
      c('soon-b', '2027-02-01T10:00'),
      c('soon-a', '2027-01-15T10:00'),
      c('soon-c', '2027-01-09T14:00'),
      c('soon-d', '2027-01-08T10:00'),
      c('soon-e', '2027-01-20T10:00', false),
      c('soon-f', 'someday'),
    ];
    expect(liveCountdowns(list, now).map((x) => x.id)).toEqual([
      'soon-c',
      'soon-a',
      'soon-b',
    ]);
  });

  it('counts days, hours, minutes and seconds', () => {
    expect(timeLeft(90_061_000, 0)).toEqual({
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 1,
      total: 90_061_000,
    });
    expect(timeLeft(0, 5).total).toBe(0);
  });

  it('needs a title and a real moment', () => {
    const problems = contentProblems({
      ...DEFAULT_SITE_CONTENT,
      countdowns: [
        {
          ...c('soon-a', '2027-13-01T10:00'),
          title: { fr: 'X', ar: '', en: 'X' },
        },
      ],
    });
    expect(problems.map((p) => `${p.kind} ${p.at}`)).toEqual([
      'missing-text countdowns.0.title.ar',
      'bad-date countdowns.0.at',
    ]);
  });
});

describe('bundles', () => {
  it('shows the saving and ends after its last day', () => {
    const deal = {
      ...NO_DEAL,
      priceMillimes: 45_000,
      wasMillimes: 55_000,
      endsOn: '2027-01-31',
    };
    expect(discountPercent(deal)).toBe(18);
    expect(discountPercent({ ...deal, wasMillimes: 40_000 })).toBeNull();
    expect(offerEnded(deal, at('2027-01-31T22:00:00Z'))).toBe(false);
    expect(offerEnded(deal, at('2027-01-31T23:00:00Z'))).toBe(true);
    expect(offerEnded(NO_DEAL, Date.now())).toBe(false);
  });

  it('reads and writes dinars as Tunisians do', () => {
    expect(dinars(45_000)).toBe('45');
    expect(dinars(12_500)).toBe('12,500');
    expect(parseDinars('45')).toBe(45_000);
    expect(parseDinars('12,5')).toBe(12_500);
    expect(parseDinars(' ')).toBeNull();
    expect(parseDinars('abc')).toBeNaN();
  });

  it('refuses a "before" price that is not above the price', () => {
    const offers = DEFAULT_SITE_CONTENT.offers.map((o, i) =>
      i === 0
        ? { ...o, priceMillimes: 50_000, wasMillimes: 40_000, endsOn: '31-01' }
        : o,
    );
    expect(
      contentProblems({ ...DEFAULT_SITE_CONTENT, offers }).map((p) => p.at),
    ).toEqual(['offers.0.wasMillimes', 'offers.0.endsOn']);
  });

  it('content saved before part 4 reads with no deal, no open day, and the new sections in place', () => {
    const raw = JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT));
    delete raw.openDay;
    delete raw.countdowns;
    for (const o of raw.offers) {
      delete o.priceMillimes;
      delete o.wasMillimes;
      delete o.priceNote;
      delete o.endsOn;
    }
    raw.layout.sections = raw.layout.sections.filter(
      (s: { id: string }) => s.id !== 'openday' && s.id !== 'soon',
    );
    const read = readSiteContent(raw, DEFAULT_SITE_CONTENT);
    expect(read.openDay.enabled).toBe(false);
    expect(read.countdowns).toEqual([]);
    expect(read.offers[0]!.priceMillimes).toBeNull();
    expect(read.layout.sections.map((s) => s.id).slice(0, 6)).toEqual([
      'hero',
      'openday',
      'activities',
      'cinema',
      'offers',
      'soon',
    ]);
  });
});

describe('shownOffers', () => {
  it('leaves out hidden offers and those past their last day', () => {
    const now = Date.parse('2027-01-10T12:00:00+01:00');
    const base = DEFAULT_SITE_CONTENT.offers[0]!;
    const c = {
      ...DEFAULT_SITE_CONTENT,
      offers: [
        { ...base, slug: 'a', endsOn: '2027-01-10' },
        { ...base, slug: 'b', endsOn: '2027-01-09' },
        { ...base, slug: 'c', visible: false },
        { ...base, slug: 'd', endsOn: '' },
      ],
    };
    expect(shownOffers(c, now).map((o) => o.slug)).toEqual(['a', 'd']);
  });
});
