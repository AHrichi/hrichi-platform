import { signTicket, verifyTicket } from './board-ticket';
import {
  can,
  canSetRole,
  clanCareer,
  clanLevel,
  clanNameProblem,
  clanTagKey,
  clanTagProblem,
  joinProblem,
  transferWindow,
} from './clans';
import { moderate, moderateMessage } from './moderation';
import { applyOp, type BoardState, boardSummary, EMPTY_BOARD } from './tactics';

const SECRET = 'a-test-secret-that-is-long-enough-for-hmac';
const at = (iso: string) => new Date(iso);

describe('clan names', () => {
  it('takes short tags in Latin or Arabic letters, unique by fold', () => {
    expect(clanTagProblem('brq')).toBeNull();
    expect(clanTagProblem('B')).toBe('too-short');
    expect(clanTagProblem('TOOLONG')).toBe('too-long');
    expect(clanTagProblem('A-B')).toBe('characters');
    expect(clanTagProblem('برق')).toBeNull();
    expect(clanTagKey('brq')).toBe(clanTagKey('BRQ'));
    expect(clanTagKey('أسد')).toBe(clanTagKey('اسد'));
  });

  it('refuses insulting names', () => {
    expect(clanNameProblem('Lightning Wolves')).toBeNull();
    expect(clanNameProblem('Shitstorm')).toBe('blocked');
    expect(clanNameProblem('Les Salopes')).toBe('blocked');
  });
});

describe('roles', () => {
  it('lets officers run the clan and everyone talk', () => {
    expect(can('officer', 'invite')).toBe(true);
    expect(can('member', 'invite')).toBe(false);
    expect(can('recruit', 'chat')).toBe(true);
  });

  it('only lets someone above both the old and new role change it', () => {
    expect(canSetRole('officer', 'recruit', 'member')).toBe(true);
    expect(canSetRole('officer', 'member', 'officer')).toBe(false);
    expect(canSetRole('officer', 'officer', null)).toBe(false);
    expect(canSetRole('leader', 'officer', null)).toBe(true);
    expect(canSetRole('leader', 'member', 'leader')).toBe(true);
    expect(canSetRole('member', 'recruit', null)).toBe(false);
  });
});

describe('transfers', () => {
  // Season 1 starts Monday 2 November 2026.
  it('opens in the first and fifth week of each season', () => {
    expect(transferWindow(at('2026-11-03T12:00:00Z'))).toEqual({
      open: true,
      until: '2026-11-09T00:00:00.000Z',
    });
    expect(transferWindow(at('2026-11-20T12:00:00Z'))).toEqual({
      open: false,
      until: '2026-11-30T00:00:00.000Z',
    });
    expect(transferWindow(at('2026-12-01T00:00:00Z')).open).toBe(true);
    expect(transferWindow(at('2026-12-10T00:00:00Z'))).toEqual({
      open: false,
      until: '2026-12-28T00:00:00.000Z',
    });
  });

  it('refuses a second clan, a closed window, a cooldown and a full clan', () => {
    const base = {
      now: at('2026-12-01T10:00:00Z'),
      inClan: false,
      lastLeftAt: null,
      clanSize: 5,
    };
    expect(joinProblem(base)).toBeNull();
    expect(joinProblem({ ...base, inClan: true })).toBe('in-clan');
    expect(joinProblem({ ...base, lastLeftAt: '2026-11-28T10:00:00Z' })).toBe(
      'cooldown',
    );
    expect(joinProblem({ ...base, now: at('2026-12-10T10:00:00Z') })).toBe(
      'window-closed',
    );
    expect(
      joinProblem({ ...base, now: at('2026-12-10T10:00:00Z'), founding: true }),
    ).toBeNull();
    expect(joinProblem({ ...base, clanSize: 30 })).toBe('full');
  });

  it('keeps every stint in the career, newest first, by season', () => {
    const lines = clanCareer(
      [
        {
          clanId: 'a',
          tag: 'ABC',
          name: 'Alpha',
          joinedAt: '2026-11-03T00:00:00Z',
          leftAt: '2027-01-05T00:00:00Z',
        },
        {
          clanId: 'x',
          tag: 'XYZ',
          name: 'Xray',
          joinedAt: '2027-02-23T00:00:00Z',
          leftAt: null,
        },
      ],
      at('2027-03-01T00:00:00Z'),
    );
    expect(
      lines.map((l) => [l.tag, l.fromSeason, l.toSeason, l.current]),
    ).toEqual([
      ['XYZ', 3, 3, true],
      ['ABC', 1, 2, false],
    ]);
    expect([clanLevel(0), clanLevel(2000), clanLevel(8000)]).toEqual([1, 2, 3]);
  });
});

