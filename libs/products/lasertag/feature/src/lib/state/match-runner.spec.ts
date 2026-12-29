import { TestBed } from '@angular/core/testing';
import {
  PLACEHOLDER_MAP_SIZE,
  type RosterEntry,
} from '@ah/products/lasertag/domain';
import { setupTeam } from '../testing/fake-backend';
import { BarqSession } from './barq-session';
import { GearLink } from './gear-link';
import { kitNumber, MatchRunner, type MatchSettings } from './match-runner';

const player = (n: number): RosterEntry => ({
  checkInId: `check-${n}`,
  wearer: { kind: 'player', id: `player-${n}` },
  name: `player_${n}`,
  vest: `V-0${n}`,
  blaster: `B-0${n}`,
  at: '2026-12-27T10:00:00Z',
});
const SETTINGS: MatchSettings = {
  mode: 'team-deathmatch',
  minutes: 5,
  bots: 0,
  weapon: 'rifle',
};

describe('a match that could not be saved', () => {
  it('is sent again as the same match', async () => {
    setupTeam();
    const uploadMatch = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ matchId: 'match-1' });
    vi.spyOn(TestBed.inject(BarqSession), 'api').mockResolvedValue({
      uploadMatch,
    } as never);
    const runner = TestBed.runInInjectionContext(() => new MatchRunner());
    runner.start('session-1', [player(1), player(2)], [], SETTINGS, {
      ...PLACEHOLDER_MAP_SIZE,
      measured: false,
    });
    // Nothing to send again while it is being played.
    await runner.saveAgain();
    expect(uploadMatch).not.toHaveBeenCalled();

    runner.skip();
    await vi.waitFor(() => expect(runner.state()).toBe('failed'));
    expect(runner.matchId()).toBeNull();

    await runner.saveAgain();
    expect(runner.state()).toBe('saved');
    expect(runner.matchId()).toBe('match-1');
    // The service tells a repeat by these: one match, however often sent.
    expect(uploadMatch.mock.calls[1]).toEqual(uploadMatch.mock.calls[0]);

    await runner.saveAgain();
    expect(uploadMatch).toHaveBeenCalledTimes(2);
  });
});

describe('a match played by the gear', () => {
  it('reads a kit’s number from its sticker', () => {
    expect(kitNumber('V-07')).toBe(7);
    expect(kitNumber('V-40')).toBe(40);
    expect(kitNumber('B-07')).toBeNull();
    expect(kitNumber('V-00')).toBeNull();
  });

  it('starts only with a gateway and two players', async () => {
    setupTeam();
    const runner = TestBed.runInInjectionContext(() => new MatchRunner());
    const link = TestBed.inject(GearLink);
    const start = (n: number) =>
      runner.startByGear(
        'session-1',
        Array.from({ length: n }, (_, i) => player(i + 1)),
        [],
        SETTINGS,
        { ...PLACEHOLDER_MAP_SIZE, measured: false },
      );
    expect(start(2)).toBe(false);
    await link.connectPretend([1, 2]);
    expect(start(1)).toBe(false);
    expect(runner.state()).toBe('setup');

    expect(start(2)).toBe(true);
    expect(runner.state()).toBe('playing');
    expect(runner.byGear()).toBe(true);
    // Both kits were told their team, and the arena that the match is on.
    const orders = link.lines().filter((l) => l.out);
    expect(orders.length).toBeGreaterThanOrEqual(3);
    await link.disconnect();
  });
});
