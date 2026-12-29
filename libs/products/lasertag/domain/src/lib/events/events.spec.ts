import * as v from 'valibot';
import { ARENA_THEMES, themeOn, THEMES } from '../booking/themes';
import { phaseNow, WAY, type WayInput, wayPhases } from '../arena/way';
import {
  MANUAL_CHECKS,
  openingList,
  VENUE_CHECKS,
  WAY_CHECKS,
} from '../venue-admin';
import {
  type EventBody,
  EventBodySchema,
  eventProblem,
  isOver,
  isPushEndpoint,
  newsMessage,
  PushBodySchema,
  wrongParts,
} from './events';
import { eveningSum } from './evening';
import {
  featuresAt,
  isOpen,
  LAUNCH_FEATURES,
  LAUNCH_STEPS,
  launchStep,
  storedLaunch,
} from './launch';
import { featuredModes, modesFor } from '../match/first-games';
import { MODES } from '../match/log';
import {
  champion,
  drawGames,
  gamesIn,
  isPlayed,
  minutesFor,
  nextGame,
  startOf,
  storedTournament,
  tableOf,
  teamIn,
  type Tournament,
  TOURNAMENT_FORMATS,
  TOURNAMENT_LIMITS,
  tournamentProblem,
  TournamentSchema,
  type TournamentFormat,
  withScore,
} from './tournament';

const NOW = new Date('2027-05-01T12:00:00Z');

describe('launching step by step', () => {
  it('opens everything until someone chooses', () => {
    expect(storedLaunch(null)).toBeNull();
    expect(storedLaunch('nonsense')).toBeNull();
    expect(storedLaunch('["heatmap","moon"]')).toBeNull();
    expect(storedLaunch('["heatmap"]')).toEqual(['heatmap']);
    expect(LAUNCH_FEATURES.every((f) => isOpen(null, f))).toBe(true);
    expect(launchStep(null)).toBe(LAUNCH_STEPS.length - 1);
  });

  it('starts with two games, and keeps the map and booking for an own arena', () => {
    expect(featuresAt(0)).toEqual([]);
    expect(featuresAt(1)).toEqual(['leaderboard']);
    expect(featuresAt(2)).toEqual(['leaderboard', 'modes']);
    expect(featuresAt(LAUNCH_STEPS.length - 1)).toEqual([...LAUNCH_FEATURES]);
    expect(LAUNCH_FEATURES.slice(-2)).toEqual(['heatmap', 'booking']);
    for (let step = 0; step < LAUNCH_STEPS.length; step++) {
      expect(launchStep(featuresAt(step))).toBe(step);
    }
    // Friends without the leaderboard: still at the first step.
    expect(launchStep(['friends', 'clans'])).toBe(0);
    // Opened when the map came second: the leaderboard stays open.
    expect(launchStep(['heatmap', 'leaderboard'])).toBe(1);
  });

  it('plays two games until the others are open', () => {
    expect(modesFor(false)).toEqual(['team-deathmatch', 'free-for-all']);
    expect(modesFor(true)).toEqual(MODES);
    // A theme never puts forward a game that nobody can play yet.
    expect(featuredModes(['infection'], true)).toEqual(['infection']);
    expect(featuredModes(['infection'], false)).toEqual(['team-deathmatch']);
    expect(featuredModes(['infection', 'free-for-all'], false)).toEqual([
      'free-for-all',
    ]);
    expect(featuredModes([], true)).toEqual(['team-deathmatch']);
  });
});

