import {
  type EventBody,
  featuresAt,
  FIRST_VENUE_BOOKING,
  LAUNCH_STEPS,
  localDay,
  momentOf,
  type VenueCheck,
} from '@ah/products/lasertag/domain';
import { readyMade } from '@ah/products/lasertag/domain/arena';
import {
  drawGames,
  type Tournament,
  withScore,
} from '@ah/products/lasertag/domain/tournament';
import type { LasertagService } from '@ah/products/lasertag/server/in-browser';

/**
 * The evenings of the made-up venue (ADR-0070, ADR-0073): one with friends
 * weeks ago, four that people paid for, a tournament that is being played
 * right now, the next evening to come to, and one the manager is still
 * preparing.
 */
export interface Cast {
  readonly service: LasertagService;
  readonly venue: string;
  readonly token: (handle: string) => string | null;
  readonly manager: string;
  readonly gameMaster: string;
}

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const PLACE = 'The beach car park, beside the lighthouse';

/** Phones that ring here ring nowhere: the demo only counts them. */
export const PRETEND_PUSH = {
  publicKey: 'the-demo-rings-no-phone',
  send: async () => 'sent' as const,
};

/** What the team has done so far: it is playing its first cup. */
const DONE: readonly VenueCheck[] = [
  'partners-page',
  'law-asked',
  'parts-bought',
  'first-hit',
  'range-night',
  'toy-law',
  'shell-printed',
  'stats-tried',
  'place-lent',
  'place-walked',
  'players-asked',
  'minors-law',
  'place-agreed',
  'insurance',
  'fire-safety',
  'gear-test',
  'gear-care',
  'own-company',
  'rehearsal',
];

/** The evenings people paid for, by the day of the season they were on. */
const PAID: readonly (readonly [string, number])[] = [
  ['First open evening', 5],
  ['Second open evening', 9],
  ['Third open evening', 13],
  ['Fourth open evening', 17],
];

const TEAMS = [
  'Lightning Wolves',
  'Nova Carthage',
  'Medina Foxes',
  'Sea Hawks',
  'Sahara Storm',
  'Night Owls',
  'Blue Panthers',
  'Les Invincibles',
];
/** The games played so far. */
const SCORES: readonly (readonly [number, number])[] = [
  [14, 9],
  [11, 11],
  [7, 16],
  [12, 10],
  [15, 8],
  [9, 13],
];

const evening = (at: number, days: number) =>
  momentOf(
    localDay(new Date(at + days * DAY), FIRST_VENUE_BOOKING),
    '19:00',
    FIRST_VENUE_BOOKING,
  ) ?? '';

async function plan(cast: Cast, body: EventBody): Promise<string> {
  const view = await cast.service.createEvent(
    cast.token(cast.manager),
    cast.venue,
    body,
  );
  const made = view.events.find((e) => e.title === body.title);
  if (!made) throw new Error(`No event ${body.title}`);
  return made.id;
}

/** Announces it, wakes every phone, and some say they are coming. */
async function announce(
  { service, token, manager }: Cast,
  id: string,
  going: readonly string[],
): Promise<void> {
  const view = await service.announce(token(manager), id);
  const news = view.events.find((e) => e.id === id)?.news[0];
  if (news) await service.pushNews(token(manager), news.id);
  for (const handle of going) {
    await service.setGoing(token(handle), id, { on: true });
  }
}

