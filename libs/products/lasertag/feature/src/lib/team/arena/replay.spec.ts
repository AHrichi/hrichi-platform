import type { MatchLog, TeamId } from '@ah/products/lasertag/domain';
import { Replay } from './replay';

const slot = (team: TeamId, label: string) =>
  ({ team, label, weapon: 'rifle', gearId: null }) as const;

/** Red walks two metres, tags blue, who comes back at the other end. */
const log: MatchLog = {
  v: 1,
  mode: 'team-deathmatch',
  durationS: 60,
  seed: 1,
  simulated: true,
  arena: { widthM: 10, lengthM: 10, measured: true },
  slots: [slot('red', 'Bot 1'), slot('blue', 'Bot 2')],
  events: [
    ['p', 0, 0, 10, 10],
    ['p', 0, 1, 80, 80],
    ['p', 1000, 0, 30, 10],
    ['p', 1000, 1, 80, 60],
    ['k', 1500, 0, 1, []],
    ['r', 4500, 1],
    ['p', 5000, 0, 30, 30],
    ['p', 5000, 1, 10, 80],
    ['e', 6000, 'red'],
  ],
};

describe('a game to watch', () => {
  const replay = new Replay(log);
  const at = (t: number, slot: number) =>
    replay.dots(t).find((d) => d.slot === slot);

  it('walks from one second to the next', () => {
    expect(at(0, 0)).toMatchObject({ x: 1, y: 1, team: 'red' });
    expect(at(500, 0)).toMatchObject({ x: 2, y: 1 });
    expect(at(1000, 0)).toMatchObject({ x: 3, y: 1 });
    expect(replay.endMs).toBe(6000);
  });

  it('fades who was tagged, until they are back at their base', () => {
    expect(at(1400, 1)?.out).toBeUndefined();
    expect(at(2000, 1)).toMatchObject({ x: 8, y: 6, out: true });
    // Back: at the base at once, not running across the arena.
    expect(at(4600, 1)).toMatchObject({ x: 1, y: 8 });
    expect(at(4600, 1)?.out).toBeUndefined();
  });

  it('counts a tag for the one who shot, from its moment on', () => {
    expect(replay.tagsOf('red', 1499)).toBe(0);
    expect(replay.tagsOf('red', 1500)).toBe(1);
    expect(replay.tagsOf('blue', 6000)).toBe(0);
  });
});
