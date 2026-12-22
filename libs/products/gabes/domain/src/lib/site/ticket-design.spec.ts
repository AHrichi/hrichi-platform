import {
  BUILT_IN_LOGO,
  contrastRatio,
  darkPaper,
  DEFAULT_TICKETS,
  designFor,
  filmKey,
  filmTicket,
  MAX_FILM_TICKETS,
  payByLabel,
  payLapsed,
  printedColors,
  printedLayout,
  readTickets,
  TICKET_FIELDS,
  TICKET_PRESETS,
  ticketFieldLabel,
  ticketPreset,
  ticketWhen,
  ticketProblems,
  withFilmDesign,
} from './ticket-design';
import { contentProblems, readSiteContent, siteLogo } from './site-content';
import { DEFAULT_SITE_CONTENT } from './default-content';

describe('the ticket design', () => {
  it('starts from presets that are all fine to publish', () => {
    for (const id of TICKET_PRESETS) {
      expect(ticketProblems(ticketPreset(id))).toEqual([]);
    }
    expect(contentProblems(DEFAULT_SITE_CONTENT)).toEqual([]);
  });

  it('measures contrast as WCAG does', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
    expect(contrastRatio('#abcdef', '#abcdef')).toBe(1);
  });

  it('refuses ink that is hard to read on its paper', () => {
    const d = { ...ticketPreset('classic'), ink: '#f0e8dc' };
    expect(ticketProblems(d)).toContain('low-contrast');
    const pale = { ...ticketPreset('classic'), accent: '#ffe9c8' };
    expect(ticketProblems(pale)).toContain('low-accent-contrast');
    // Not when no block uses the accent.
    const unused = {
      ...pale,
      blocks: pale.blocks.map((b) => ({ ...b, accent: false })),
    };
    expect(ticketProblems(unused)).not.toContain('low-accent-contrast');
  });

  it('needs the QR code or the code, for the gate', () => {
    const d = ticketPreset('classic');
    const none = {
      ...d,
      blocks: d.blocks.map((b) =>
        b.field === 'qr' || b.field === 'code' ? { ...b, visible: false } : b,
      ),
    };
    expect(ticketProblems(none)).toContain('no-code');
  });

  it('prints black on white, one column, on a receipt printer', () => {
    const d = { ...ticketPreset('night'), size: 'receipt-58' as const };
    expect(printedColors(d)).toEqual({
      paper: '#ffffff',
      ink: '#000000',
      accent: '#000000',
    });
    expect(printedLayout(d)).toBe('stack');
    // The night's pale ink would be refused on its dark paper's opposite,
    // but a receipt prints black, so it is fine there.
    expect(ticketProblems({ ...d, ink: '#141a33' })).toEqual([]);
  });

  it('reads a saved design whole, whatever was saved', () => {
    expect(readTickets(undefined, DEFAULT_TICKETS)).toBe(DEFAULT_TICKETS);
    const read = readTickets(
      {
        payNote: { fr: 'À l’accueil' },
        design: {
          size: 'card',
          paper: '#FFFFFF',
          ink: 'red',
          blocks: [
            { field: 'qr', size: 'xl' },
            { field: 'qr', size: 's' },
            { field: 'nonsense' },
          ],
          image: { url: 'https://x.test/a.jpg', placement: 'background' },
        },
      },
      DEFAULT_TICKETS,
    );
    expect(read.payNote.fr).toBe('À l’accueil');
    expect(read.payNote.ar).toBe(DEFAULT_TICKETS.payNote.ar);
    expect(read.design.size).toBe('card');
    expect(read.design.paper).toBe('#ffffff');
    expect(read.design.ink).toBe(DEFAULT_TICKETS.design.ink);
    expect(read.design.blocks[0]).toMatchObject({ field: 'qr', size: 'xl' });
    expect(read.design.blocks.map((b) => b.field).sort()).toEqual(
      [...TICKET_FIELDS].sort(),
    );
    expect(read.design.image).toEqual({
      url: 'https://x.test/a.jpg',
      placement: 'background',
      strength: 25,
    });
    expect(ticketProblems(read.design)).toEqual([]);
  });

  it('keeps the tickets when the site content is read back', () => {
    const night = ticketPreset('night');
    const saved = JSON.parse(
      JSON.stringify({
        ...DEFAULT_SITE_CONTENT,
        tickets: { ...DEFAULT_TICKETS, design: night },
      }),
    );
    expect(readSiteContent(saved, DEFAULT_SITE_CONTENT).tickets.design).toEqual(
      night,
    );
    const bad = {
      ...DEFAULT_SITE_CONTENT,
      tickets: { ...DEFAULT_TICKETS, design: { ...night, ink: night.paper } },
    };
    expect(contentProblems(bad)).toContainEqual({
      kind: 'bad-ticket',
      at: 'tickets.design.low-contrast',
    });
  });
});