describe('an event', () => {
  const body: EventBody = {
    kind: 'demo',
    title: 'First evening',
    place: 'The football field',
    mapUrl: null,
    start: '2027-05-08T18:00:00.000Z',
    hours: 3,
    places: 12,
    price: null,
    theme: 'circus',
    note: '',
  };
  const ok = (over: object) =>
    v.safeParse(EventBodySchema, { ...body, ...over }).success;

  it('needs a name, a place and a sensible time', () => {
    expect(ok({})).toBe(true);
    expect(ok({ title: '  a ' })).toBe(false);
    expect(ok({ place: '' })).toBe(false);
    expect(ok({ start: 'tomorrow' })).toBe(false);
    expect(ok({ hours: 2.25 })).toBe(false);
    expect(ok({ price: 5000 })).toBe(true);
    expect(ok({ theme: 'halloween' })).toBe(false);
    expect(ok({ mapUrl: 'https://maps.example/here' })).toBe(true);
    expect(ok({ mapUrl: 'http://maps.example/here' })).toBe(false);
    expect(ok({ mapUrl: 'javascript:alert(1)' })).toBe(false);
    expect(eventProblem(body, NOW)).toBeNull();
    expect(eventProblem({ ...body, start: '2027-05-01T08:00:00Z' }, NOW)).toBe(
      'event-past',
    );
    expect(
      eventProblem({ ...body, start: '2027-05-01T10:00:00Z' }, NOW),
    ).toBeNull();
    expect(eventProblem({ ...body, start: '2029-05-01T10:00:00Z' }, NOW)).toBe(
      'event-far',
    );
  });

  it('names each part that is not right yet, once', () => {
    expect(wrongParts(body)).toEqual([]);
    expect(
      wrongParts({ ...body, title: ' a ', place: '', price: -1, hours: 0.7 }),
    ).toEqual(['title', 'place', 'hours', 'price']);
    // Half an address and no "https": one part, two reasons.
    expect(wrongParts({ ...body, mapUrl: 'maps.example' })).toEqual(['mapUrl']);
    expect(wrongParts({ ...body, start: '' })).toEqual(['start']);
  });

  it('is over when it ended, unless it never happened', () => {
    const end = '2027-05-01T11:00:00Z';
    expect(isOver({ end, status: 'announced' }, NOW)).toBe(true);
    expect(isOver({ end, status: 'cancelled' }, NOW)).toBe(false);
    expect(
      isOver({ end: '2027-05-01T13:00:00Z', status: 'announced' }, NOW),
    ).toBe(false);
  });

  it('only ever sends to a browser maker’s own service', () => {
    for (const good of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ]) {
      expect(isPushEndpoint(good)).toBe(true);
    }
    for (const bad of [
      'http://fcm.googleapis.com/abc',
      'https://fcm.googleapis.com.example.org/abc',
      'https://notify.windows.com.example.org/',
      'https://evilpush.apple.com/',
      'https://fcm.googleapis.com:8443/abc',
      'https://me@fcm.googleapis.com/abc',
      'https://localhost/abc',
      'nonsense',
    ]) {
      expect(isPushEndpoint(bad)).toBe(false);
    }
    const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
    const endpoint = 'https://web.push.apple.com/abc';
    expect(v.safeParse(PushBodySchema, { endpoint, keys }).success).toBe(true);
    expect(
      v.safeParse(PushBodySchema, { endpoint, keys: { ...keys, auth: '!' } })
        .success,
    ).toBe(false);
  });
});

describe('what a phone shows', () => {
  const event = {
    id: 'e1',
    title: 'First evening',
    place: 'The beach car park',
    start: '2027-05-08T18:00:00Z',
  };
  const reader = { language: 'en', timezone: 'Africa/Tunis' } as const;

  it('says when and where, or what the manager wrote', () => {
    const shown = (text: string) =>
      newsMessage(event, { kind: 'cancelled', text }, reader).body;
    expect(shown('Too much wind tonight.')).toBe('Too much wind tonight.');
    expect(shown('')).toBe('Saturday 8 May at 19:00 · The beach car park');
  });

  it('shows at a glance that an evening is off', () => {
    const title = (kind: 'message' | 'cancelled') =>
      newsMessage(event, { kind, text: 'Sorry!' }, reader).title;
    expect(title('message')).toBe('First evening');
    expect(title('cancelled')).toBe('❌ First evening');
  });

  it('wakes a sleeping phone for a change, not for a new date', () => {
    const urgent = (['announced', 'message', 'cancelled'] as const).filter(
      (kind) => newsMessage(event, { kind, text: 'x' }, reader).urgent,
    );
    expect(urgent).toEqual(['message', 'cancelled']);
  });
});

