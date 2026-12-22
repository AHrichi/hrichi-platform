import {
  contrastRatio,
  DEFAULT_TICKETS,
  payLapsed,
  printedColors,
  printedLayout,
  readTickets,
  TICKET_FIELDS,
  TICKET_PRESETS,
  ticketPreset,
  ticketProblems,
} from './ticket-design';
import { contentProblems, readSiteContent } from './site-content';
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
});
