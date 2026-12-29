import {
  type ArenaPlan,
  type EventBody,
  FIRST_VENUE_SLUG,
  type PushMessage,
  type SignupStart,
  simulate,
  summarize,
  teamsFor,
} from '@ah/products/lasertag/domain';
import { READY_MADE_ARENAS } from '@ah/products/lasertag/domain/arena';
import {
  drawGames,
  type Tournament,
  withScore,
} from '@ah/products/lasertag/domain/tournament';
import { fakeCredential, fakePasskeys } from '../testing';
import { type PushSender, PHONES_A_CALL } from './events';
import { FIRST_MAP } from './first-venue';
import { MemoryRepository } from './memory-repository';
import { createService, ServiceError } from './service';

const BOOTSTRAP = 'open-sesame-warehouse';
const SLUG = FIRST_VENUE_SLUG;
const [ZIGZAG] = READY_MADE_ARENAS.filter((a) => a.id === 'zigzag').map(
  (a): ArenaPlan => ({ ...a.plan, name: 'Zigzag' }),
);

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    if (error instanceof ServiceError) {
      return error.detail ? `${error.code}:${error.detail}` : error.code;
    }
    throw error;
  }
}

/** Remembers what it was asked to send; some phones are gone or silent. */
class PretendPhones implements PushSender {
  readonly publicKey = 'B-the-public-key';
  readonly sent: { endpoint: string; message: PushMessage; ttl: number }[] = [];
  readonly gone = new Set<string>();
  readonly silent = new Set<string>();
  async send(
    phone: { readonly endpoint: string },
    message: PushMessage,
    ttl: number,
  ) {
    if (this.gone.has(phone.endpoint)) return 'gone' as const;
    if (this.silent.has(phone.endpoint)) return 'failed' as const;
    this.sent.push({ endpoint: phone.endpoint, message, ttl });
    return 'sent' as const;
  }
}

async function world(push: PushSender | null = null) {
  let clock = new Date('2027-05-01T10:00:00Z');
  const passkeys = fakePasskeys();
  const service = createService({
    repo: new MemoryRepository(),
    passkeys,
    secret: 'a-test-secret-that-is-long-enough-for-hmac',
    bootstrapCode: BOOTSTRAP,
    push,
    now: () => clock,
  });
  const signUp = async (
    handle: string,
    change: Partial<SignupStart> = {},
  ): Promise<{ token: string; id: string }> => {
    const started = await service.signupStart({
      handle,
      displayName: handle,
      birthYear: 2000,
      language: 'en',
      country: 'TN',
      ...change,
    });
    const done = await service.signupFinish({
      challengeId: started.challengeId,
      credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
    });
    return { token: done.token, id: done.player.id };
  };
  const boss = await signUp('boss_1');
  await service.staffClaim(boss.token, SLUG, { code: BOOTSTRAP });
  const helper = await signUp('helper_1');
  await service.addStaff(boss.token, SLUG, {
    handle: 'helper_1',
    role: 'game-master',
  });
  return {
    service,
    signUp,
    boss,
    helper,
    at: (iso: string) => (clock = new Date(iso)),
  };
}
type World = Awaited<ReturnType<typeof world>>;

const evening = (change: Partial<EventBody> = {}): EventBody => ({
  kind: 'demo',
  title: 'First evening',
  place: 'The football field',
  mapUrl: null,
  start: '2027-05-08T18:00:00.000Z',
  hours: 3,
  places: 12,
  price: null,
  theme: null,
  note: '',
  ...change,
});

/** Makes an event and announces it; its id. */
async function announced(w: World, change: Partial<EventBody> = {}) {
  const made = await w.service.createEvent(w.boss.token, SLUG, evening(change));
  const id = made.events.find((e) => e.status === 'draft')?.id ?? '';
  await w.service.announce(w.boss.token, id);
  return id;
}

const phone = (n: number) => ({
  endpoint: `https://web.push.apple.com/${String(n).padStart(3, '0')}`,
  keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
});