describe('what an evening leaves', () => {
  it('waits for a price and a number of players', () => {
    expect(eveningSum({})).toBeNull();
    expect(eveningSum({ price: 10, place: 50 })).toBeNull();
    expect(eveningSum({ price: 0, players: 0 })).toEqual({
      cost: 0,
      income: 0,
      left: 0,
      even: null,
      back: null,
    });
  });

  it('adds up what it costs and brings, and when it pays', () => {
    const evening = {
      price: 10,
      players: 20,
      each: 2,
      place: 30,
      people: 20,
      transport: 4,
      power: 1,
      other: 1,
    };
    expect(eveningSum({ ...evening, spent: 1000 })).toEqual({
      cost: 96,
      income: 200,
      left: 104,
      even: 7,
      back: 10,
    });
    // Nothing spent, or nothing left: there is nothing to count back.
    expect(eveningSum(evening)?.back).toBeNull();
    expect(eveningSum({ ...evening, players: 3, spent: 1000 })).toMatchObject({
      left: -32,
      even: 7,
      back: null,
    });
  });

  it('gives the place its part of each ticket', () => {
    const evening = { price: 10, players: 40, share: 30, transport: 100 };
    expect(eveningSum(evening)).toEqual({
      cost: 220,
      income: 400,
      left: 180,
      even: 15,
      back: null,
    });
    // It can't keep more than the whole ticket.
    expect(eveningSum({ ...evening, share: 250 })).toMatchObject({
      left: -100,
      even: null,
    });
  });

  it('knows when no number of players is enough', () => {
    expect(
      eveningSum({ price: 5, players: 30, each: 5, place: 1 })?.even,
    ).toBeNull();
    // Nothing to pay for: the first player already brings something.
    expect(eveningSum({ price: 5, players: 1 })?.even).toBe(1);
  });

  it('does not ask for one more because of how computers count', () => {
    // To a computer 2.1 / 0.7 is a little more than 3.
    expect(eveningSum({ price: 0.7, players: 9, place: 2.1 })?.even).toBe(3);
  });
});

describe('arena themes', () => {
  it('have no dates, so they never start by themselves', () => {
    for (const theme of Object.values(ARENA_THEMES)) {
      expect(theme.windows).toEqual([]);
      expect(THEMES.map((t) => t.id)).not.toContain(theme.id);
    }
    expect(themeOn('2027-05-01', Object.values(ARENA_THEMES))).toBeNull();
  });
});

