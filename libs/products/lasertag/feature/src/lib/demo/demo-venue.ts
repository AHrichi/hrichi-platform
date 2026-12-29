import {
  arenaOf,
  badgeToken,
  type BoardOp,
  type ClanSummary,
  CONSENT_VERSION,
  FIRST_VENUE_BOOKING,
  FIRST_VENUE_SLUG,
  type Lang,
  localDay,
  type ModeId,
  seasonOf,
  type SignedIn,
  simulate,
  slotStarts,
  summarize,
  teamsFor,
  type WeaponId,
} from '@ah/products/lasertag/domain';
import { readyMade } from '@ah/products/lasertag/domain/arena';
import {
  createService,
  FIRST_GEAR,
  FIRST_MAP,
  inMemoryFetch,
  type LasertagService,
  MemoryRepository,
  WORKING_VENUE_SEED,
  pretendCredential,
  pretendPasskeys,
} from '@ah/products/lasertag/server/in-browser';
import type { DemoRole, DemoSide } from '../state/barq-session';
import {
  type Cast,
  cupSoFar,
  eveningsAhead,
  firstEvening,
  PRETEND_PUSH,
} from './demo-evenings';
import { LiveRooms } from './live-rooms';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const CLAIM = 'demo-warehouse-claim';
const VENUE = FIRST_VENUE_SLUG;

/** Who the visitor becomes, by side of the demo. */
export const DEMO_PLAYER = 'nour_7';
export const DEMO_MANAGER = 'karim_90';
/** The manager's second person: keeps the scores. */
const GAME_MASTER = 'malek_z';

/** Made-up people: nobody here exists. */
const PEOPLE = [
  { handle: DEMO_MANAGER, name: 'Karim', born: 1990 },
  { handle: DEMO_PLAYER, name: 'Nour', born: 2001 },
  { handle: 'sami_3', name: 'Sami', born: 1999 },
  { handle: 'yasmine_k', name: 'Yasmine', born: 2002 },
  { handle: 'rayen_x', name: 'Rayen', born: 2000 },
  { handle: 'ines_b', name: 'Ines', born: 1998 },
  { handle: 'aziz_11', name: 'Aziz', born: 2003 },
  { handle: 'malek_z', name: 'Malek', born: 1997 },
  { handle: 'skander', name: 'Skander', born: 2001 },
  { handle: 'lina_tn', name: 'Lina', born: 2004 },
] as const;

const GAMES: readonly {
  readonly mode: ModeId;
  readonly minutes: number;
  readonly weapon: WeaponId;
}[] = [
  { mode: 'team-deathmatch', minutes: 5, weapon: 'rifle' },
  { mode: 'free-for-all', minutes: 5, weapon: 'rifle' },
  { mode: 'infection', minutes: 5, weapon: 'rifle' },
  { mode: 'team-deathmatch', minutes: 7, weapon: 'smg' },
  { mode: 'team-deathmatch', minutes: 5, weapon: 'rifle' },
  { mode: 'infection', minutes: 7, weapon: 'smg' },
  { mode: 'free-for-all', minutes: 5, weapon: 'pistol' },
  { mode: 'team-deathmatch', minutes: 5, weapon: 'rifle' },
];

export interface DemoVenue {
  readonly service: LasertagService;
  readonly rooms: LiveRooms;
  side(as: DemoRole): DemoSide;
}

/**
 * A made-up venue with a few weeks behind it. The history isn't typed in:
 * each step is a real call to the real service, on a clock that starts
 * weeks ago and catches up with today, so the demo obeys the rules the
 * live app does. Once it's built, the clock is the real one.
 */
