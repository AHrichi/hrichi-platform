import { describe, expect, it } from 'vitest';
import {
  type GateNight,
  type GateTicket,
  gateCounts,
  gateVerdict,
  type TicketScan,
  ticketCodeFrom,
} from './gate';

const NOW = Date.parse('2026-12-25T19:30:00Z');

function ticket(code: string, extra: Partial<GateTicket> = {}): GateTicket {
  return {
    code,
    seats: ['chairs:A1'],
    people: 2,
    name: 'Famille Ben Salah',
    status: 'booked',
    payBy: null,
    paid: true,
    totalMillimes: 24000,
    usedAt: null,
    ...extra,
  };
}

const night = (...tickets: GateTicket[]): GateNight => ({
  screeningId: 'night-1',
  title: 'Le Roi Lion',
  startsAt: '2026-12-25T20:00:00Z',
  fetchedAt: '2026-12-25T18:00:00Z',
  tickets,
});

const scan = (
  code: string,
  at: string,
  screeningId = 'night-1',
): TicketScan => ({
  id: `scan-${code}`,
  screeningId,
  code,
  at,
  device: 'gate-1',
  collectedMillimes: 0,
});

describe('reading a ticket code', () => {
  it('takes it from the ticket’s QR code, the page address', () => {
    expect(
      ticketCodeFrom('https://gabes.example/fr/billet?code=K7M2QX9A'),
    ).toBe('K7M2QX9A');
    expect(ticketCodeFrom('http://x.test/ar/billet?code=k7m2qx9a&x=1')).toBe(
      'K7M2QX9A',
    );
  });

  it('takes a code typed by hand, in any case, with spaces or a dash', () => {
    expect(ticketCodeFrom(' k7m2 qx9a ')).toBe('K7M2QX9A');
    expect(ticketCodeFrom('K7M2-QX9A')).toBe('K7M2QX9A');
  });

  it('refuses anything else: another QR code, a short code, letters it never uses', () => {
    for (const text of [
      '',
      'https://example.com/menu',
      'https://x.test/billet?code=SHORT',
      'K7M2QX9',
      // I, L, O, 0 and 1 are never in a code: they read like each other.
      'K7M2QX9O',
      'K7M2QX91',
      'not a url at all: http//',
    ]) {
      expect(ticketCodeFrom(text), text).toBeNull();
    }
  });
});

describe('the gate’s answer', () => {
  it('lets a paid ticket in, with nothing to collect', () => {
    expect(gateVerdict('K7M2QX9A', night(ticket('K7M2QX9A')), [], NOW)).toEqual(
      {
        kind: 'admit',
        ticket: ticket('K7M2QX9A'),
        toPay: false,
        due: 0,
      },
    );
  });

  it('asks for the money first on an unpaid ticket, its price when it has one', () => {
    const unpaid = ticket('K7M2QX9A', { paid: false });
    expect(gateVerdict('K7M2QX9A', night(unpaid), [], NOW)).toMatchObject({
      kind: 'admit',
      toPay: true,
      due: 24000,
    });
    const noPrice = ticket('K7M2QX9A', { paid: false, totalMillimes: null });
    expect(gateVerdict('K7M2QX9A', night(noPrice), [], NOW)).toMatchObject({
      kind: 'admit',
      toPay: true,
      due: null,
    });
  });

  it('says a ticket let in on this phone was used, and when', () => {
    const at = '2026-12-25T19:10:00Z';
    expect(
      gateVerdict(
        'K7M2QX9A',
        night(ticket('K7M2QX9A')),
        [scan('K7M2QX9A', at)],
        NOW,
      ),
    ).toMatchObject({ kind: 'used', at, here: true });
  });

  it('says a ticket another phone let in was used, from the list', () => {
    const used = ticket('K7M2QX9A', {
      status: 'used',
      usedAt: '2026-12-25T19:05:00Z',
    });
    expect(gateVerdict('K7M2QX9A', night(used), [], NOW)).toMatchObject({
      kind: 'used',
      at: '2026-12-25T19:05:00Z',
      here: false,
    });
  });

  it('refuses a cancelled ticket and one not paid in time', () => {
    expect(
      gateVerdict(
        'K7M2QX9A',
        night(ticket('K7M2QX9A', { status: 'cancelled' })),
        [],
        NOW,
      ).kind,
    ).toBe('cancelled');
    expect(
      gateVerdict(
        'K7M2QX9A',
        night(ticket('K7M2QX9A', { status: 'expired' })),
        [],
        NOW,
      ).kind,
    ).toBe('expired');
    // Its time ran out after the list was downloaded.
    const late = ticket('K7M2QX9A', {
      paid: false,
      payBy: '2026-12-25T19:00:00Z',
    });
    expect(gateVerdict('K7M2QX9A', night(late), [], NOW).kind).toBe('expired');
  });

  it('tells a ticket for another night from something that is no ticket', () => {
    expect(gateVerdict('K7M2QX9A', night(), [], NOW)).toEqual({
      kind: 'unknown',
      code: 'K7M2QX9A',
    });
    expect(gateVerdict('https://example.com', night(), [], NOW)).toEqual({
      kind: 'not-a-ticket',
    });
  });

  it('ignores this phone’s scans of other nights', () => {
    expect(
      gateVerdict(
        'K7M2QX9A',
        night(ticket('K7M2QX9A')),
        [scan('K7M2QX9A', '2026-12-24T19:00:00Z', 'night-0')],
        NOW,
      ).kind,
    ).toBe('admit');
  });
});

describe('the gate’s counts', () => {
  it('counts the tickets that can come and the people let in, here or elsewhere', () => {
    const list = night(
      ticket('AAAAAAAA', { people: 2 }),
      ticket('BBBBBBBB', { people: 3, status: 'used', usedAt: NOW.toString() }),
      ticket('CCCCCCCC', { people: 4, status: 'cancelled' }),
      ticket('DDDDDDDD', { people: 1 }),
      ticket('EEEEEEEE', {
        people: 5,
        paid: false,
        payBy: '2026-12-25T19:00:00Z',
      }),
    );
    expect(
      gateCounts(list, [scan('DDDDDDDD', '2026-12-25T19:20:00Z')], NOW),
    ).toEqual({
      tickets: 3,
      people: 6,
      ticketsIn: 2,
      peopleIn: 4,
    });
  });
});