describe('the removable arena', () => {
  it('lets the team draw, and a manager set it up', async () => {
    const { service, boss, helper, signUp } = await world();
    const { saved, arenas } = await service.saveArena(helper.token, SLUG, {
      plan: ZIGZAG,
    });
    expect(arenas).toEqual([
      { id: saved, plan: ZIGZAG, updatedAt: '2027-05-01T10:00:00.000Z' },
    ]);
    const renamed = { ...ZIGZAG, name: 'Zigzag by the sea' };
    await service.saveArena(helper.token, SLUG, { id: saved, plan: renamed });
    expect(
      (await service.arenas(boss.token, SLUG)).arenas.map((a) => a.plan.name),
    ).toEqual(['Zigzag by the sea']);

    const use = { mapId: FIRST_MAP.id, plan: ZIGZAG };
    expect(await refusal(service.useArena(helper.token, SLUG, use))).toBe(
      'FORBIDDEN',
    );
    const venue = await service.useArena(boss.token, SLUG, use);
    expect(venue.maps[0]).toMatchObject({
      plan: ZIGZAG,
      size: { widthM: 20, lengthM: 10 },
    });
    const cleared = await service.useArena(boss.token, SLUG, {
      ...use,
      plan: null,
    });
    expect(cleared.maps[0].plan).toBeNull();

    const player = await signUp('nour_7');
    expect(await refusal(service.arenas(player.token, SLUG))).toBe('FORBIDDEN');
    await service.deleteArena(helper.token, SLUG, saved);
    expect(await refusal(service.deleteArena(helper.token, SLUG, saved))).toBe(
      'NOT_FOUND',
    );
  });

  it('refuses what stands outside, and a stranger’s drawing', async () => {
    const { service, boss } = await world();
    const outside: ArenaPlan = {
      ...ZIGZAG,
      pieces: [{ kind: 'wall', x: 20, y: 0, turn: 'h' }],
    };
    expect(
      await refusal(service.saveArena(boss.token, SLUG, { plan: outside })),
    ).toBe('SETTINGS_INVALID:pieces-outside');
    expect(
      await refusal(
        service.saveArena(boss.token, SLUG, {
          id: '00000000-0000-4000-8000-000000000999',
          plan: ZIGZAG,
        }),
      ),
    ).toBe('NOT_FOUND');
  });

  it('keeps the drawing with the games played in it', async () => {
    const { service, boss, signUp } = await world();
    await service.useArena(boss.token, SLUG, {
      mapId: FIRST_MAP.id,
      plan: ZIGZAG,
    });
    const { session } = await service.openSession(boss.token, SLUG, {
      mapId: FIRST_MAP.id,
    });
    const log = simulate({
      mode: 'team-deathmatch',
      durationS: 60,
      seed: 3,
      arena: { widthM: 20, lengthM: 10, measured: true, plan: ZIGZAG },
      slots: teamsFor('team-deathmatch', 4).map((team, i) => ({
        team,
        weapon: 'rifle' as const,
        gearId: null,
        label: `Bot ${i + 1}`,
      })),
    });
    const body = {
      mode: log.mode,
      startedAt: '2027-05-01T10:00:00.000Z',
      durationS: log.durationS,
      seed: log.seed,
      simulated: true,
      arena: log.arena,
      slots: log.slots,
      summary: summarize(log),
    };
    const { matchId } = await service.uploadMatch(boss.token, session.id, body);
    expect((await service.match(boss.token, matchId)).arena.plan).toEqual(
      ZIGZAG,
    );
    await signUp('nour_7');
    expect(
      await refusal(
        service.uploadMatch(boss.token, session.id, {
          ...body,
          arena: { ...body.arena, widthM: 30 },
        }),
      ),
    ).toBe('MATCH_INVALID:arena');
  });

  it('opens the app’s features one by one', async () => {
    const { service, boss, helper } = await world();
    expect((await service.venueNow(SLUG)).launch).toBeNull();
    const venue = await service.setLaunch(boss.token, SLUG, {
      features: ['heatmap', 'leaderboard', 'heatmap'],
    });
    expect(venue.launch).toEqual(['heatmap', 'leaderboard']);
    expect((await service.venueNow(SLUG)).launch).toEqual([
      'heatmap',
      'leaderboard',
    ]);
    expect(
      await refusal(service.setLaunch(helper.token, SLUG, { features: null })),
    ).toBe('FORBIDDEN');
    expect(
      await refusal(service.setLaunch(boss.token, SLUG, { features: ['x'] })),
    ).toBe('BAD_REQUEST');
    await service.setLaunch(boss.token, SLUG, { features: null });
    expect((await service.venueNow(SLUG)).launch).toBeNull();
  });

  it('keeps the project’s notes between managers', async () => {
    const { service, boss, helper } = await world();
    const empty = await service.notes(boss.token, SLUG);
    expect(empty).toEqual({ text: '', rev: 0, updatedAt: null, by: null });
    const saved = await service.saveNotes(boss.token, SLUG, {
      rev: empty.rev,
      text: '  # The money\n- parts  ',
    });
    expect(saved).toMatchObject({
      text: '# The money\n- parts',
      rev: 1,
      by: 'boss_1',
    });
    // A tab left open since before would erase it.
    expect(
      await refusal(
        service.saveNotes(boss.token, SLUG, { rev: 0, text: 'old' }),
      ),
    ).toBe('SETTINGS_INVALID:notes-moved');
    for (const token of [helper.token, null]) {
      expect(await refusal(service.notes(token, SLUG))).toBe(
        token ? 'FORBIDDEN' : 'UNAUTHORIZED',
      );
    }
    expect(
      await refusal(
        service.saveNotes(helper.token, SLUG, { rev: 1, text: 'x' }),
      ),
    ).toBe('FORBIDDEN');
    expect(await service.notes(boss.token, SLUG)).toEqual(saved);
  });

  it('tells the whole team how much is kept, and nobody else', async () => {
    const w = await world();
    await announced(w, {});
    expect(await w.service.numbers(w.helper.token, SLUG)).toMatchObject({
      events: 1,
      matches: 0,
      bytes: null,
    });
    expect(await refusal(w.service.numbers(null, SLUG))).toBe('UNAUTHORIZED');
  });

  it('wears an event’s theme that evening, the arena’s own otherwise', async () => {
    const w = await world();
    const { service, boss, at } = w;
    await service.setTheme(boss.token, SLUG, { theme: 'jungle' });
    await announced(w, { theme: 'circus' });
    expect((await service.venueNow(SLUG)).theme).toBe('jungle');
    at('2027-05-08T08:00:00Z');
    expect((await service.venueNow(SLUG)).theme).toBe('circus');
    at('2027-05-08T20:59:00Z');
    expect((await service.venueNow(SLUG)).theme).toBe('circus');
    at('2027-05-08T21:01:00Z');
    expect((await service.venueNow(SLUG)).theme).toBe('jungle');
    await service.setTheme(boss.token, SLUG, { theme: null });
    expect((await service.venueNow(SLUG)).theme).toBeNull();
  });
});