export async function buildDemoVenue(
  language: Lang,
  realNow: () => Date = () => new Date(),
): Promise<DemoVenue> {
  const today = realNow();
  // Clans may take members in a season's first week: start there.
  const season = seasonOf(today);
  const first =
    today.getTime() - Date.parse(season.start) >= 3 * DAY
      ? Date.parse(season.start)
      : Date.parse(seasonOf(new Date(Date.parse(season.start) - DAY)).start);
  let clock: number | null = first + 10 * HOUR;
  const now = () => (clock === null ? realNow() : new Date(clock));

  const passkeys = pretendPasskeys();
  const service = createService({
    repo: new MemoryRepository(WORKING_VENUE_SEED),
    passkeys,
    secret: 'the-demo-runs-in-this-page-and-guards-nothing',
    bootstrapCode: CLAIM,
    now,
    push: PRETEND_PUSH,
  });
  const rooms = new LiveRooms();

  const people = new Map<string, SignedIn>();
  for (const person of PEOPLE) {
    const started = await service.signupStart({
      handle: person.handle,
      displayName: person.name,
      birthYear: person.born,
      language,
      country: 'TN',
    });
    people.set(
      person.handle,
      await service.signupFinish({
        challengeId: started.challengeId,
        credential: pretendCredential(
          `demo-${person.handle}`,
          passkeys.lastChallenge(),
        ),
      }),
    );
  }
  const token = (handle: string) => people.get(handle)?.token ?? null;
  await service.staffClaim(token(DEMO_MANAGER), VENUE, { code: CLAIM });
  // The arena everyone plays in: twelve walls, up in an evening.
  await service.useArena(token(DEMO_MANAGER), VENUE, {
    mapId: FIRST_MAP.id,
    plan: readyMade('zigzag').plan,
  });
  const cast: Cast = {
    service,
    venue: VENUE,
    token,
    manager: DEMO_MANAGER,
    gameMaster: GAME_MASTER,
  };
  /** Signs everyone in again: a session lasts 30 days, a season 56. */
  const signInAgain = async () => {
    for (const person of PEOPLE) {
      const started = await service.signinStart();
      const signed = await service.signinFinish({
        challengeId: started.challengeId,
        credential: pretendCredential(
          `demo-${person.handle}`,
          passkeys.lastChallenge(),
        ),
      });
      people.set(person.handle, signed);
    }
  };

  // Two clans, in the season's first week, while joining is open.
  const wolves = await service.createClan(token(DEMO_PLAYER), {
    name: 'Lightning Wolves',
    tag: 'WLF',
    motto: 'Fast, fair, together',
    venue: VENUE,
  });
  const nova = await service.createClan(token('malek_z'), {
    name: 'Nova Carthage',
    tag: 'NOVA',
    motto: 'See you in the arena',
    venue: VENUE,
  });
  const joins: readonly (readonly [string, ClanSummary, string])[] = [
    ['sami_3', wolves.clan, DEMO_PLAYER],
    ['yasmine_k', wolves.clan, DEMO_PLAYER],
    ['aziz_11', wolves.clan, DEMO_PLAYER],
    ['skander', nova.clan, 'malek_z'],
    ['lina_tn', nova.clan, 'malek_z'],
  ];
  for (const [handle, { id, tag }, leader] of joins) {
    await service.askToJoin(token(handle), id);
    const { pending } = await service.clan(token(leader), tag);
    for (const r of pending) {
      await service.answerRequest(token(leader), r.id, true);
    }
  }
  for (const friend of ['sami_3', 'yasmine_k']) {
    await service.addFriend(token(friend), { handle: DEMO_PLAYER });
    const { incoming } = await service.friends(token(DEMO_PLAYER));
    for (const f of incoming) {
      await service.acceptFriend(token(DEMO_PLAYER), f.playerId);
    }
  }
  // One request still waits for an answer.
  await service.addFriend(token('rayen_x'), { handle: DEMO_PLAYER });
  clock += 2 * HOUR;
  await firstEvening(cast, first, today, [
    DEMO_PLAYER,
    'sami_3',
    'yasmine_k',
    'rayen_x',
    'ines_b',
    GAME_MASTER,
  ]);

  // Games, from the second day to this afternoon.
  const played = PEOPLE.slice(1);
  const from = first + DAY + 17 * HOUR;
  const until = today.getTime() - 2 * HOUR;
  for (const [i, game] of GAMES.entries()) {
    clock = from + ((until - from) * i) / (GAMES.length - 1);
    await signInAgain();
    const boss = token(DEMO_MANAGER);
    const map = (await service.venue(boss, VENUE)).maps[0];
    const session = await service.openSession(boss, VENUE, { mapId: map.id });
    // Someone different sits out each time.
    const team = played.filter((_, n) => (n + i) % 5 !== 4);
    if (!team.some((p) => p.handle === DEMO_PLAYER)) team.push(played[0]);
    const vests: string[] = [];
    for (const [n, person] of team.entries()) {
      vests.push(await checkIn(session.session.id, person.handle, n));
    }
    clock += 2 * MIN;
    const teams = teamsFor(game.mode, team.length);
    const log = simulate({
      mode: game.mode,
      durationS: game.minutes * 60,
      seed: 41 + i * 7,
      arena: arenaOf(map),
      slots: team.map((p, n) => ({
        team: teams[n],
        weapon: game.weapon,
        gearId: vests[n],
        label: p.name,
        skill: p.handle === DEMO_PLAYER ? 0.85 : 0.45 + ((n * 7) % 5) / 10,
      })),
    });
    await service.uploadMatch(boss, session.session.id, {
      mode: log.mode,
      startedAt: now().toISOString(),
      durationS: log.durationS,
      seed: log.seed,
      simulated: true,
      arena: log.arena,
      slots: log.slots,
      summary: summarize(log),
    });
    clock += game.minutes * MIN;
    await service.closeSession(boss, session.session.id);
  }
  const boss = token(DEMO_MANAGER);
  const nour = token(DEMO_PLAYER);

  async function checkIn(sessionId: string, handle: string, n: number) {
    const person = people.get(handle);
    if (!person) throw new Error(`No demo player ${handle}`);
    const vest = FIRST_GEAR.filter((g) => g.kind === 'vest')[n];
    await service.checkIn(token(DEMO_MANAGER), sessionId, {
      badge: await badgeToken(person.badgeKey, person.player.id, now()),
      gear: vest.label,
    });
    return vest.id;
  }

  // Yesterday: bookings for today and the next days, coupons, a challenge.
  clock = today.getTime() - DAY;
  await service.createCoupon(boss, VENUE, {
    label: 'Demo -20 %',
    kind: 'percent',
    value: 20,
    code: 'BARQ-DEMO',
  });
  const day = (offset: number) =>
    slotStarts(
      localDay(new Date(today.getTime() + offset * DAY), FIRST_VENUE_BOOKING),
      FIRST_VENUE_BOOKING,
    );
  const [slotsToday, tomorrow, inTwo, inFive] = [
    day(0),
    day(1),
    day(2),
    day(5),
  ];
  const book = (
    who: string,
    start: string,
    party: number,
    packageId?: 'birthday' | 'team-building',
  ) =>
    service.book(token(who), VENUE, {
      start,
      kind: packageId ? 'private' : 'open',
      party,
      ...(packageId ? { packageId } : {}),
    });
  await book('ines_b', slotsToday[2], 4);
  await book('rayen_x', slotsToday[2], 3);
  await book('malek_z', slotsToday[4], 8, 'birthday');
  await book('aziz_11', slotsToday[6], 5);
  await book('lina_tn', tomorrow[3], 10, 'team-building');
  await service.book(nour, VENUE, {
    start: tomorrow[5],
    kind: 'open',
    party: 3,
    codes: ['BARQ-DEMO'],
    invite: ['sami_3', 'yasmine_k'],
  });
  await service.challenge(token('malek_z'), VENUE, {
    tag: 'WLF',
    slots: [inTwo[4], inFive[5]],
  });

  // An example of what managers write for themselves.
  await service.saveNotes(boss, VENUE, {
    rev: 0,
    text: `# An example
Only managers read this. The real one is yours to write.
- What the place keeps of each ticket
- What the first kit cost, and where we bought it
- Who said yes, and on which day`,
  });

  // Clan life: a chat, and a meeting with a plan already on its board.
  const chat: readonly (readonly [string, string])[] = [
    ['sami_3', 'Good game last night! The left side was wide open.'],
    ['yasmine_k', 'Next time I hold the middle and you two go around.'],
    [DEMO_PLAYER, 'Deal. Tactics on the board before we play Nova.'],
  ];
  for (const [who, text] of chat) {
    clock += 3 * MIN;
    await service.postMessage(token(who), wolves.clan.id, { text });
  }
  const meeting = await service.createMeeting(nour, wolves.clan.id, {
    title: 'Plan for Nova',
    agenda: 'Who holds the middle\nWho goes around\nWhat to do when we lead',
    startsAt: tomorrow[4],
    durationMin: 30,
  });
  await service.rsvp(token('sami_3'), meeting.id, { answer: 'yes' });
  await service.rsvp(token('aziz_11'), meeting.id, { answer: 'maybe' });
  rooms.prepare(meeting.id, PLAN);

  await service.addChild(nour, {
    handle: 'adam_junior',
    displayName: 'Adam',
    birthYear: today.getUTCFullYear() - 10,
    language,
    consent: true,
    consentVersion: CONSENT_VERSION,
  });

  // The manager's own work: a second person in the team, the evenings
  // ahead, and two kits that need someone.
  await service.addStaff(boss, VENUE, {
    handle: GAME_MASTER,
    role: 'game-master',
  });
  const cup = await eveningsAhead(cast, today, [
    DEMO_PLAYER,
    'sami_3',
    'yasmine_k',
    'aziz_11',
    'skander',
    'lina_tn',
  ]);
  const vests = FIRST_GEAR.filter((g) => g.kind === 'vest');
  await service.setGearStatus(boss, vests[10].id, { status: 'charging' });
  await service.setGearStatus(boss, vests[11].id, { status: 'repair' });

  // The venue is open now, with four people already wearing gear.
  clock = today.getTime() - 20 * MIN;
  await cupSoFar(cast, cup);
  const open = await service.openSession(boss, VENUE, { mapId: FIRST_MAP.id });
  for (const [n, who] of [
    'sami_3',
    'yasmine_k',
    'rayen_x',
    'ines_b',
  ].entries()) {
    clock += MIN;
    await checkIn(open.session.id, who, n);
  }

  clock = null;
  await signInAgain();
  const answer = inMemoryFetch(service);
  const signedIn = (handle: string): SignedIn => {
    const signed = people.get(handle);
    if (!signed) throw new Error(`No demo player ${handle}`);
    return signed;
  };
  return {
    service,
    rooms,
    side: (as) => ({
      as,
      signed: signedIn(as === 'player' ? DEMO_PLAYER : DEMO_MANAGER),
      fetch: answer,
      openSocket: (url) => rooms.open(url),
      tryBadge: () => {
        const { badgeKey, player } = signedIn(DEMO_PLAYER);
        return badgeToken(badgeKey, player.id, now());
      },
    }),
  };
}

const PLAN: readonly BoardOp[] = [
  {
    op: 'add',
    item: {
      id: 'mid1',
      kind: 'zone',
      tone: 'objective',
      x: 420,
      y: 380,
      w: 160,
      h: 240,
    },
  },
  {
    op: 'add',
    item: { id: 'our1', kind: 'marker', tone: 'ally', x: 150, y: 300 },
  },
  {
    op: 'add',
    item: { id: 'our2', kind: 'marker', tone: 'ally', x: 150, y: 700 },
  },
  {
    op: 'add',
    item: { id: 'foe1', kind: 'marker', tone: 'enemy', x: 850, y: 500 },
  },
  {
    op: 'add',
    item: {
      id: 'way1',
      kind: 'arrow',
      tone: 'ally',
      x: 180,
      y: 720,
      x2: 700,
      y2: 880,
    },
  },
];
