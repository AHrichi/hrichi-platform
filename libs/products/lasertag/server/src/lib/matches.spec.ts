import {
  badgeToken,
  FIRST_VENUE_SLUG,
  simulate,
  summarize,
  teamsFor,
} from '@ah/products/lasertag/domain';
import { fakeCredential, fakePasskeys } from '../testing';
import { FIRST_GEAR, FIRST_MAP } from './first-venue';
import { MemoryRepository, WORKING_VENUE_SEED } from './memory-repository';
import { createService, ServiceError } from './service';

const BOOTSTRAP = 'open-sesame-warehouse';
const ARENA = { widthM: 30, lengthM: 20, measured: false };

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

/** A venue with a session where Nour wears V-01 and a guest V-02. */
async function venueWithPlayers() {
  const clock = new Date('2026-11-29T10:00:00Z');
  const repo = new MemoryRepository(WORKING_VENUE_SEED);
  const passkeys = fakePasskeys();
  const service = createService({
    repo,
    passkeys,
    secret: 'a-test-secret-that-is-long-enough-for-hmac',
    bootstrapCode: BOOTSTRAP,
    now: () => clock,
  });
  const signUp = async (handle: string) => {
    const started = await service.signupStart({
      handle,
      displayName: handle,
      birthYear: 2000,
      language: 'en',
      country: 'TN',
    });
    return service.signupFinish({
      challengeId: started.challengeId,
      credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
    });
  };
  const boss = await signUp('boss_1');
  await service.staffClaim(boss.token, FIRST_VENUE_SLUG, { code: BOOTSTRAP });
  const nour = await signUp('nour_7');
  const other = await signUp('other_9');
  const opened = await service.openSession(boss.token, FIRST_VENUE_SLUG, {
    mapId: FIRST_MAP.id,
  });
  const sessionId = opened.session.id;
  await service.checkIn(boss.token, sessionId, {
    badge: await badgeToken(nour.badgeKey, nour.player.id, clock),
    gear: 'V-01',
  });
  const guest = await service.createGuest(boss.token, FIRST_VENUE_SLUG, {
    nickname: 'Rayen',
  });
  await service.checkIn(boss.token, sessionId, {
    guestId: guest.guest.id,
    gear: 'V-02',
  });
  return { service, repo, boss, nour, other, guest, sessionId, clock };
}

/** What the hub sends: four slots, V-01 and V-02 worn, two bots. */
function upload(
  startedAt: string,
  gear = [FIRST_GEAR[0].id, FIRST_GEAR[2].id],
) {
  const slots = teamsFor('team-deathmatch', 4).map((team, i) => ({
    team,
    weapon: 'rifle' as const,
    gearId: gear[i] ?? null,
    label: `Bot ${i + 1}`,
  }));
  const log = simulate({
    mode: 'team-deathmatch',
    durationS: 120,
    seed: 11,
    arena: ARENA,
    slots,
  });
  return {
    log,
    body: {
      mode: log.mode,
      startedAt,
      durationS: log.durationS,
      seed: log.seed,
      simulated: true,
      arena: log.arena,
      slots: log.slots,
      summary: summarize(log),
    },
  };
}