describe('moderation', () => {
  it('lets ordinary talk through, in three languages', () => {
    for (const ok of [
      'See you Saturday at 5, bring water',
      'On se retrouve samedi ?',
      'نلتقي السبت إن شاء الله',
      'yezzi mel klem, ya3tik essa7a',
      'Scunthorpe and Nikola are fine',
    ]) {
      expect(moderate(ok), ok).toBeNull();
      expect(moderateMessage(ok), ok).toBeNull();
    }
  });

  it('catches insults and their disguises', () => {
    for (const bad of [
      'fuck you',
      'FUUUUCK',
      'f.u.c.k',
      'sh1t',
      'espèce de connard',
      'ya 9a7ba',
      'zebi',
      'يا قحبة',
      'كلام زبي',
    ]) {
      expect(moderate(bad), bad).toBe('blocked');
    }
  });

  it('keeps contact details out of chat', () => {
    for (const contact of [
      'add me 22 345 678',
      'www.example.com',
      'mail me at nour@example.com',
      'my insta is nour.tn',
      'https://example.org/x',
    ]) {
      expect(moderateMessage(contact), contact).toBe('contact');
    }
  });
});

describe('the tactic board', () => {
  it('adds, moves, removes and clears, counting versions', () => {
    let board: BoardState = EMPTY_BOARD;
    const apply = (op: Parameters<typeof applyOp>[1]) => {
      const next = applyOp(board, op);
      if (typeof next === 'string') throw new Error(next);
      board = next;
    };
    apply({
      op: 'add',
      item: { id: 'mark1', kind: 'marker', tone: 'ally', x: 100, y: 100 },
    });
    apply({
      op: 'add',
      item: {
        id: 'arr01',
        kind: 'arrow',
        tone: 'enemy',
        x: 0,
        y: 0,
        x2: 900,
        y2: 900,
      },
    });
    apply({ op: 'move', id: 'arr01', x: 200, y: 200 });
    expect(board.items[1]).toMatchObject({
      x: 200,
      y: 200,
      x2: 1000,
      y2: 1000,
    });
    expect(boardSummary(board).marker.ally).toBe(1);
    expect(applyOp(board, { op: 'remove', id: 'nope0' })).toBe('missing');
    expect(
      applyOp(board, {
        op: 'add',
        item: { id: 'mark1', kind: 'marker', tone: 'enemy', x: 0, y: 0 },
      }),
    ).toBe('duplicate');
    apply({ op: 'remove', id: 'mark1' });
    apply({ op: 'clear' });
    expect(board).toEqual({ version: 5, items: [] });
  });

  it('stops at its item limit', () => {
    const full: BoardState = {
      version: 1,
      items: Array.from({ length: 120 }, (_, i) => ({
        id: `m${String(i).padStart(4, '0')}`,
        kind: 'marker' as const,
        tone: 'ally' as const,
        x: 1,
        y: 1,
      })),
    };
    expect(
      applyOp(full, {
        op: 'add',
        item: { id: 'extra', kind: 'marker', tone: 'ally', x: 1, y: 1 },
      }),
    ).toBe('full');
  });
});

describe('board tickets', () => {
  const meeting = '0b5e7c1e-6d39-4a5f-9a1c-2f6f3b3d7a10';
  const player = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
  it('admit one player to one meeting, for two minutes', async () => {
    const now = at('2026-12-01T10:00:00Z');
    const ticket = await signTicket(SECRET, {
      meetingId: meeting,
      playerId: player,
      expiresAt: new Date(now.getTime() + 120_000),
    });
    expect((await verifyTicket(SECRET, ticket, meeting, now))?.playerId).toBe(
      player,
    );
    expect(await verifyTicket(SECRET, ticket, player, now)).toBeNull();
    expect(
      await verifyTicket(
        SECRET,
        ticket,
        meeting,
        new Date(now.getTime() + 121_000),
      ),
    ).toBeNull();
    expect(await verifyTicket(SECRET, `${ticket}x`, meeting, now)).toBeNull();
  });
});
