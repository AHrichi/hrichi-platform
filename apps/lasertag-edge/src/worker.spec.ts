import { readFileSync } from 'node:fs';
import {
  badgeToken,
  BARQ_ORIGINS,
  FIRST_VENUE_SLUG,
  LOCAL_ORIGINS,
  simulate,
  summarize,
  teamsFor,
} from '@ah/products/lasertag/domain';
import { createService } from '@ah/products/lasertag/server';
import {
  fakeCredential,
  fakePasskeys,
} from '@ah/products/lasertag/server/testing';
import { sqliteD1 } from '../tests/sqlite-d1';
import { D1LasertagRepository } from './d1-repository';
import { type Env, handleRequest, passkeyOrigins } from './worker';

const ORIGIN = 'http://localhost:4315';
const SECRET = 'a-test-secret-that-is-long-enough-for-hmac';

function setup(now?: () => Date) {
  const db = sqliteD1();
  const stored = new Map<string, string>();
  const env: Env = {
    LOGS: {
      async put(key, value) {
        stored.set(
          key,
          typeof value === 'string' ? value : await new Response(value).text(),
        );
      },
    },
    DB: db,
    LASERTAG_TOKEN_SECRET: SECRET,
    LASERTAG_BOOTSTRAP_CODE: 'local-warehouse-claim',
    ALLOWED_ORIGINS: ORIGIN,
    RP_ID: 'localhost',
    RP_NAME: 'BARQ',
  };
  const passkeys = fakePasskeys();
  const lines: string[] = [];
  const service = createService({
    repo: new D1LasertagRepository(db),
    passkeys,
    secret: SECRET,
    bootstrapCode: env.LASERTAG_BOOTSTRAP_CODE ?? null,
    now,
  });
  const call = async (
    method: string,
    path: string,
    body?: unknown,
    token?: string,
    headers: Record<string, string> = {},
  ) => {
    const response = await handleRequest(
      new Request(`https://edge.test${path}`, {
        method,
        headers: {
          origin: ORIGIN,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      env,
      { service, log: (line) => lines.push(line), now },
    );
    return {
      status: response.status,
      headers: response.headers,
      json: (await response.json()) as {
        ok: boolean;
        code?: string;
        detail?: string;
        data?: Record<string, unknown> & { [key: string]: unknown };
      },
    };
  };
  return { env, call, passkeys, lines, stored };
}

/** A manager says these kits are built: a new venue has none. */
async function built(
  call: ReturnType<typeof setup>['call'],
  token: string,
  ...numbers: readonly string[]
) {
  const venue = await call(
    'GET',
    `/v1/venues/${FIRST_VENUE_SLUG}`,
    undefined,
    token,
  );
  const gear = venue.json.data?.['gear'] as { id: string; label: string }[];
  for (const { id, label } of gear) {
    if (numbers.includes(label.slice(2))) {
      await call('PATCH', `/v1/gear/${id}`, { status: 'ready' }, token);
    }
  }
}

describe('lasertag-edge', () => {
  it('answers health without an origin and says when it is ready', async () => {
    const { env } = setup();
    const response = await handleRequest(
      new Request('https://edge.test/health'),
      env,
    );
    expect(await response.json()).toEqual({ ok: true, ready: true });
    const bare = await handleRequest(new Request('https://edge.test/health'), {
      ...env,
      LASERTAG_TOKEN_SECRET: undefined,
    });
    expect(await bare.json()).toEqual({ ok: true, ready: false });
  });

  it('refuses other origins and is unavailable without a secret', async () => {
    const { env } = setup();
    const other = await handleRequest(
      new Request('https://edge.test/v1/me', {
        headers: { origin: 'https://evil.example' },
      }),
      env,
    );
    expect(other.status).toBe(403);
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
    const unset = await handleRequest(
      new Request('https://edge.test/v1/me', { headers: { origin: ORIGIN } }),
      { ...env, LASERTAG_TOKEN_SECRET: 'short' },
    );
    expect(unset.status).toBe(503);
  });

  it('answers preflight with CORS for the app', async () => {
    const { env } = setup();
    const response = await handleRequest(
      new Request('https://edge.test/v1/signup/start', {
        method: 'OPTIONS',
        headers: { origin: ORIGIN },
      }),
      env,
    );
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(response.headers.get('access-control-allow-headers')).toContain(
      'authorization',
    );
  });

  it('signs up, signs in, and shows the player', async () => {
    const { call, passkeys } = setup();
    const start = await call('POST', '/v1/signup/start', {
      handle: 'nour_7',
      displayName: 'Nour',
      birthYear: 2001,
      language: 'ar',
      country: 'TN',
    });
    expect(start.status).toBe(200);
    const finish = await call('POST', '/v1/signup/finish', {
      challengeId: start.json.data?.['challengeId'],
      credential: fakeCredential('cred-1', passkeys.lastChallenge()),
    });
    expect(finish.status).toBe(200);
    const token = finish.json.data?.['token'] as string;
    const me = await call('GET', '/v1/me', undefined, token);
    expect((me.json.data?.['player'] as { handle: string }).handle).toBe(
      'nour_7',
    );
    expect(me.headers.get('cache-control')).toBe('no-store');
  });

  it('turns refusals into codes, with details', async () => {
    const { call } = setup();
    const bad = await call('POST', '/v1/signup/start', {
      handle: '1bad',
      displayName: 'X',
      birthYear: 2001,
      language: 'en',
      country: 'TN',
    });
    expect(bad.status).toBe(422);
    expect(bad.json).toMatchObject({
      ok: false,
      code: 'HANDLE_INVALID',
      detail: 'characters',
    });
    expect((await call('GET', '/v1/me')).status).toBe(401);
    expect((await call('GET', '/v1/nowhere')).json.code).toBe('NOT_FOUND');
  });

  it('refuses non-JSON and bodies over the cap', async () => {
    const { env } = setup();
    const notJson = await handleRequest(
      new Request('https://edge.test/v1/signup/start', {
        method: 'POST',
        headers: { origin: ORIGIN, 'content-type': 'text/plain' },
        body: 'hi',
      }),
      env,
    );
    expect(notJson.status).toBe(400);
    const huge = await handleRequest(
      new Request('https://edge.test/v1/signup/start', {
        method: 'POST',
        headers: { origin: ORIGIN, 'content-type': 'application/json' },
        body: JSON.stringify({ handle: 'x'.repeat(40_000) }),
      }),
      env,
    );
    expect(huge.status).toBe(413);
  });

  it('runs a check-in end to end over HTTP', async () => {
    const { call, passkeys, lines } = setup();
    const signUp = async (handle: string) => {
      const start = await call('POST', '/v1/signup/start', {
        handle,
        displayName: handle,
        birthYear: 1999,
        language: 'fr',
        country: 'TN',
      });
      const done = await call('POST', '/v1/signup/finish', {
        challengeId: start.json.data?.['challengeId'],
        credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
      });
      return done.json.data as unknown as {
        token: string;
        badgeKey: string;
        player: { id: string };
      };
    };
    const boss = await signUp('boss_1');
    const claim = await call(
      'POST',
      `/v1/venues/${FIRST_VENUE_SLUG}/staff-claim`,
      { code: 'local-warehouse-claim' },
      boss.token,
    );
    expect(claim.status).toBe(200);
    const venue = await call(
      'GET',
      `/v1/venues/${FIRST_VENUE_SLUG}`,
      undefined,
      boss.token,
    );
    const mapId = (venue.json.data?.['maps'] as { id: string }[])[0].id;
    await built(call, boss.token, '03', '04');
    const opened = await call(
      'POST',
      `/v1/venues/${FIRST_VENUE_SLUG}/sessions`,
      { mapId },
      boss.token,
    );
    const sessionId = (opened.json.data?.['session'] as { id: string }).id;

    const nour = await signUp('nour_7');
    const badge = await badgeToken(nour.badgeKey, nour.player.id, new Date());
    const checked = await call(
      'POST',
      `/v1/sessions/${sessionId}/checkins`,
      { badge, gear: 'V-03' },
      boss.token,
    );
    expect(checked.status).toBe(200);
    const roster = checked.json.data?.['roster'] as {
      name: string;
      vest: string;
    }[];
    expect(roster[0]).toMatchObject({ name: '@nour_7', vest: 'V-03' });

    const again = await call(
      'POST',
      `/v1/sessions/${sessionId}/checkins`,
      { badge, gear: 'V-04' },
      boss.token,
    );
    expect(again.json).toMatchObject({
      code: 'CHECKIN_REFUSED',
      detail: 'already-checked-in',
    });
    // Logs carry routes with ids masked, never badges or names.
    const log = lines.join('\n');
    expect(log).toContain('POST /v1/sessions/:id/checkins');
    expect(log).not.toContain('nour');
    expect(log).not.toContain(sessionId);
  });

  it('takes a match, streams its log to R2, and shows it to its player', async () => {
    const { call, passkeys, stored, env } = setup();
    const signUp = async (handle: string) => {
      const start = await call('POST', '/v1/signup/start', {
        handle,
        displayName: handle,
        birthYear: 1999,
        language: 'en',
        country: 'TN',
      });
      const done = await call('POST', '/v1/signup/finish', {
        challengeId: start.json.data?.['challengeId'],
        credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
      });
      return done.json.data as unknown as {
        token: string;
        badgeKey: string;
        player: { id: string };
      };
    };
    const boss = await signUp('boss_1');
    await call(
      'POST',
      `/v1/venues/${FIRST_VENUE_SLUG}/staff-claim`,
      { code: 'local-warehouse-claim' },
      boss.token,
    );
    const venue = await call(
      'GET',
      `/v1/venues/${FIRST_VENUE_SLUG}`,
      undefined,
      boss.token,
    );
    const maps = venue.json.data?.['maps'] as { id: string }[];
    const gear = venue.json.data?.['gear'] as { id: string; label: string }[];
    await built(call, boss.token, '01');
    const opened = await call(
      'POST',
      `/v1/venues/${FIRST_VENUE_SLUG}/sessions`,
      { mapId: maps[0].id },
      boss.token,
    );
    const sessionId = (opened.json.data?.['session'] as { id: string }).id;
    const nour = await signUp('nour_7');
    await call(
      'POST',
      `/v1/sessions/${sessionId}/checkins`,
      {
        badge: await badgeToken(nour.badgeKey, nour.player.id, new Date()),
        gear: 'V-01',
      },
      boss.token,
    );

    const vest = gear.find((g) => g.label === 'V-01')?.id ?? null;
    const slots = teamsFor('free-for-all', 3).map((team, i) => ({
      team,
      weapon: 'rifle' as const,
      gearId: i === 0 ? vest : null,
      label: `Bot ${i + 1}`,
    }));
    const arena = { widthM: 30, lengthM: 20, measured: false };
    const log = simulate({
      mode: 'free-for-all',
      durationS: 60,
      seed: 5,
      arena,
      slots,
    });
    const saved = await call(
      'POST',
      `/v1/sessions/${sessionId}/matches`,
      {
        mode: log.mode,
        startedAt: new Date(Date.now() + 1000).toISOString(),
        durationS: 60,
        seed: 5,
        simulated: true,
        arena,
        slots: log.slots,
        summary: summarize(log),
      },
      boss.token,
    );
    expect(saved.status).toBe(200);
    const { matchId, logPath } = saved.json.data as {
      matchId: string;
      logPath: string;
    };

    const raw = JSON.stringify(log);
    const put = await call('PUT', logPath, log, boss.token, {
      'content-length': String(raw.length),
    });
    expect(put.status).toBe(200);
    expect([...stored.values()]).toEqual([raw]);

    const view = await call(
      'GET',
      `/v1/matches/${matchId}`,
      undefined,
      nour.token,
    );
    expect(view.json.data).toMatchObject({
      hasLog: true,
      mode: 'free-for-all',
    });
    const games = await call('GET', '/v1/me/matches', undefined, nour.token);
    expect(games.json.data).toHaveLength(1);
    const careerAnswer = await call(
      'GET',
      '/v1/me/career',
      undefined,
      nour.token,
    );
    expect(careerAnswer.json.data).toMatchObject({ matches: 1 });

    const progress = await call(
      'GET',
      '/v1/me/progress',
      undefined,
      nour.token,
    );
    expect(progress.status).toBe(200);
    expect(progress.json.data?.['level']).toBe(1);
    const board = await call(
      'GET',
      `/v1/venues/${FIRST_VENUE_SLUG}/leaderboard?scope=country&period=all`,
      undefined,
      nour.token,
    );
    expect(board.json.data).toMatchObject({ scope: 'country', period: 'all' });
    const rows = board.json.data?.['rows'] as { name: string; you: boolean }[];
    expect(rows.map((r) => [r.name, r.you])).toEqual([['@nour_7', true]]);
    const skills = await call(
      'GET',
      `/v1/sessions/${sessionId}/skills?mode=free-for-all`,
      undefined,
      boss.token,
    );
    expect(skills.json.data).toHaveLength(1);
    expect(
      (skills.json.data as unknown as { points: number }[])[0].points,
    ).toBeGreaterThanOrEqual(0);

    // Without a log bucket (R2 off), the hub isn't asked for the raw log.
    const withoutLogs = env as { LOGS?: unknown };
    const bucket = withoutLogs.LOGS;
    delete withoutLogs.LOGS;
    const again = await call(
      'POST',
      `/v1/sessions/${sessionId}/matches`,
      {
        mode: log.mode,
        startedAt: new Date(Date.now() + 2000).toISOString(),
        durationS: 60,
        seed: 5,
        simulated: true,
        arena,
        slots: log.slots,
        summary: summarize(log),
      },
      boss.token,
    );
    expect(again.json.data?.['logPath']).toBeNull();
    withoutLogs.LOGS = bucket;
  });
});

describe('lasertag-edge social routes', () => {
  // Tuesday 1 December 2026: a transfer window is open.
  const now = () => new Date('2026-12-01T10:00:00Z');

  it('runs friends, a clan, its chat and a meeting over HTTP', async () => {
    const { call, passkeys, env } = setup(now);
    const signUp = async (handle: string) => {
      const start = await call('POST', '/v1/signup/start', {
        handle,
        displayName: handle,
        birthYear: 2000,
        language: 'en',
        country: 'TN',
      });
      const done = await call('POST', '/v1/signup/finish', {
        challengeId: start.json.data?.['challengeId'],
        credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
      });
      return done.json.data as unknown as {
        token: string;
        player: { id: string };
      };
    };
    const nour = await signUp('nour_7');
    const sami = await signUp('sami_3');

    await call('POST', '/v1/me/friends', { handle: 'sami_3' }, nour.token);
    const accepted = await call(
      'POST',
      `/v1/me/friends/${nour.player.id}/accept`,
      undefined,
      sami.token,
    );
    expect(
      (accepted.json.data?.['friends'] as { handle: string }[]).map(
        (f) => f.handle,
      ),
    ).toEqual(['nour_7']);

    const created = await call(
      'POST',
      '/v1/clans',
      { name: 'Barq Lions', tag: 'أسد', venue: FIRST_VENUE_SLUG },
      nour.token,
    );
    expect(created.status).toBe(200);
    const clanId = (created.json.data?.['clan'] as { id: string }).id;
    const byTag = await call(
      'GET',
      `/v1/clans/by-tag/${encodeURIComponent('اسد')}`,
      undefined,
      sami.token,
    );
    expect((byTag.json.data?.['clan'] as { id: string }).id).toBe(clanId);

    await call(
      'POST',
      `/v1/clans/${clanId}/invites`,
      { handle: 'sami_3' },
      nour.token,
    );
    const mine = await call('GET', '/v1/me/clan', undefined, sami.token);
    const invite = (mine.json.data?.['invites'] as { id: string }[])[0];
    await call(
      'POST',
      `/v1/clan-requests/${invite.id}/accept`,
      undefined,
      sami.token,
    );
    const promoted = await call(
      'PUT',
      `/v1/clans/${clanId}/members/${sami.player.id}`,
      { role: 'officer' },
      nour.token,
    );
    expect(
      (promoted.json.data?.['members'] as { role: string }[]).map(
        (m) => m.role,
      ),
    ).toEqual(['leader', 'officer']);
    const patched = await call(
      'PATCH',
      `/v1/clans/${clanId}`,
      { recruiting: false },
      sami.token,
    );
    expect(
      (patched.json.data?.['clan'] as { recruiting: boolean }).recruiting,
    ).toBe(false);

    await call(
      'POST',
      `/v1/clans/${clanId}/messages`,
      { text: 'Saturday?' },
      sami.token,
    );
    const blocked = await call(
      'POST',
      `/v1/clans/${clanId}/messages`,
      { text: 'whatsapp me' },
      sami.token,
    );
    expect(blocked.json).toMatchObject({
      code: 'MESSAGE_BLOCKED',
      detail: 'contact',
    });
    const chat = await call(
      'GET',
      `/v1/clans/${clanId}/messages?after=`,
      undefined,
      nour.token,
    );
    expect(
      (chat.json.data as unknown as { text: string }[]).map((m) => m.text),
    ).toEqual(['Saturday?']);

    const meeting = await call(
      'POST',
      `/v1/clans/${clanId}/meetings`,
      { title: 'Plan', startsAt: '2026-12-05T17:00:00Z', durationMin: 30 },
      sami.token,
    );
    const meetingId = meeting.json.data?.['id'] as string;
    const rsvp = await call(
      'PUT',
      `/v1/meetings/${meetingId}/rsvp`,
      { answer: 'no' },
      nour.token,
    );
    expect(rsvp.json.data?.['rsvp']).toEqual({ yes: 1, maybe: 0, no: 1 });

    // The live board: a ticket opens the socket, through the room binding.
    const ticket = await call(
      'POST',
      `/v1/meetings/${meetingId}/ticket`,
      undefined,
      nour.token,
    );
    const pass = ticket.json.data as unknown as {
      ticket: string;
      path: string;
    };
    const forwarded: Request[] = [];
    const withBoards: Env = {
      ...env,
      BOARDS: {
        idFromName: (name) => name,
        get: () => ({
          fetch: async (request: Request) => {
            forwarded.push(request);
            return new Response('room');
          },
        }),
      },
    };
    const open = (path: string, upgrade = true) =>
      handleRequest(
        new Request(`https://edge.test${path}`, {
          headers: {
            origin: ORIGIN,
            ...(upgrade ? { upgrade: 'websocket' } : {}),
          },
        }),
        withBoards,
        { now },
      );
    expect(
      (await open(`${pass.path}?ticket=${pass.ticket}`, false)).status,
    ).toBe(426);
    expect((await open(`${pass.path}?ticket=nope`)).status).toBe(401);
    expect(
      await (await open(`${pass.path}?ticket=${pass.ticket}`)).text(),
    ).toBe('room');
    expect(forwarded[0].headers.get('x-barq-player')).toBe(nour.player.id);
  });
});

describe('lasertag-edge booking routes', () => {
  // Monday 30 November 2026, 11:00 in Tunis.
  const now = () => new Date('2026-11-30T10:00:00Z');
  const SIX_PM = '2026-11-30T17:00:00.000Z';

  it('books with a coupon over HTTP, and the counter finds it by code', async () => {
    const { call: shared, passkeys } = setup(now);
    // Its own client address: the file's other tests fill the shared minute.
    const call = (
      method: string,
      path: string,
      body?: unknown,
      token?: string,
    ) =>
      shared(method, path, body, token, { 'cf-connecting-ip': '203.0.113.9' });
    const signUp = async (handle: string) => {
      const start = await call('POST', '/v1/signup/start', {
        handle,
        displayName: handle,
        birthYear: 2000,
        language: 'en',
        country: 'TN',
      });
      const done = await call('POST', '/v1/signup/finish', {
        challengeId: start.json.data?.['challengeId'],
        credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
      });
      return done.json.data?.['token'] as string;
    };
    const boss = await signUp('boss_1');
    await call(
      'POST',
      `/v1/venues/${FIRST_VENUE_SLUG}/staff-claim`,
      { code: 'local-warehouse-claim' },
      boss,
    );
    const coupon = await call(
      'POST',
      `/v1/venues/${FIRST_VENUE_SLUG}/coupons`,
      { label: 'Ten off', kind: 'amount', value: 10_000, code: 'BARQ-TEN' },
      boss,
    );
    expect(coupon.json.data).toMatchObject({ code: 'BARQ-TEN', uses: 0 });

    const nour = await signUp('nour_7');
    const slots = await call(
      'GET',
      `/v1/venues/${FIRST_VENUE_SLUG}/slots?day=2026-11-30`,
      undefined,
      nour,
    );
    expect((slots.json.data?.['slots'] as unknown[]).length).toBe(8);
    const body = { start: SIX_PM, kind: 'open', party: 2, codes: ['barq-ten'] };
    const quoted = await call(
      'POST',
      `/v1/venues/${FIRST_VENUE_SLUG}/quote`,
      body,
      nour,
    );
    expect(quoted.json.data).toMatchObject({ subtotal: 30_000, total: 20_000 });
    const booked = await call(
      'POST',
      `/v1/venues/${FIRST_VENUE_SLUG}/bookings`,
      body,
      nour,
    );
    expect(booked.status).toBe(200);
    const code = booked.json.data?.['code'] as string;

    const found = await call(
      'GET',
      `/v1/venues/${FIRST_VENUE_SLUG}/bookings/by-code/${code}`,
      undefined,
      boss,
    );
    expect(found.json.data?.['owner']).toBe('nour_7');
    const mine = await call('GET', '/v1/me/bookings', undefined, nour);
    expect(mine.json.data).toHaveLength(1);
    const inbox = await call('GET', '/v1/me/inbox', undefined, nour);
    expect(inbox.json.data?.['unread']).toBe(1);
    const id = booked.json.data?.['id'] as string;
    const cancelled = await call(
      'POST',
      `/v1/bookings/${id}/cancel`,
      undefined,
      nour,
    );
    expect(cancelled.json.data?.['status']).toBe('cancelled');
    const off = await call(
      'PATCH',
      `/v1/coupons/${coupon.json.data?.['id'] as string}`,
      { active: false },
      boss,
    );
    expect(off.json.data?.['active']).toBe(false);
  });
});

describe('lasertag-edge guardian routes', () => {
  it('makes a child account, issues a phone code, and erases it', async () => {
    const { call: shared, passkeys } = setup();
    const call = (
      method: string,
      path: string,
      body?: unknown,
      token?: string,
    ) =>
      shared(method, path, body, token, { 'cf-connecting-ip': '203.0.113.10' });
    const start = await call('POST', '/v1/signup/start', {
      handle: 'mama_1',
      displayName: 'Mama',
      birthYear: 1985,
      language: 'ar',
      country: 'TN',
    });
    const done = await call('POST', '/v1/signup/finish', {
      challengeId: start.json.data?.['challengeId'],
      credential: fakeCredential('cred-mama', passkeys.lastChallenge()),
    });
    const token = done.json.data?.['token'] as string;
    const made = await call(
      'POST',
      '/v1/me/children',
      {
        handle: 'yassine_10',
        displayName: 'Yassine',
        birthYear: 2016,
        language: 'ar',
        consent: true,
        consentVersion: 'tn-2026-11',
      },
      token,
    );
    expect(made.status).toBe(200);
    const id = made.json.data?.['id'] as string;
    const code = await call(
      'POST',
      `/v1/me/children/${id}/device-code`,
      undefined,
      token,
    );
    expect(code.json.data?.['code']).toMatch(/^[0-9A-Z]{5}-[0-9A-Z]{5}$/);
    const progress = await call(
      'GET',
      `/v1/me/children/${id}/progress`,
      undefined,
      token,
    );
    expect(progress.json.data?.['level']).toBe(1);
    const erased = await call(
      'DELETE',
      `/v1/me/children/${id}`,
      undefined,
      token,
    );
    expect(erased.json.data).toEqual({ erased: true });
    const list = await call('GET', '/v1/me/children', undefined, token);
    expect(list.json.data).toEqual([]);
  });
});

describe('the two apps', () => {
  /** The live settings: `wrangler.jsonc` holds them, with comments. */
  const read = (path: string) =>
    readFileSync(new URL(path, import.meta.url), 'utf8');
  const setting = (name: string) =>
    new RegExp(`"${name}": "([^"]*)"`).exec(read('../wrangler.jsonc'))?.[1] ??
    '';
  const live = {
    ALLOWED_ORIGINS: setting('ALLOWED_ORIGINS'),
    RELATED_ORIGINS: setting('RELATED_ORIGINS'),
    RP_ID: setting('RP_ID'),
  } as Env;

  it('may both call, live and on a computer', async () => {
    for (const origin of [
      ...Object.values(BARQ_ORIGINS),
      ...Object.values(LOCAL_ORIGINS),
    ]) {
      const { env } = setup();
      const answer = await handleRequest(
        new Request('https://edge.test/v1/none', { headers: { origin } }),
        { ...env, ALLOWED_ORIGINS: live.ALLOWED_ORIGINS },
        { log: () => undefined },
      );
      expect(answer.headers.get('access-control-allow-origin')).toBe(origin);
    }
  });

  it('share the passkeys, and nothing else may use them', () => {
    expect(passkeyOrigins(live)).toEqual(Object.values(BARQ_ORIGINS));
    expect(
      passkeyOrigins({
        ...live,
        ALLOWED_ORIGINS: `${live.ALLOWED_ORIGINS},https://evil.example`,
      }),
    ).toEqual(Object.values(BARQ_ORIGINS));
  });

  it('agree with what the players’ app tells browsers', () => {
    const file = '../../products/lasertag/web/public/.well-known/webauthn';
    expect(JSON.parse(read(file))).toEqual({
      origins: live.RELATED_ORIGINS?.split(','),
    });
  });
});