describe('matches', () => {
  it('stores a match, names players from their check-ins, not the hub', async () => {
    const { service, boss, nour, sessionId, clock } = await venueWithPlayers();
    const { body, log } = upload(
      new Date(clock.getTime() + 60_000).toISOString(),
    );
    const saved = await service.uploadMatch(boss.token, sessionId, body);
    expect(saved.logPath).toBe(`/v1/matches/${saved.matchId}/log`);

    const view = await service.match(nour.token, saved.matchId);
    expect(view.players.map((p) => [p.name, p.kind])).toEqual([
      ['@nour_7', 'player'],
      ['Rayen', 'guest'],
      ['Bot 3', 'bot'],
      ['Bot 4', 'bot'],
    ]);
    expect(view.players[0].you).toBe(true);
    const expected = summarize(log).slots[0];
    expect(view.mine?.stats).toEqual(expected);
    expect(view.mine?.heatmap.counts.length).toBe(30 * 20);
  });

  it('counts a match once when the counter sends it again', async () => {
    const { service, boss, nour, sessionId, clock } = await venueWithPlayers();
    const { body } = upload(clock.toISOString());
    const first = await service.uploadMatch(boss.token, sessionId, body);
    const skill = async () => (await service.career(nour.token)).games;
    const before = await skill();
    expect(await service.uploadMatch(boss.token, sessionId, body)).toEqual(
      first,
    );
    expect(await service.myMatches(nour.token)).toHaveLength(1);
    expect(await skill()).toEqual(before);
    // The next match of the evening is another one.
    const next = upload(new Date(clock.getTime() + 60_000).toISOString());
    const second = await service.uploadMatch(boss.token, sessionId, next.body);
    expect(second.matchId).not.toBe(first.matchId);
  });

  it('lists my games and sums my career', async () => {
    const { service, boss, nour, sessionId, clock } = await venueWithPlayers();
    const at = (min: number) =>
      new Date(clock.getTime() + min * 60_000).toISOString();
    await service.uploadMatch(boss.token, sessionId, upload(at(1)).body);
    await service.uploadMatch(boss.token, sessionId, upload(at(5)).body);
    const games = await service.myMatches(nour.token);
    expect(games).toHaveLength(2);
    expect(games[0].startedAt).toBe(at(5));
    const total = await service.career(nour.token);
    expect(total.matches).toBe(2);
    expect(total.timePlayedS).toBe(games[0].durationS + games[1].durationS);
  });

  it('keeps a match to its players and the staff', async () => {
    const { service, boss, other, sessionId, clock } = await venueWithPlayers();
    const saved = await service.uploadMatch(
      boss.token,
      sessionId,
      upload(new Date(clock.getTime() + 60_000).toISOString()).body,
    );
    expect(await refusal(service.match(other.token, saved.matchId))).toBe(
      'FORBIDDEN',
    );
    const staffView = await service.match(boss.token, saved.matchId);
    expect(staffView.mine).toBeNull();
    expect(staffView.players).toHaveLength(4);
  });

  it('refuses gear nobody wore, players twice, and figures that disagree', async () => {
    const { service, boss, nour, sessionId, clock } = await venueWithPlayers();
    const at = new Date(clock.getTime() + 60_000).toISOString();
    expect(
      await refusal(
        service.uploadMatch(
          boss.token,
          sessionId,
          upload(at, [FIRST_GEAR[4].id]).body,
        ),
      ),
    ).toBe('MATCH_INVALID:gear-not-checked-in');
    // A blaster names the vest it is paired with: B-01 is V-01's.
    expect(
      await refusal(
        service.uploadMatch(
          boss.token,
          sessionId,
          upload(at, [FIRST_GEAR[0].id, FIRST_GEAR[1].id]).body,
        ),
      ),
    ).toBe('MATCH_INVALID:wearer-twice');
    const { body } = upload(at);
    const inflated = {
      ...body,
      summary: {
        ...body.summary,
        slots: body.summary.slots.map((s, i) =>
          i === 0 ? { ...s, hits: s.shots + 5 } : s,
        ),
      },
    };
    expect(
      await refusal(service.uploadMatch(boss.token, sessionId, inflated)),
    ).toBe('MATCH_INVALID:stats');
    expect(
      await refusal(service.uploadMatch(nour.token, sessionId, body)),
    ).toBe('FORBIDDEN');
  });

  it('gives a claimed guest their games', async () => {
    const { service, boss, other, guest, sessionId, clock } =
      await venueWithPlayers();
    await service.uploadMatch(
      boss.token,
      sessionId,
      upload(new Date(clock.getTime() + 60_000).toISOString()).body,
    );
    await service.closeSession(boss.token, sessionId);
    await service.claimGuest(other.token, { code: guest.claimCode });
    const games = await service.myMatches(other.token);
    expect(games).toHaveLength(1);
    const view = await service.match(other.token, games[0].id);
    expect(view.players[1]).toMatchObject({ kind: 'player', you: true });
  });

  it('refuses a claim by someone who played alongside the guest', async () => {
    const { service, boss, nour, guest, sessionId, clock } =
      await venueWithPlayers();
    await service.uploadMatch(
      boss.token,
      sessionId,
      upload(new Date(clock.getTime() + 60_000).toISOString()).body,
    );
    await service.closeSession(boss.token, sessionId);
    expect(
      await refusal(service.claimGuest(nour.token, { code: guest.claimCode })),
    ).toBe('GUEST_TOGETHER');
  });

  it('stores the raw log where staff of the venue may', async () => {
    const { service, repo, boss, nour, sessionId, clock } =
      await venueWithPlayers();
    const saved = await service.uploadMatch(
      boss.token,
      sessionId,
      upload(new Date(clock.getTime() + 60_000).toISOString()).body,
    );
    const keys: string[] = [];
    expect(
      await refusal(
        service.attachLog(
          nour.token,
          saved.matchId,
          async (k) => void keys.push(k),
        ),
      ),
    ).toBe('FORBIDDEN');
    await service.attachLog(
      boss.token,
      saved.matchId,
      async (k) => void keys.push(k),
    );
    expect(keys).toEqual([`logs/${FIRST_MAP.venueId}/${saved.matchId}.json`]);
    expect((await repo.matchById(saved.matchId))?.logKey).toBe(keys[0]);
    expect((await service.match(nour.token, saved.matchId)).hasLog).toBe(true);
  });
});