describe('an evening', () => {
  it('is the team’s until it is announced', async () => {
    const { service, boss, helper, signUp } = await world();
    const nour = await signUp('nour_7');
    expect(
      await refusal(service.createEvent(helper.token, SLUG, evening())),
    ).toBe('FORBIDDEN');
    expect(
      await refusal(
        service.createEvent(
          boss.token,
          SLUG,
          evening({ start: '2027-04-01T10:00:00Z' }),
        ),
      ),
    ).toBe('SETTINGS_INVALID:event-past');
    const { events } = await service.createEvent(boss.token, SLUG, evening());
    const [{ id, end }] = events;
    expect(end).toBe('2027-05-08T21:00:00.000Z');
    expect((await service.events(null, SLUG)).events).toEqual([]);
    expect(await refusal(service.setGoing(nour.token, id, { on: true }))).toBe(
      'NOT_FOUND',
    );
    expect(await refusal(service.tournament(nour.token, id))).toBe('FORBIDDEN');

    await service.follow(nour.token, SLUG, { on: true });
    const told = await service.announce(boss.token, id);
    expect(told.followers).toBe(1);
    expect(told.events[0].news).toMatchObject([
      { kind: 'announced', people: 1, phones: 0, done: false },
    ]);
    expect(await refusal(service.announce(boss.token, id))).toBe(
      'SETTINGS_INVALID:announced',
    );
    const inbox = await service.inbox(nour.token);
    expect(inbox.items).toMatchObject([
      {
        kind: 'event-announced',
        data: { eventId: id, title: 'First evening' },
      },
    ]);
    // A visitor sees it, without anyone's names.
    const seen = await service.events(null, SLUG);
    expect(seen).toMatchObject({ currency: 'TND', mine: null, pushKey: null });
    expect(Object.keys(seen.events[0]).sort()).toEqual([
      'drawn',
      'end',
      'going',
      'id',
      'kind',
      'mapUrl',
      'note',
      'place',
      'places',
      'price',
      'start',
      'status',
      'theme',
      'title',
    ]);
    expect((await service.venueNow(SLUG)).next?.id).toBe(id);
    expect(await refusal(service.deleteEvent(boss.token, id))).toBe(
      'SETTINGS_INVALID:announced',
    );
  });

  it('counts who is coming, up to its places', async () => {
    const w = await world();
    const { service, boss, signUp, at } = w;
    const id = await announced(w, { places: 2 });
    const people = [];
    for (const name of ['aya_1', 'bob_2', 'cam_3']) {
      people.push(await signUp(name));
    }
    const [aya, bob, cam] = people;
    await service.setGoing(aya.token, id, { on: true });
    const seen = await service.setGoing(bob.token, id, { on: true });
    expect(seen.mine?.going).toEqual([id]);
    expect(seen.events[0].going).toBe(2);
    expect(await refusal(service.setGoing(cam.token, id, { on: true }))).toBe(
      'BOOKING_REFUSED:full',
    );
    expect(
      await refusal(
        service.changeEvent(boss.token, id, evening({ places: 2, hours: 2 })),
      ),
    ).toBe('resolved');
    await service.setGoing(aya.token, id, { on: false });
    await service.setGoing(cam.token, id, { on: true });

    await service.sendNews(boss.token, id, { text: 'Bring water' });
    expect((await service.inbox(cam.token)).items[0]).toMatchObject({
      kind: 'event-message',
      data: { text: 'Bring water' },
    });
    expect((await service.inbox(aya.token)).items).toEqual([]);

    at('2027-05-02T10:00:00Z');
    const over = await service.cancelEvent(boss.token, id, {
      text: 'Too much wind',
    });
    expect(over.events[0].status).toBe('cancelled');
    expect((await service.inbox(bob.token)).items[0].kind).toBe(
      'event-cancelled',
    );
    expect(await refusal(service.setGoing(aya.token, id, { on: true }))).toBe(
      'BOOKING_REFUSED',
    );
    expect(
      await refusal(service.sendNews(boss.token, id, { text: 'Hello' })),
    ).toBe('SETTINGS_INVALID:event-over');
    expect((await service.venueNow(SLUG)).next).toBeNull();
    at('2027-06-20T00:00:00Z');
    expect((await service.events(null, SLUG)).events).toHaveLength(1);
    expect((await service.teamEvents(boss.token, SLUG)).events).toHaveLength(1);
    // Two months on, players no longer see it.
    at('2027-07-10T00:00:00Z');
    expect((await service.events(null, SLUG)).events).toEqual([]);
  });

  it('stops at a few pieces of news', async () => {
    const w = await world();
    const id = await announced(w);
    const say = () =>
      refusal(w.service.sendNews(w.boss.token, id, { text: 'Again' }));
    const answers = [];
    for (let i = 0; i < 8; i++) answers.push(await say());
    expect(answers.at(-2)).toBe('resolved');
    expect(answers.at(-1)).toBe('SETTINGS_INVALID:news-full');
  });
});

