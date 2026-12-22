import { TestBed } from '@angular/core/testing';
import {
  DEFAULT_TICKETS,
  type TicketDesign,
  type TicketFace,
  ticketPreset,
} from '@ah/products/gabes/domain/site';
import { GsTicket } from './ticket';
import {
  largestSize,
  printTicketPages,
  TICKET_PAGES_CLASS,
  ticketPageRule,
} from './ticket-print';

const FACE: TicketFace = {
  lang: 'fr',
  brand: 'Gabès Adventure',
  logoUrl: '/brand/gabes-adventure-logo.png',
  film: 'Le Roi Lion',
  when: 'samedi 26 décembre · 21:00',
  seatLabel: 'Chaise',
  seat: 'A4',
  zone: 'Transats',
  people: '1 personne',
  price: '12,000 DT',
  name: 'Salma B.',
  pay: '',
  codeLabel: 'Code',
  code: 'K7M2QX9A',
  qrText: 'https://example.test/fr/billet/K7M2QX9A',
  scan: 'Montrez ce code à l’entrée.',
  stamp: '',
};

/** jsdom draws nothing: the ticket's box is set by hand. */
let box = { width: 0, height: 0 };
let observed: (() => void) | null = null;

beforeEach(() => {
  box = { width: 0, height: 0 };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly cb: () => void) {}
      observe() {
        observed = this.cb;
      }
      disconnect() {
        observed = null;
      }
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ ...box }) as DOMRect,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function draw(design: TicketDesign) {
  const fixture = TestBed.createComponent(GsTicket);
  fixture.componentRef.setInput('design', design);
  fixture.componentRef.setInput('face', FACE);
  await fixture.whenStable();
  return fixture;
}

describe('a ticket sized by what it shows (ADR-0046)', () => {
  it('has no fixed shape: its paper is the least it takes', async () => {
    const fixture = await draw({ ...DEFAULT_TICKETS.design, size: 'card' });
    const el = fixture.nativeElement.querySelector('.ticket') as HTMLElement;
    expect(el.style.aspectRatio).toBe('');
    expect(el.style.getPropertyValue('--h-per-w')).toBe(String(55 / 85));
    // Not yet measured: the card's own size.
    expect(fixture.componentInstance.printedSize()).toEqual({
      widthMm: 85,
      heightMm: 55,
    });
  });

  it('prints as tall as its content, at its paper width', async () => {
    const fixture = await draw({ ...DEFAULT_TICKETS.design, size: 'card' });
    // Drawn 340 px wide and 400 tall: 85 mm wide, so 100 mm tall.
    box = { width: 340, height: 400 };
    observed?.();
    expect(fixture.componentInstance.printedSize()).toEqual({
      widthMm: 85,
      heightMm: 100,
    });
    // Less content than the card: still the card.
    box = { width: 340, height: 100 };
    observed?.();
    expect(fixture.componentInstance.printedSize().heightMm).toBe(55);
  });

  it('makes a roll as long as it needs', async () => {
    const fixture = await draw(ticketPreset('receipt'));
    box = { width: 288, height: 576 };
    observed?.();
    expect(fixture.componentInstance.printedSize()).toEqual({
      widthMm: 72,
      heightMm: 144,
    });
  });
});

describe('tickets printed one to a page', () => {
  it('sizes the page for the largest ticket', () => {
    expect(largestSize([])).toBeNull();
    expect(
      largestSize([
        { widthMm: 85, heightMm: 55 },
        { widthMm: 85, heightMm: 71 },
      ]),
    ).toEqual({ widthMm: 85, heightMm: 71 });
    expect(ticketPageRule({ widthMm: 148, heightMm: 112 })).toBe(
      '@page { size: 148mm 112mm; margin: 0; }',
    );
  });

  it('sets the page while printing, and takes it all back after', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      const style = document.head.querySelector('style[data-gs-ticket-pages]');
      expect(style?.textContent).toBe(
        '@page { size: 148mm 112mm; margin: 0; }',
      );
      expect(document.body.classList).toContain(TICKET_PAGES_CLASS);
      expect(
        document.documentElement.style.getPropertyValue('--gs-print-h'),
      ).toBe('112mm');
    });
    printTicketPages({ widthMm: 148, heightMm: 112 });
    expect(print).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('afterprint'));
    expect(document.head.querySelector('style[data-gs-ticket-pages]')).toBe(
      null,
    );
    expect(document.body.classList).not.toContain(TICKET_PAGES_CLASS);
    expect(
      document.documentElement.style.getPropertyValue('--gs-print-h'),
    ).toBe('');
  });
});

describe('a ticket that reads like one (2026-12-22)', () => {
  const stub = ticketPreset('classic');

  it('says what each detail is, and keeps the time with its day', async () => {
    const fixture = await draw(stub);
    const el = fixture.nativeElement as HTMLElement;
    const label = (f: string) =>
      el.querySelector(`[data-field="${f}"] .lbl`)?.textContent?.trim();
    expect(label('when')).toBe('Séance');
    expect(label('zone')).toBe('Espace');
    expect(label('people')).toBe('Entrées');
    expect(label('price')).toBe('Prix');
    expect(label('name')).toBe('Au nom de');
    // The film is the ticket's title: no word over it.
    expect(el.querySelector('[data-field="film"] .lbl')).toBeNull();
    expect(
      el.querySelector('[data-field="when"] .tail')?.textContent?.trim(),
    ).toBe('· 21:00');
  });

  it('sets the short details side by side, and the logo by the name', async () => {
    const fixture = await draw(stub);
    const el = fixture.nativeElement as HTMLElement;
    const grid = el.querySelector('.details');
    expect(
      [...(grid?.querySelectorAll('[data-field]') ?? [])].map(
        (b) => (b as HTMLElement).dataset['field'],
      ),
    ).toEqual(['zone', 'people', 'price', 'name']);
    const head = el.querySelector('.head');
    expect(head?.querySelector('[data-field="logo"]')).not.toBeNull();
    expect(head?.querySelector('[data-field="brand"]')).not.toBeNull();
  });

  it('knows dark paper from light, for the logo', async () => {
    const light = await draw(stub);
    expect(
      (light.nativeElement as HTMLElement)
        .querySelector('.ticket')
        ?.getAttribute('data-paper'),
    ).toBe('light');
    const dark = await draw(ticketPreset('night'));
    expect(
      (dark.nativeElement as HTMLElement)
        .querySelector('.ticket')
        ?.getAttribute('data-paper'),
    ).toBe('dark');
  });
});