describe('progress', () => {
  it('rates players after each match and shows the change', async () => {
    const { service, boss, nour, sessionId, clock } = await venueWithPlayers();
    const fresh = await service.progress(nour.token);
    expect(fresh.xp).toBe(0);
    expect(fresh.level).toBe(1);
    expect(fresh.skill).toEqual({ team: 0, solo: 0 });

    const saved = await service.uploadMatch(
      boss.token,
      sessionId,
      upload(new Date(clock.getTime() + 60_000).toISOString()).body,
    );
    const view = await service.match(nour.token, saved.matchId);
    expect(typeof view.mine?.ratingDelta).toBe('number');
    // The guest is rated as a newcomer but keeps nothing.
    const guestLine = (await service.match(boss.token, saved.matchId))
      .players[1];
    expect(guestLine.kind).toBe('guest');

    const after = await service.progress(nour.token);
    expect(after.xp).toBeGreaterThan(0);
    expect(after.badges.map((b) => b.id)).toContain('first-game');
    expect(after.week.challenges).toHaveLength(3);
    expect(after.season.number).toBe(1);
    expect(after.skill.solo).toBe(0);
  });

  it('ranks players on the venue board, this week, with my row', async () => {
    const { service, boss, nour, other, sessionId, clock } =
      await venueWithPlayers();
    await service.uploadMatch(
      boss.token,
      sessionId,
      upload(new Date(clock.getTime() + 60_000).toISOString()).body,
    );
    const board = await service.leaderboard(
      nour.token,
      FIRST_VENUE_SLUG,
      null,
      null,
    );
    expect(board.scope).toBe('venue');
    expect(board.period).toBe('week');
    expect(board.rows.map((r) => r.name)).toEqual(['@nour_7']);
    expect(board.rows[0].you).toBe(true);
    expect(board.yours).toBeNull();

    const theirs = await service.leaderboard(
      other.token,
      FIRST_VENUE_SLUG,
      'country',
      'all',
    );
    expect(theirs.scope).toBe('country');
    expect(theirs.since).toBeNull();
    expect(theirs.rows[0].you).toBe(false);
    expect(
      await refusal(service.leaderboard(nour.token, 'nowhere', null, null)),
    ).toBe('NOT_FOUND');
    expect(
      await refusal(service.leaderboard(null, FIRST_VENUE_SLUG, null, null)),
    ).toBe('UNAUTHORIZED');
  });

  it('gives staff the roster skill for balanced teams', async () => {
    const { service, boss, nour, sessionId } = await venueWithPlayers();
    const roster = await service.rosterSkills(
      boss.token,
      sessionId,
      'team-deathmatch',
    );
    expect(roster).toHaveLength(2);
    expect(roster.every((r) => r.points === 0)).toBe(true);
    expect(
      await refusal(service.rosterSkills(nour.token, sessionId, null)),
    ).not.toBe('resolved');
  });
});