describe('news on phones', () => {
  it('stays off without keys, and never goes to a child', async () => {
    const off = await world();
    const nour = await off.signUp('nour_7');
    expect(await refusal(off.service.pushOn(nour.token, phone(1)))).toBe(
      'UNAVAILABLE',
    );
    const on = await world(new PretendPhones());
    const teen = await on.signUp('teen_1', { birthYear: 2010 });
    expect(await refusal(on.service.pushOn(teen.token, phone(1)))).toBe(
      'GUARDIAN_REQUIRED',
    );
    expect(
      await refusal(on.service.follow(teen.token, SLUG, { on: true })),
    ).toBe('GUARDIAN_REQUIRED');
    const adult = await on.signUp('nour_7');
    expect(
      await refusal(
        on.service.pushOn(adult.token, {
          ...phone(1),
          endpoint: 'https://example.org/steal',
        }),
      ),
    ).toBe('BAD_REQUEST');
  });

  it('wakes every follower’s phone once, a few at a time', async () => {
    const phones = new PretendPhones();
    const w = await world(phones);
    const { service, boss, signUp } = w;
    expect((await service.events(null, SLUG)).pushKey).toBe(phones.publicKey);
    const count = PHONES_A_CALL + 3;
    for (let n = 0; n < count; n++) {
      const player = await signUp(`player_${n}`, {
        language: n === 0 ? 'fr' : 'en',
      });
      await service.follow(player.token, SLUG, { on: true });
      await service.pushOn(player.token, phone(n));
    }
    phones.gone.add(phone(1).endpoint);
    phones.silent.add(phone(2).endpoint);
    const id = await announced(w);
    const team = await service.teamEvents(boss.token, SLUG);
    expect([team.phones, team.pushOn]).toEqual([count, true]);
    const [news] = team.events[0].news;

    // Two open pages press at once: each phone still rings once.
    const [first] = await Promise.all([
      service.pushNews(boss.token, news.id),
      service.pushNews(boss.token, news.id),
    ]);
    expect(first.done).toBe(false);
    let last = await service.pushNews(boss.token, news.id);
    for (let i = 0; i < 5 && !last.done; i++) {
      last = await service.pushNews(boss.token, news.id);
    }
    expect(last).toMatchObject({ phones: count - 2, missed: 2, done: true });
    const rung = phones.sent.map((s) => s.endpoint);
    expect(new Set(rung).size).toBe(rung.length);
    expect(rung).toHaveLength(count - 2);
    const [french, english] = phones.sent;
    expect(french.message).toEqual({
      title: 'First evening',
      body: 'samedi 8 mai à 19:00 · The football field',
      url: `/events/${id}`,
      tag: `event-${id}`,
      urgent: false,
    });
    expect(english.message.body).toContain('Saturday 8 May');
    expect(english.ttl).toBe(2 * 86_400);
    // The phone that is gone is forgotten; asking again wakes nobody.
    expect((await service.teamEvents(boss.token, SLUG)).phones).toBe(count - 1);
    await service.pushNews(boss.token, news.id);
    expect(phones.sent).toHaveLength(count - 2);
  });

  it('sends a message to those coming, and not after the evening', async () => {
    const phones = new PretendPhones();
    const w = await world(phones);
    const { service, boss, helper, signUp, at } = w;
    const [aya, bob] = [await signUp('aya_1'), await signUp('bob_2')];
    await service.pushOn(aya.token, phone(1));
    await service.pushOn(bob.token, phone(2));
    const id = await announced(w);
    await service.setGoing(aya.token, id, { on: true });
    at('2027-05-08T19:00:00Z');
    const { events } = await service.sendNews(boss.token, id, {
      text: 'Final in ten minutes',
    });
    const news = events[0].news[1];
    expect(await refusal(service.pushNews(helper.token, news.id))).toBe(
      'FORBIDDEN',
    );
    expect(await service.pushNews(boss.token, news.id)).toMatchObject({
      phones: 1,
      done: true,
    });
    expect(phones.sent).toMatchObject([
      {
        endpoint: phone(1).endpoint,
        message: { body: 'Final in ten minutes', urgent: true },
        ttl: 2 * 3600,
      },
    ]);
    at('2027-05-08T22:00:00Z');
    expect(
      await refusal(service.pushNews(boss.token, events[0].news[0].id)),
    ).toBe('SETTINGS_INVALID:event-over');
    // Turned off on the phone: no more news for it, and only its owner can.
    await service.pushOff(bob.token, { endpoint: phone(1).endpoint });
    await service.follow(aya.token, SLUG, { on: true });
    expect((await service.teamEvents(boss.token, SLUG)).phones).toBe(1);
    await service.pushOff(aya.token, { endpoint: phone(1).endpoint });
    expect((await service.teamEvents(boss.token, SLUG)).phones).toBe(0);
  });
});