describe('a tournament', () => {
  const names = (n: number) => Array.from({ length: n }, (_, i) => `T${i + 1}`);
  const make = (format: TournamentFormat, n: number, seed = 7): Tournament => ({
    v: 1,
    format,
    teams: names(n),
    start: '2027-05-08T16:00:00.000Z',
    gameMin: 8,
    breakMin: 7,
    games: drawGames(format, n, seed),
  });
  /** Plays what is left: the lower number wins by its own rule. */
  const playAll = (t: Tournament) => {
    let next = nextGame(t);
    let guard = 0;
    while (next && guard++ < 200) {
      const [a, b] = [teamIn(t, next.a), teamIn(t, next.b)] as [number, number];
      t = withScore(t, next.id, a < b ? [20, 10] : [10, 20]);
      next = nextGame(t);
    }
    return t;
  };

  it('draws every format for every number of teams, and can finish it', () => {
    for (const format of TOURNAMENT_FORMATS) {
      const from =
        format === 'groups'
          ? TOURNAMENT_LIMITS.groupsFrom
          : TOURNAMENT_LIMITS.minTeams;
      for (let n = from; n <= TOURNAMENT_LIMITS.maxTeams; n++) {
        for (const seed of [1, 2, 3]) {
          const t = make(format, n, seed);
          const what = `${format} ${n} ${seed}`;
          expect(`${what} ${tournamentProblem(t)}`).toBe(`${what} null`);
          expect(v.safeParse(TournamentSchema, t).success).toBe(true);
          // Everyone gets a game.
          const seen = new Set(
            t.games.flatMap((g) =>
              [g.a, g.b].flatMap((s) => (s.from === 'draw' ? [s.team] : [])),
            ),
          );
          expect(`${what} ${seen.size}`).toBe(`${what} ${n}`);
          const done = playAll(t);
          expect(`${what} ${isPlayed(done)}`).toBe(`${what} true`);
          expect(`${what} ${champion(done)}`).toBe(`${what} 0`);
        }
      }
    }
  });

  it('has as many games as it should', () => {
    expect(gamesIn('league', 6)).toBe(15);
    // A cup: one game fewer than teams, and one for the third place.
    expect(gamesIn('knockout', 8)).toBe(8);
    expect(gamesIn('knockout', 3)).toBe(2);
    expect(gamesIn('knockout', 16)).toBe(16);
    // Two groups of four, two semi-finals, third place, final.
    expect(gamesIn('groups', 8)).toBe(16);
    expect(minutesFor(15, 8, 7)).toBe(218);
    expect(minutesFor(0, 8, 7)).toBe(0);
    const t = make('league', 4);
    expect(startOf(t, 0)).toBe(t.start);
    expect(startOf(t, 2)).toBe('2027-05-08T16:30:00.000Z');
  });

  it('lets teams rest between games when it can', () => {
    for (const n of [5, 6, 8]) {
      const t = make('league', n);
      let backToBack = 0;
      t.games.forEach((g, i) => {
        const before = t.games[i - 1];
        if (!before) return;
        const teams = [before.a, before.b, g.a, g.b].map((s) =>
          s.from === 'draw' ? s.team : -1,
        );
        if (new Set(teams).size < 4) backToBack += 1;
      });
      expect(backToBack).toBe(0);
    }
  });

  it('ranks by points, difference, tags, then the game between them', () => {
    const base = make('league', 3);
    const games: Tournament['games'] = [
      [0, 1, 10, 5],
      [1, 2, 10, 5],
      [2, 0, 10, 5],
    ].map(([a, b, x, y], i) => ({
      id: `g${i + 1}`,
      stage: 'league',
      group: null,
      a: { from: 'draw', team: a },
      b: { from: 'draw', team: b },
      score: [x, y],
    }));
    const circle = tableOf({ ...base, games }, null);
    expect(circle.map((r) => r.points)).toEqual([3, 3, 3]);
    const uneven = tableOf(
      {
        ...base,
        games: games.map((g, i) => (i === 1 ? { ...g, score: [12, 5] } : g)),
      },
      null,
    );
    expect(uneven[0]).toMatchObject({ team: 1, scored: 17, against: 15 });
    const level = tableOf(
      {
        ...base,
        games: games.map((g) => ({ ...g, score: [4, 4] })),
      },
      null,
    );
    expect(level.map((r) => [r.drawn, r.points])).toEqual([
      [2, 2],
      [2, 2],
      [2, 2],
    ]);
  });

  it('forgets later scores when a corrected one changes who plays', () => {
    const t = playAll(make('knockout', 4));
    const [first, , third, final] = t.games;
    expect([third.stage, final.stage]).toEqual(['third', 'final']);
    const same = withScore(t, first.id, [
      (first.score as number[])[0] + 1,
      (first.score as number[])[1],
    ]);
    expect(isPlayed(same)).toBe(true);
    const turned = withScore(t, first.id, [
      (first.score as number[])[1],
      (first.score as number[])[0],
    ]);
    expect(turned.games.map((g) => g.score !== null)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(champion(turned)).toBeNull();
    expect(nextGame(turned)?.stage).toBe('third');
    const back = withScore(t, first.id, null);
    expect(nextGame(back)?.id).toBe(first.id);
  });

  it('refuses what cannot be played', () => {
    const t = make('knockout', 4);
    expect(tournamentProblem({ ...t, teams: ['A', 'a', 'B', 'C'] })).toBe(
      'team-twice',
    );
    expect(tournamentProblem(make('groups', 6))).toBeNull();
    expect(tournamentProblem({ ...t, format: 'groups' })).toBe('too-few-teams');
    expect(tournamentProblem({ ...t, games: t.games.slice(1) })).toBe(
      'games-wrong',
    );
    expect(tournamentProblem({ ...t, games: [...t.games].reverse() })).toBe(
      'games-wrong',
    );
    expect(
      tournamentProblem({
        ...t,
        games: t.games.map((g) => ({ ...g, score: [3, 3] })),
      }),
    ).toBe('cup-draw');
    expect(storedTournament(JSON.stringify(t))).toEqual(t);
    expect(storedTournament('[]')).toBeNull();
  });
});

describe('from start to finish', () => {
  const nothing: WayInput = {
    checks: {},
    kits: 0,
    plans: 0,
    launch: null,
    phonesOn: false,
    events: [],
  };

  it('asks for every tick the server takes, once', () => {
    const steps = WAY.flatMap((p) => [...p.steps]);
    expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
    const manual = steps.filter((s) => !('seen' in s)).map((s) => s.id);
    expect([...manual].sort()).toEqual([...VENUE_CHECKS].sort());
    expect(MANUAL_CHECKS.length + WAY_CHECKS.length).toBe(VENUE_CHECKS.length);
  });

  it('starts on a table and ends with a company', () => {
    const phases = wayPhases(nothing);
    expect(phases.map((p) => p.id)).toEqual([
      'table',
      'prototypes',
      'friends',
      'paid',
      'regular',
      'arena',
      'company',
    ]);
    expect(phases.every((p) => p.left === p.lines.length)).toBe(true);
    expect(phaseNow(phases)?.id).toBe('table');

    const event = {
      kind: 'open',
      price: 10_000,
      theme: null,
      announced: true,
      over: true,
    } as const;
    const all = wayPhases({
      checks: Object.fromEntries(
        VENUE_CHECKS.map((id) => [id, '2027-04-01T00:00:00Z']),
      ),
      kits: 12,
      plans: 2,
      launch: featuresAt(LAUNCH_STEPS.length - 1),
      phonesOn: true,
      events: [
        { ...event, kind: 'demo', price: 0 },
        { ...event, kind: 'tournament', theme: 'circus' },
        event,
        event,
        event,
      ],
    });
    expect(all.flatMap((p) => p.lines).filter((l) => !l.done)).toEqual([]);
    expect(phaseNow(all)).toBeNull();
  });

  it('sees for itself what it can', () => {
    const phases = wayPhases({
      ...nothing,
      kits: 7,
      plans: 1,
      launch: [],
      events: [
        {
          kind: 'tournament',
          price: 5000,
          theme: null,
          announced: true,
          over: false,
        },
      ],
    });
    const done = phases
      .flatMap((p) => p.lines)
      .filter((l) => l.done)
      .map((l) => l.id);
    expect(done).toEqual([
      'two-kits',
      'six-kits',
      'launch-chosen',
      'tournament-announced',
      'first-plan',
    ]);
  });

  it('asks for no arena before people have paid to play', () => {
    const before = WAY.slice(
      0,
      WAY.findIndex((p) => p.id === 'arena'),
    );
    const steps = before.flatMap((p) => p.steps.map((s): string => s.id));
    for (const later of ['first-plan', 'land', 'materials', 'maps-open']) {
      expect(steps).not.toContain(later);
    }
    expect(steps).toContain('four-events');
  });

  it('counts the evenings people paid for, not the free ones', () => {
    const free = {
      kind: 'open',
      price: 0,
      theme: null,
      announced: true,
      over: true,
    } as const;
    const seen = (events: WayInput['events']) =>
      wayPhases({ ...nothing, events })
        .flatMap((p) => p.lines)
        .filter((l) => l.done)
        .map((l) => l.id);
    expect(seen([free, free, free, { ...free, price: null }])).toEqual([]);
    expect(seen([free, { ...free, price: 8000 }])).toEqual(['paid-evening']);
    expect(seen(Array(4).fill({ ...free, price: 8000 }))).toEqual([
      'paid-evening',
      'four-events',
    ]);
  });

  it('shares its ticks with the opening list', () => {
    const at = '2027-04-01T00:00:00Z';
    const checks = { insurance: at } as const;
    const line = wayPhases({ ...nothing, checks })
      .flatMap((p) => p.lines)
      .find((l) => l.id === 'insurance');
    expect(line).toMatchObject({ done: true, at });
    expect(
      openingList({
        maps: [],
        gear: [],
        calendarSet: false,
        teamSize: 1,
        checks,
      }).find((l) => l.id === 'insurance')?.done,
    ).toBe(true);
  });
});