describe('a film with its own ticket (ADR-0046)', () => {
  const night = ticketPreset('night');

  it('knows a film however its nights type its title', () => {
    expect(filmKey('  Le Roi  Lion ! ')).toBe('le roi lion');
    expect(filmKey('L’Été de Kikujirō')).toBe(filmKey('l ete de kikujiro'));
    // Arabic keeps its letters; the short vowels marks are left out.
    expect(filmKey('الأَسَد  الملك')).toBe(filmKey('الأسد الملك'));
    expect(filmKey(' … ')).toBe('');
  });

  it('prints its own design on its nights, the default on the others', () => {
    const t = withFilmDesign(DEFAULT_TICKETS, 'Le Roi Lion', night);
    expect(t.films).toEqual([{ film: 'Le Roi Lion', design: night }]);
    expect(designFor(t, 'le roi lion')).toEqual(night);
    expect(designFor(t, 'Coco')).toEqual(DEFAULT_TICKETS.design);
    expect(filmTicket(t, 'Coco')).toBeNull();
    // Changed under another spelling: still one film, its first name kept.
    const again = withFilmDesign(t, 'LE ROI LION', ticketPreset('festive'));
    expect(again.films).toHaveLength(1);
    expect(again.films[0]!.film).toBe('Le Roi Lion');
    expect(designFor(again, 'Le Roi Lion')).toEqual(ticketPreset('festive'));
    // Dropped: back to the default.
    expect(withFilmDesign(again, 'le roi lion', null).films).toEqual([]);
    // A blank title is no film.
    expect(withFilmDesign(DEFAULT_TICKETS, '  ', night)).toBe(DEFAULT_TICKETS);
  });

  it('reads saved films whole, once each, at most forty', () => {
    const many = Array.from({ length: MAX_FILM_TICKETS + 5 }, (_, i) => ({
      film: `Film ${i}`,
      design: night,
    }));
    const read = readTickets(
      {
        design: DEFAULT_TICKETS.design,
        films: [
          { film: 'Coco', design: { ...night, size: 'nope' } },
          { film: 'coco', design: night },
          { film: '', design: night },
          { film: 'No design' },
          'junk',
          ...many,
        ],
      },
      DEFAULT_TICKETS,
    );
    expect(read.films).toHaveLength(MAX_FILM_TICKETS);
    // A broken field reads as the default design has it.
    expect(read.films[0]).toEqual({
      film: 'Coco',
      design: { ...night, size: DEFAULT_TICKETS.design.size },
    });
    // Content saved before films existed has none.
    expect(
      readTickets(
        { design: night, payNote: DEFAULT_TICKETS.payNote },
        DEFAULT_TICKETS,
      ).films,
    ).toEqual([]);
  });

  it("checks each film's design before the site is published", () => {
    const bad = {
      ...DEFAULT_SITE_CONTENT,
      tickets: {
        ...DEFAULT_TICKETS,
        films: [{ film: 'Coco', design: { ...night, ink: night.paper } }],
      },
    };
    expect(contentProblems(bad)).toContainEqual({
      kind: 'bad-ticket',
      at: 'tickets.films.0.design.low-contrast',
    });
    const saved = JSON.parse(JSON.stringify(bad));
    expect(
      readSiteContent(saved, DEFAULT_SITE_CONTENT).tickets.films[0]!.film,
    ).toBe('Coco');
  });
});

describe("the park's logo", () => {
  it('is on the ready-made tickets, but not on a roll (black only)', () => {
    for (const id of TICKET_PRESETS) {
      const logo = ticketPreset(id).blocks.find((b) => b.field === 'logo')!;
      expect(logo.visible).toBe(id !== 'receipt');
    }
  });

  it("is the park's own until the owner uploads theirs", () => {
    expect(siteLogo({ logoUrl: '' })).toBe(BUILT_IN_LOGO);
    expect(siteLogo({ logoUrl: 'https://x.test/mine.png' })).toBe(
      'https://x.test/mine.png',
    );
  });
});

describe('the time to pay', () => {
  const now = Date.parse('2026-12-24T12:00:00Z');
  it('is over for a booked, unpaid ticket past its time', () => {
    const b = { status: 'booked', paid: false, payBy: '2026-12-24T11:59:00Z' };
    expect(payLapsed(b, now)).toBe(true);
    expect(payLapsed({ ...b, paid: true }, now)).toBe(false);
    expect(payLapsed({ ...b, payBy: null }, now)).toBe(false);
    expect(payLapsed({ ...b, status: 'used' }, now)).toBe(false);
    expect(payLapsed({ ...b, payBy: '2026-12-24T13:00:00Z' }, now)).toBe(false);
  });
  it('is said on the 24-hour clock in every language', () => {
    const at = '2026-12-24T18:33:00Z'; // 19:33 in Tunis
    const today = new Date(now);
    expect(payByLabel(at, 'en', today)).toBe('19:33');
    expect(payByLabel(at, 'fr', today)).toBe('19:33');
    // Another day: the day comes first, the time is still 24-hour.
    const tomorrow = payByLabel(at, 'en', new Date('2026-12-23T12:00:00Z'));
    expect(tomorrow).toMatch(/^Thursday.*24.*19:33$/);
    expect(tomorrow).not.toMatch(/AM|PM/);
  });
});

describe("a ticket's details", () => {
  it('each say what they are, in the three languages', () => {
    for (const lang of ['fr', 'en', 'ar'] as const) {
      for (const f of ['when', 'zone', 'people', 'price', 'name', 'pay']) {
        expect(ticketFieldLabel(f as never, lang)).not.toBe('');
      }
      // The film and the park's name speak for themselves.
      expect(ticketFieldLabel('film', lang)).toBe('');
      expect(ticketFieldLabel('brand', lang)).toBe('');
    }
  });

  it('give the night as every ticket prints it, 24-hour, Tunis time', () => {
    const at = '2026-12-30T19:30:00Z'; // 20:30 in Tunis
    expect(ticketWhen(at, 'en')).toMatch(/^Wednesday.*30.*· 20:30$/);
    expect(ticketWhen(at, 'fr')).toBe('mercredi 30 décembre · 20:30');
  });

  it('put the logo on a plate on dark paper only', () => {
    expect(darkPaper('#141a33')).toBe(true);
    expect(darkPaper('#fffaf2')).toBe(false);
    expect(darkPaper('#ffffff')).toBe(false);
  });
});