describe('a tournament', () => {
  const drawn = (teams: string[]): Tournament => ({
    v: 1,
    format: 'knockout',
    teams,
    start: '2027-05-08T18:00:00.000Z',
    gameMin: 8,
    breakMin: 7,
    games: drawGames('knockout', teams.length, 3),
  });

  it('is kept by the team and read by everyone', async () => {
    const w = await world();
    const { service, helper, signUp } = w;
    const id = await announced(w, { kind: 'tournament' });
    const nour = await signUp('nour_7');
    expect(await service.tournament(null, id)).toEqual({
      rev: 0,
      tournament: null,
    });
    const cup = drawn(['Lions', 'Eagles', 'Foxes', 'Wolves']);
    expect(
      await refusal(
        service.saveTournament(nour.token, id, { rev: 0, tournament: cup }),
      ),
    ).toBe('FORBIDDEN');
    await service.saveTournament(helper.token, id, { rev: 0, tournament: cup });
    const scored = withScore(cup, 'g1', [12, 7]);
    // Two phones keep the scores: the slower one reads before it writes.
    expect(
      await refusal(
        service.saveTournament(helper.token, id, {
          rev: 0,
          tournament: scored,
        }),
      ),
    ).toBe('SETTINGS_INVALID:stale');
    await service.saveTournament(helper.token, id, {
      rev: 1,
      tournament: scored,
    });
    expect(await service.tournament(null, id)).toEqual({
      rev: 2,
      tournament: scored,
    });
    expect((await service.events(null, SLUG)).events[0].drawn).toBe(true);
  });

  it('refuses names and games that don’t add up', async () => {
    const w = await world();
    const id = await announced(w, { kind: 'tournament' });
    const save = (tournament: Tournament) =>
      refusal(
        w.service.saveTournament(w.boss.token, id, { rev: 0, tournament }),
      );
    expect(await save(drawn(['Lions', 'lions', 'Foxes']))).toBe(
      'SETTINGS_INVALID:team-twice',
    );
    const cup = drawn(['Lions', 'Eagles', 'Foxes']);
    expect(await save({ ...cup, games: [] })).toBe(
      'SETTINGS_INVALID:games-wrong',
    );
    expect(await save(cup)).toBe('resolved');
  });
});
