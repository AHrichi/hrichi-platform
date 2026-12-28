import * as v from 'valibot';
import { seededRandom } from '../match/simulate';

/**
 * A tournament in one arena (ADR-0070): the draw, the timetable, the table
 * and who plays next. It is one small document. Everything but the names
 * and the scores follows from the draw, so a phone can work it all out and
 * a corrected score corrects what comes after it.
 */
export const TOURNAMENT_FORMATS = ['league', 'groups', 'knockout'] as const;
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];

export const TOURNAMENT_LIMITS = {
  minTeams: 3,
  maxTeams: 16,
  /** Fewer teams play a league: two groups would be too small. */
  groupsFrom: 6,
  name: 24,
  score: 999,
} as const;

const whole = (min: number, max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const gameId = v.pipe(v.string(), v.regex(/^g\d{1,3}$/));

/** Who plays: a team, or whoever comes out of a game or a group. */
const SeatSchema = v.variant('from', [
  v.object({
    from: v.literal('draw'),
    team: whole(0, TOURNAMENT_LIMITS.maxTeams - 1),
  }),
  v.object({ from: v.literal('winner'), game: gameId }),
  v.object({ from: v.literal('loser'), game: gameId }),
  v.object({
    from: v.literal('group'),
    group: whole(0, 3),
    /** 0 for the first. */
    place: whole(0, 1),
  }),
]);
export type Seat = v.InferOutput<typeof SeatSchema>;

export const STAGES = [
  'league',
  'group',
  'last16',
  'quarter',
  'semi',
  'third',
  'final',
] as const;
export type Stage = (typeof STAGES)[number];

const scoreValue = whole(0, TOURNAMENT_LIMITS.score);
export const TournamentSchema = v.object({
  v: v.literal(1),
  format: v.picklist(TOURNAMENT_FORMATS),
  teams: v.pipe(
    v.array(
      v.pipe(
        v.string(),
        v.trim(),
        v.minLength(1),
        v.maxLength(TOURNAMENT_LIMITS.name),
      ),
    ),
    v.minLength(TOURNAMENT_LIMITS.minTeams),
    v.maxLength(TOURNAMENT_LIMITS.maxTeams),
  ),
  start: v.pipe(v.string(), v.maxLength(40), v.isoTimestamp()),
  gameMin: whole(2, 30),
  /** To clear the arena, hand over the gear and explain. */
  breakMin: whole(0, 30),
  games: v.pipe(
    v.array(
      v.object({
        id: gameId,
        stage: v.picklist(STAGES),
        group: v.nullable(whole(0, 3)),
        a: SeatSchema,
        b: SeatSchema,
        score: v.nullable(v.tuple([scoreValue, scoreValue])),
      }),
    ),
    v.maxLength(130),
  ),
});
export type Tournament = v.InferOutput<typeof TournamentSchema>;
export type Fixture = Tournament['games'][number];

export const TournamentBodySchema = v.object({
  /** What the sender last read; an older one is refused. */
  rev: whole(0, 1_000_000),
  tournament: v.nullable(TournamentSchema),
});
export interface TournamentView {
  readonly rev: number;
  readonly tournament: Tournament | null;
}

type Pair = readonly [number, number];

/** Everyone against everyone, in rounds where nobody plays twice. */
function rounds(teams: readonly number[]): Pair[] {
  const ring: (number | null)[] =
    teams.length % 2 === 0 ? [...teams] : [...teams, null];
  const pairs: Pair[] = [];
  for (let r = 0; r < ring.length - 1; r++) {
    for (let i = 0; i < ring.length / 2; i++) {
      const [a, b] = [ring[i], ring[ring.length - 1 - i]];
      if (a !== null && b !== null) pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    ring.splice(1, 0, ring.pop() as number | null);
  }
  return pairs;
}

/** Puts games in an order that lets everyone rest as long as it can. */
function rested<T extends { readonly pair: Pair }>(games: readonly T[]): T[] {
  const left = [...games];
  const last = new Map<number, number>();
  const order: T[] = [];
  while (left.length > 0) {
    let best = 0;
    let longest = -Infinity;
    left.forEach(({ pair }, i) => {
      const waits = pair.map((t) => order.length - (last.get(t) ?? -99));
      // The one who waited least decides; then the one who waited most.
      const wait = Math.min(...waits) * 1000 + Math.max(...waits);
      if (wait > longest) {
        best = i;
        longest = wait;
      }
    });
    const [next] = left.splice(best, 1);
    for (const team of next.pair) last.set(team, order.length);
    order.push(next);
  }
  return order;
}

const drawn = (team: number): Seat => ({ from: 'draw', team });

const STAGE_OF: Readonly<Record<number, Stage>> = {
  2: 'final',
  4: 'semi',
  8: 'quarter',
  16: 'last16',
};

/** Rounds of a cup, from the seats of the first one; null is a bye. */
function cup(seats: readonly (Seat | null)[], from: number): Fixture[] {
  const games: Fixture[] = [];
  let now = [...seats];
  while (now.length > 1) {
    const stage = STAGE_OF[now.length];
    const next: (Seat | null)[] = [];
    for (let i = 0; i < now.length; i += 2) {
      const [a, b] = [now[i], now[i + 1]];
      if (!a || !b) {
        next.push(a ?? b);
        continue;
      }
      const id = `g${from + games.length}`;
      next.push({ from: 'winner', game: id });
      games.push({ id, stage, group: null, a, b, score: null });
    }
    if (stage === 'semi') {
      const semis = games.filter((g) => g.stage === 'semi');
      if (semis.length === 2) {
        games.push({
          id: `g${from + games.length}`,
          stage: 'third',
          group: null,
          a: { from: 'loser', game: semis[0].id },
          b: { from: 'loser', game: semis[1].id },
          score: null,
        });
      }
    }
    now = next;
  }
  return games;
}

export const groupCount = (teams: number) => (teams > 10 ? 4 : 2);

/** The games of a tournament, the teams placed by lot. */
export function drawGames(
  format: TournamentFormat,
  teams: number,
  seed: number,
): Fixture[] {
  const random = seededRandom(seed);
  const lot = Array.from({ length: teams }, (_, i) => i);
  for (let i = lot.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [lot[i], lot[j]] = [lot[j], lot[i]];
  }
  const everyone = (
    among: readonly number[],
    stage: 'league' | 'group',
    group: number | null,
  ) => rounds(among).map((pair) => ({ pair, stage, group }));
  const numbered = (games: readonly ReturnType<typeof everyone>[number][]) =>
    rested(games).map(({ pair, stage, group }, i): Fixture => ({
      id: `g${i + 1}`,
      stage,
      group,
      a: drawn(pair[0]),
      b: drawn(pair[1]),
      score: null,
    }));

  if (format === 'league') return numbered(everyone(lot, 'league', null));
  if (format === 'groups') {
    const count = groupCount(teams);
    const groups = Array.from({ length: count }, (_, g) =>
      lot.filter((_team, i) => i % count === g),
    );
    const first = numbered(
      groups.flatMap((among, g) => everyone(among, 'group', g)),
    );
    const seat = (group: number, place: number): Seat => ({
      from: 'group',
      group,
      place,
    });
    const four =
      count === 2
        ? [seat(0, 0), seat(1, 1), seat(1, 0), seat(0, 1)]
        : [seat(0, 0), seat(1, 0), seat(2, 0), seat(3, 0)];
    return [...first, ...cup(four, first.length + 1)];
  }
  const size = [4, 8, 16].find((n) => n >= teams) ?? 16;
  // Byes are spread out: one per pair, never two that would meet.
  const seats: (Seat | null)[] = Array.from({ length: size }, () => null);
  lot.forEach((team, i) => {
    const at = i < size / 2 ? i * 2 : (i - size / 2) * 2 + 1;
    seats[at] = drawn(team);
  });
  return cup(seats, 1);
}

export function gamesIn(format: TournamentFormat, teams: number): number {
  return drawGames(format, teams, 1).length;
}

/** Whole minutes from the first game to the end of the last. */
export function minutesFor(
  games: number,
  gameMin: number,
  breakMin: number,
): number {
  return games === 0 ? 0 : games * gameMin + (games - 1) * breakMin;
}

/** When a game starts, if every game before it kept to time. */
export function startOf(t: Tournament, index: number): string {
  const at = Date.parse(t.start) + index * (t.gameMin + t.breakMin) * 60_000;
  return new Date(at).toISOString();
}

export interface TableRow {
  readonly team: number;
  readonly played: number;
  readonly won: number;
  readonly drawn: number;
  readonly lost: number;
  readonly scored: number;
  readonly against: number;
  readonly points: number;
}

/** Three points for a win, one for a draw. */
export const POINTS = { win: 3, draw: 1 } as const;

/** The table of the league, or of a group: best first. */
export function tableOf(t: Tournament, group: number | null): TableRow[] {
  const games = t.games.filter(
    (g) => g.group === group && (g.stage === 'league' || g.stage === 'group'),
  );
  const rows = new Map<number, { -readonly [K in keyof TableRow]: number }>();
  const row = (team: number) => {
    let found = rows.get(team);
    if (!found) {
      found = {
        team,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        scored: 0,
        against: 0,
        points: 0,
      };
      rows.set(team, found);
    }
    return found;
  };
  const between = new Map<string, number>();
  for (const g of games) {
    if (g.a.from !== 'draw' || g.b.from !== 'draw') continue;
    const sides = [row(g.a.team), row(g.b.team)] as const;
    const score = g.score;
    if (!score) continue;
    sides.forEach((side, i) => {
      const [mine, theirs] = i === 0 ? score : [score[1], score[0]];
      side.played += 1;
      side.scored += mine;
      side.against += theirs;
      if (mine > theirs) {
        side.won += 1;
        side.points += POINTS.win;
      } else if (mine === theirs) {
        side.drawn += 1;
        side.points += POINTS.draw;
      } else {
        side.lost += 1;
      }
      between.set(`${side.team}:${sides[1 - i].team}`, mine - theirs);
    });
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.scored - b.against - (a.scored - a.against) ||
      b.scored - a.scored ||
      (between.get(`${b.team}:${a.team}`) ?? 0) ||
      a.team - b.team,
  );
}

/** Who sits here, once it is known. */
export function teamIn(t: Tournament, seat: Seat): number | null {
  switch (seat.from) {
    case 'draw':
      return seat.team;
    case 'group': {
      const games = t.games.filter((g) => g.group === seat.group);
      if (games.length === 0 || games.some((g) => !g.score)) return null;
      return tableOf(t, seat.group)[seat.place]?.team ?? null;
    }
    default: {
      const game = t.games.find((g) => g.id === seat.game);
      if (!game?.score || game.score[0] === game.score[1]) return null;
      const first = game.score[0] > game.score[1];
      const won = seat.from === 'winner';
      return teamIn(t, first === won ? game.a : game.b);
    }
  }
}

/** A cup game needs a winner; a league game may end level. */
export const mayDraw = (stage: Stage) =>
  stage === 'league' || stage === 'group';

/**
 * Writes a score, or takes it back. When that changes who plays a later
 * game, that game's score goes too: it was played by other teams.
 */
export function withScore(
  t: Tournament,
  id: string,
  score: readonly [number, number] | null,
): Tournament {
  const seats = (of: Tournament) =>
    new Map(
      of.games.map((g) => [g.id, `${teamIn(of, g.a)}:${teamIn(of, g.b)}`]),
    );
  const before = seats(t);
  let next: Tournament = {
    ...t,
    games: t.games.map((g) =>
      g.id === id ? { ...g, score: score ? [score[0], score[1]] : null } : g,
    ),
  };
  for (;;) {
    const after = seats(next);
    const stale = next.games.find(
      (g) => g.id !== id && g.score && after.get(g.id) !== before.get(g.id),
    );
    if (!stale) return next;
    next = {
      ...next,
      games: next.games.map((g) =>
        g.id === stale.id ? { ...g, score: null } : g,
      ),
    };
  }
}

/** The first game without a score whose two teams are known. */
export function nextGame(t: Tournament): Fixture | null {
  return (
    t.games.find(
      (g) => !g.score && teamIn(t, g.a) !== null && teamIn(t, g.b) !== null,
    ) ?? null
  );
}

export const isPlayed = (t: Tournament) => t.games.every((g) => g.score);

/** Who won it all, once it is over. */
export function champion(t: Tournament): number | null {
  if (!isPlayed(t)) return null;
  const final = t.games.find((g) => g.stage === 'final');
  return final
    ? teamIn(t, { from: 'winner', game: final.id })
    : (tableOf(t, null)[0]?.team ?? null);
}

/** What a well-formed tournament still gets wrong. */
export function tournamentProblem(
  t: Tournament,
): 'team-twice' | 'too-few-teams' | 'games-wrong' | 'cup-draw' | null {
  const names = t.teams.map((n) => n.toLocaleLowerCase());
  if (new Set(names).size !== names.length) return 'team-twice';
  if (t.format === 'groups' && t.teams.length < TOURNAMENT_LIMITS.groupsFrom) {
    return 'too-few-teams';
  }
  if (
    t.games.some(
      (g) => g.score && !mayDraw(g.stage) && g.score[0] === g.score[1],
    )
  ) {
    return 'cup-draw';
  }
  const earlier = new Set<string>();
  const known = (seat: Seat) => {
    if (seat.from === 'draw') return seat.team < t.teams.length;
    if (seat.from === 'group') return t.format === 'groups';
    return earlier.has(seat.game);
  };
  for (const g of t.games) {
    if (earlier.has(g.id) || !known(g.a) || !known(g.b)) return 'games-wrong';
    if ((g.stage === 'group') !== (g.group !== null)) return 'games-wrong';
    earlier.add(g.id);
  }
  return t.games.length === gamesIn(t.format, t.teams.length)
    ? null
    : 'games-wrong';
}

/** A stored tournament, or null if it is missing or unreadable. */
export function storedTournament(json: string | null): Tournament | null {
  if (!json) return null;
  try {
    const parsed = v.safeParse(TournamentSchema, JSON.parse(json));
    return parsed.success ? parsed.output : null;
  } catch {
    return null;
  }
}
