import {
  contentProblems,
  DEFAULT_SITE_CONTENT,
  type SiteContent,
  ticketPreset,
  withFilmDesign,
} from '@ah/products/gabes/domain/site';
import { describe, expect, it } from 'vitest';
import { TICKET_EN } from './i18n/ticket-copy.en';
import { WEBSITE_EN } from './i18n/website-copy.en';
import {
  fixItems,
  fixTarget,
  tabOf,
  ticketOf,
  whatOf,
  whereOf,
} from './website-fixes';

const copy = { t: WEBSITE_EN, tk: TICKET_EN, lang: 'en' as const };
const c: SiteContent = {
  ...DEFAULT_SITE_CONTENT,
  faq: [
    {
      q: { ar: 'س', fr: 'Q', en: 'How do I book?' },
      a: { ar: '', fr: '', en: '' },
    },
  ],
};

describe('a problem, said for the owner (ADR-0047)', () => {
  it('names the place: tab, item, field and language', () => {
    expect(whereOf('texts.heroTitle.ar', c, copy)).toBe(
      'Texts · Big title · العربية',
    );
    expect(whereOf('openDay.to', c, copy)).toBe('Open day · Times');
    expect(whereOf('faq.0.a.en', c, copy)).toBe(
      'Questions · “How do I book?” · Answer · English',
    );
    expect(whereOf('contact.mapsUrl', c, copy)).toBe(
      'Contact and search · Map link',
    );
  });

  it('says what to do, not only what is wrong', () => {
    expect(whatOf({ kind: 'missing-text', at: 'faq.0.a.fr' }, copy)).toBe(
      'Write it in Français.',
    );
    expect(whatOf({ kind: 'bad-date', at: 'openDay.to' }, copy)).toBe(
      'Write the start and end times; the end must come after the start.',
    );
    expect(
      whatOf({ kind: 'bad-contact', at: 'contact.email' }, copy),
    ).toContain('e-mail address');
    expect(
      whatOf({ kind: 'bad-ticket', at: 'tickets.design.no-code' }, copy),
    ).toBe('Show the QR code or the code: the gate needs one.');
  });

  it('finds a film’s ticket problem on that film, in the right section', () => {
    const own = withFilmDesign(DEFAULT_SITE_CONTENT.tickets, 'Le Roi Lion', {
      ...ticketPreset('night'),
      blocks: ticketPreset('night').blocks.map((b) =>
        b.field === 'qr' || b.field === 'code' ? { ...b, visible: false } : b,
      ),
    });
    const withFilm = { ...c, tickets: own };
    const [p] = contentProblems(withFilm).filter((x) =>
      x.at.startsWith('tickets.'),
    );
    expect(p?.at).toBe('tickets.films.0.design.no-code');
    expect(tabOf(p!.at)).toBe('tickets');
    expect(ticketOf(p!.at, withFilm)).toBe('Le Roi Lion');
    expect(ticketOf('tickets.design.no-code', withFilm)).toBeNull();
    expect(ticketOf('faq.0.q', withFilm)).toBeUndefined();
    expect(fixTarget(p!.at)).toBe('tickets.design.blocks');
    expect(whereOf(p!.at, withFilm, copy)).toBe(
      'Tickets · “Le Roi Lion” · What the ticket shows',
    );
  });

  it('lists each problem once, in the order they are found', () => {
    const items = fixItems(contentProblems(c), c, copy);
    expect(items.map((i) => i.path)).toEqual([
      'faq.0.a.fr',
      'faq.0.a.ar',
      'faq.0.a.en',
    ]);
    expect(new Set(items.map((i) => i.where)).size).toBe(3);
  });
});