/** The season's first days: friends try the game, and ask for more. */
export async function firstEvening(
  cast: Cast,
  seasonStart: number,
  today: Date,
  friends: readonly string[],
): Promise<void> {
  const { service, token, venue } = cast;
  // Announced before anyone follows, so no inbox fills with old evenings.
  // A season that began this week has had none yet.
  for (const [title, day] of PAID) {
    if (seasonStart + (day + 1) * DAY > today.getTime()) break;
    const paid = await plan(cast, {
      kind: 'open',
      title,
      place: PLACE,
      mapUrl: null,
      start: evening(seasonStart, day),
      hours: 3,
      places: 24,
      price: FIRST_VENUE_BOOKING.prices.open,
      theme: null,
      note: '',
    });
    await announce(cast, paid, []);
  }
  const id = await plan(cast, {
    kind: 'demo',
    title: 'First evening with friends',
    place: PLACE,
    mapUrl: null,
    start: evening(seasonStart, 1),
    hours: 3,
    places: 12,
    price: 0,
    theme: null,
    note: 'Come and try the game, then tell us what to change.',
  });
  await announce(cast, id, friends);
  for (const [i, handle] of friends.entries()) {
    await service.follow(token(handle), venue, { on: true });
    // Some let their phone ring too.
    if (i % 2 === 0) {
      await service.pushOn(token(handle), {
        endpoint: `https://fcm.googleapis.com/fcm/send/demo-${handle}`,
        keys: { p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) },
      });
    }
  }
}

/** Yesterday: the way so far, two arenas drawn, and the evenings ahead. */
export async function eveningsAhead(
  cast: Cast,
  today: Date,
  going: readonly string[],
): Promise<string> {
  const { service, token, venue } = cast;
  const boss = token(cast.manager);
  for (const check of DONE) {
    await service.setCheck(boss, venue, { check, done: true });
  }
  for (const id of ['starter', 'zigzag'] as const) {
    await service.saveArena(boss, venue, {
      id: null,
      plan: readyMade(id).plan,
    });
  }
  await service.setLaunch(boss, venue, {
    features: featuresAt(LAUNCH_STEPS.length - 1),
  });

  // An hour and a quarter in, on a round five minutes.
  const round = 5 * MIN;
  const start = Math.floor((today.getTime() - 75 * MIN) / round) * round;
  const cup = await plan(cast, {
    kind: 'tournament',
    title: 'BARQ Cup',
    place: PLACE,
    mapUrl: 'https://www.openstreetmap.org/#map=17/36.8785/10.3247',
    start: new Date(start).toISOString(),
    hours: 4,
    places: 48,
    price: FIRST_VENUE_BOOKING.prices.open,
    theme: null,
    note: 'Eight teams of six. Come with yours, or alone: we find you one.',
  });
  await announce(cast, cup, going);
  await service.sendNews(boss, cup, {
    text: 'Come a quarter of an hour early, with closed shoes.',
  });
  await service.saveTournament(token(cast.gameMaster), cup, {
    rev: 0,
    tournament: {
      v: 1,
      format: 'groups',
      teams: TEAMS,
      start: new Date(start).toISOString(),
      gameMin: 8,
      breakMin: 4,
      games: drawGames('groups', TEAMS.length, 7),
    },
  });

  const next = await plan(cast, {
    kind: 'open',
    title: 'Open evening under the stars',
    place: PLACE,
    mapUrl: null,
    start: evening(today.getTime(), 5),
    hours: 3,
    places: 36,
    price: FIRST_VENUE_BOOKING.prices.open,
    theme: null,
    note: '',
  });
  await announce(cast, next, going.slice(0, 2));
  await plan(cast, {
    kind: 'open',
    title: 'Circus evening',
    place: PLACE,
    mapUrl: null,
    start: evening(today.getTime(), 12),
    hours: 3,
    places: 36,
    price: null,
    theme: 'circus',
    note: '',
  });
  return cup;
}

/** The cup so far, written down by whoever keeps the scores. */
export async function cupSoFar(cast: Cast, cup: string): Promise<void> {
  const by = cast.token(cast.gameMaster);
  const { rev, tournament } = await cast.service.tournament(by, cup);
  if (!tournament) return;
  const played = SCORES.reduce<Tournament>(
    (t, score, i) => withScore(t, t.games[i].id, score),
    tournament,
  );
  await cast.service.saveTournament(by, cup, { rev, tournament: played });
}
