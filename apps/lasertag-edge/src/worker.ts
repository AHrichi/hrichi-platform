import {
  BODY_LIMIT_BYTES,
  MATCH_LIMITS,
  type ErrorCode,
  MIN_TOKEN_SECRET_LENGTH,
  verifyTicket,
} from '@ah/products/lasertag/domain';
import {
  createService,
  type LasertagService,
  ServiceError,
  simpleWebAuthnPasskeys,
} from '@ah/products/lasertag/server';
import { type D1Database, D1LasertagRepository } from './d1-repository';

/** The part of an R2 bucket binding this Worker uses. */
export interface LogBucket {
  put(
    key: string,
    value: ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
}

/** The Durable Object namespace of live tactic boards, one per meeting. */
export interface BoardRooms {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
}

/** Cloudflare's rate limit binding. */
export interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  readonly DB: D1Database;
  /** Signs sessions: `wrangler secret put LASERTAG_TOKEN_SECRET`, 32+ characters. */
  readonly LASERTAG_TOKEN_SECRET?: string;
  /** Lets the first manager claim a venue with no staff; unset turns it off. */
  readonly LASERTAG_BOOTSTRAP_CODE?: string;
  /** Pages allowed to call, comma-separated, exact origins. */
  readonly ALLOWED_ORIGINS: string;
  /** The passkeys' relying party: the app's domain, and its name. */
  readonly RP_ID: string;
  readonly RP_NAME: string;
  /** Every request, per IP. */
  readonly PER_IP?: RateLimit;
  /** Signing up or in, recovery and codes, per IP: guessing is slow. */
  readonly AUTH?: RateLimit;
  /** R2: raw match logs, written once by the hub, read for audits. */
  readonly LOGS?: LogBucket;
  /** Live tactic boards (Durable Objects, SQLite-backed, free plan). */
  readonly BOARDS?: BoardRooms;
}

export interface Deps {
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
  /** Tests pass a service; the Worker builds one on D1. */
  readonly service?: LasertagService;
}

const fallbackWindow = new Map<string, number[]>();
function fallbackLimit(key: string, limit: number, now: number): boolean {
  const recent = (fallbackWindow.get(key) ?? []).filter(
    (t) => now - t < 60_000,
  );
  if (recent.length >= limit) {
    fallbackWindow.set(key, recent);
    return false;
  }
  recent.push(now);
  fallbackWindow.set(key, recent);
  if (fallbackWindow.size > 5_000) fallbackWindow.clear();
  return true;
}

/** A rate limit binding's answer, or this isolate's own count if it fails. */
async function allows(
  binding: RateLimit | undefined,
  key: string,
  limit: number,
  now: number,
): Promise<boolean> {
  if (binding) {
    try {
      return (await binding.limit({ key })).success;
    } catch {
      // The binding is down: count here rather than turn people away.
    }
  }
  return fallbackLimit(key, limit, now);
}

function origins(env: Env): string[] {
  return env.ALLOWED_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export function isReady(env: Env): boolean {
  return (
    (env.LASERTAG_TOKEN_SECRET?.length ?? 0) >= MIN_TOKEN_SECRET_LENGTH &&
    Boolean(env.DB) &&
    Boolean(env.RP_ID)
  );
}

export function serviceFor(env: Env, now?: () => Date): LasertagService {
  return createService({
    repo: new D1LasertagRepository(env.DB),
    passkeys: simpleWebAuthnPasskeys({
      id: env.RP_ID,
      name: env.RP_NAME,
      // A passkey ceremony may only come from a page on the relying party.
      origins: origins(env).filter((o) => {
        const host = new URL(o).hostname;
        return host === env.RP_ID || host.endsWith(`.${env.RP_ID}`);
      }),
    }),
    secret: env.LASERTAG_TOKEN_SECRET ?? '',
    bootstrapCode: env.LASERTAG_BOOTSTRAP_CODE ?? null,
    now,
  });
}

const AUTH_ROUTES = new Set([
  '/v1/signup/start',
  '/v1/signup/finish',
  '/v1/signin/start',
  '/v1/signin/finish',
  '/v1/recovery/start',
  '/v1/recovery/finish',
  '/v1/me/claim',
  // Making a child's account, like signing up.
  '/v1/me/children',
]);

/**
 * BARQ's Worker (ADR-0033). CORS by exact origin; JSON bodies read under a
 * cap as they arrive; rate limits per IP, stricter for passkeys and codes;
 * never cached; logs carry the route, status and time, never names, badges
 * or codes. Every route is one call to the service.
 */
export async function handleRequest(
  request: Request,
  env: Env,
  deps: Deps = {},
): Promise<Response> {
  const started = Date.now();
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  const allowed = origin && origins(env).includes(origin) ? origin : null;
  const cors: Record<string, string> = allowed
    ? {
        'access-control-allow-origin': allowed,
        'access-control-allow-methods':
          'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'access-control-allow-headers': 'content-type, authorization',
        'access-control-max-age': '86400',
        vary: 'origin',
      }
    : { vary: 'origin' };
  // Ids in paths are replaced, so logs can't link a person to a session.
  const route = `${request.method} ${url.pathname.replace(/[0-9a-f-]{36}/g, ':id')}`;
  const log = (status: number, extra: Record<string, unknown> = {}) =>
    (deps.log ?? console.log)(
      JSON.stringify({ route, status, ms: Date.now() - started, ...extra }),
    );
  const send = (status: number, body: unknown) => {
    log(status);
    return json(status, body, cors);
  };
  const failure = (
    status: number,
    code: ErrorCode,
    message: string,
    extra: Record<string, unknown> = {},
  ) => send(status, { ok: false, code, message, ...extra });

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }
  const ready = isReady(env);
  if (url.pathname === '/health' && request.method === 'GET') {
    return json(200, { ok: true, ready }, cors);
  }
  if (!allowed) return failure(403, 'FORBIDDEN_ORIGIN', 'Origin not allowed');
  if (!ready && !deps.service) {
    return failure(503, 'UNAVAILABLE', 'BARQ isn’t set up on this server yet');
  }

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  // Passkeys and short codes are guessed where they're typed: the stricter
  // limit. Coupons stay under the general one: a personal code has 50 bits
  // and a campaign code is public by design, while a price is re-quoted on
  // every change of a booking.
  const auth = request.method === 'POST' && AUTH_ROUTES.has(url.pathname);
  if (
    !(await allows(env.PER_IP, ip, 120, started)) ||
    (auth && !(await allows(env.AUTH, `auth:${ip}`, 20, started)))
  ) {
    return failure(429, 'RATE_LIMITED', 'Too many requests', {
      retryAfterSec: 60,
    });
  }

  // A meeting's live board: the ticket is the pass, checked here, so the
  // room only ever sees members of the meeting's clan.
  const live = /^\/v1\/meetings\/([0-9a-f-]{36})\/live$/.exec(url.pathname);
  if (live && request.method === 'GET') {
    if (request.headers.get('upgrade') !== 'websocket') {
      return failure(426, 'BAD_REQUEST', 'Open this as a WebSocket');
    }
    if (!env.BOARDS)
      return failure(503, 'UNAVAILABLE', 'Live boards aren’t set up');
    const claims = await verifyTicket(
      env.LASERTAG_TOKEN_SECRET ?? '',
      url.searchParams.get('ticket') ?? '',
      live[1],
      deps.now?.() ?? new Date(),
    );
    if (!claims) return failure(401, 'UNAUTHORIZED', 'Ask for a new ticket');
    const headers = new Headers(request.headers);
    headers.set('x-barq-player', claims.playerId);
    log(101);
    return env.BOARDS.get(env.BOARDS.idFromName(live[1])).fetch(
      new Request(request.url, { method: 'GET', headers }),
    );
  }

  const service = deps.service ?? serviceFor(env, deps.now);
  const token =
    request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1] ?? null;
  const body = async (cap: number = BODY_LIMIT_BYTES): Promise<unknown> => {
    if (!request.headers.get('content-type')?.includes('application/json')) {
      throw new BadBody(400, 'Send JSON');
    }
    const declared = Number(request.headers.get('content-length') ?? '0');
    if (declared > cap) throw new BadBody(413, 'Too large');
    const text = await readCapped(request, cap);
    if (text === null) throw new BadBody(413, 'Too large');
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new BadBody(400, 'Send JSON');
    }
  };

  try {
    const data = await dispatch(request.method, url.pathname, {
      service,
      token,
      body,
      query: url.searchParams,
      logsOn: Boolean(env.LOGS),
      // The raw log goes to R2 as it arrives, never parsed here: a Worker
      // on the free plan has about 10 ms of CPU per request.
      storeLog: async (key) => {
        if (!env.LOGS) throw new BadBody(503, 'Log storage isn’t set up');
        const declared = Number(request.headers.get('content-length') ?? '-1');
        if (declared < 0) throw new BadBody(411, 'Send the length');
        if (declared > MATCH_LIMITS.logBytes)
          throw new BadBody(413, 'Too large');
        if (!request.body) throw new BadBody(400, 'Send the log');
        await env.LOGS.put(key, request.body, {
          httpMetadata: { contentType: 'application/json' },
        });
      },
    });
    if (data === NOT_FOUND) return failure(404, 'NOT_FOUND', 'Not found');
    return send(200, { ok: true, data });
  } catch (error) {
    if (error instanceof BadBody) {
      return failure(
        error.status,
        error.status === 413
          ? 'TOO_LARGE'
          : error.status === 503
            ? 'UNAVAILABLE'
            : 'BAD_REQUEST',
        error.message,
      );
    }
    if (error instanceof ServiceError) {
      return failure(error.status, error.code, error.message, {
        ...(error.detail ? { detail: error.detail } : {}),
      });
    }
    // A crash still answers in the protocol, with CORS; the log names the
    // error, never what was sent.
    log(503, { error: error instanceof Error ? error.name : 'unknown' });
    return json(
      503,
      { ok: false, code: 'UNAVAILABLE', message: 'BARQ failed' },
      cors,
    );
  }
}

const NOT_FOUND = Symbol('not found');

async function dispatch(
  method: string,
  path: string,
  ctx: {
    service: LasertagService;
    token: string | null;
    body: (cap?: number) => Promise<unknown>;
    query: URLSearchParams;
    storeLog: (key: string) => Promise<void>;
    /** Raw match logs are kept (an R2 bucket is bound). */
    logsOn: boolean;
  },
): Promise<unknown> {
  const { service: s, token, body, query } = ctx;
  const put = method === 'PUT';
  const post = method === 'POST';
  const get = method === 'GET';
  const del = method === 'DELETE';
  const patch = method === 'PATCH';
  if (post && path === '/v1/signup/start') return s.signupStart(await body());
  if (post && path === '/v1/signup/finish') return s.signupFinish(await body());
  if (post && path === '/v1/signin/start') return s.signinStart();
  if (post && path === '/v1/signin/finish') return s.signinFinish(await body());
  if (post && path === '/v1/recovery/start')
    return s.recoveryStart(await body());
  if (post && path === '/v1/recovery/finish')
    return s.recoveryFinish(await body());
  if (get && path === '/v1/me') return s.me(token);
  if (post && path === '/v1/me/claim') return s.claimGuest(token, await body());
  if (get && path === '/v1/me/matches') return s.myMatches(token);
  if (get && path === '/v1/me/career') return s.career(token);
  if (get && path === '/v1/me/progress') return s.progress(token);
  if (path === '/v1/me/friends') {
    if (get) return s.friends(token);
    if (post) return s.addFriend(token, await body());
  }
  const friend = /^\/v1\/me\/friends\/([0-9a-f-]{36})(\/accept)?$/.exec(path);
  if (friend) {
    if (post && friend[2]) return s.acceptFriend(token, friend[1]);
    if (del && !friend[2]) return s.removeFriend(token, friend[1]);
    return NOT_FOUND;
  }
  if (get && path === '/v1/me/clan') return s.myClan(token);
  if (get && path === '/v1/me/bookings') return s.myBookings(token);
  if (path === '/v1/me/children') {
    if (get) return s.children(token);
    if (post) return s.addChild(token, await body());
  }
  const child =
    /^\/v1\/me\/children\/([0-9a-f-]{36})(\/device-code|\/progress|\/games)?$/.exec(
      path,
    );
  if (child) {
    const [, id, rest = ''] = child;
    if (post && rest === '/device-code') return s.childDeviceCode(token, id);
    if (get && rest === '/progress') return s.childProgress(token, id);
    if (get && rest === '/games') return s.childGames(token, id);
    if (del && rest === '') return s.removeChild(token, id);
    return NOT_FOUND;
  }
  if (get && path === '/v1/me/fights') return s.fights(token);
  if (get && path === '/v1/me/inbox') return s.inbox(token);
  if (post && path === '/v1/me/inbox/read') return s.readInbox(token);
  const byCode =
    /^\/v1\/venues\/([a-z0-9-]{1,60})\/bookings\/by-code\/([0-9A-Za-z-]{1,20})$/.exec(
      path,
    );
  if (byCode && get) return s.bookingByCode(token, byCode[1], byCode[2]);
  const booking =
    /^\/v1\/bookings\/([0-9a-f-]{36})(\/accept|\/decline|\/cancel)?$/.exec(
      path,
    );
  if (booking) {
    const [, id, rest = ''] = booking;
    if (get && rest === '') return s.booking(token, id);
    if (post && rest === '/accept') return s.answerInvite(token, id, true);
    if (post && rest === '/decline') return s.answerInvite(token, id, false);
    if (post && rest === '/cancel') return s.cancelBooking(token, id);
    return NOT_FOUND;
  }
  const coupon = /^\/v1\/coupons\/([0-9a-f-]{36})$/.exec(path);
  if (coupon && patch) {
    const change = (await body()) as { active?: unknown };
    return s.setCouponActive(token, coupon[1], change?.active === true);
  }
  const fight = /^\/v1\/fights\/([0-9a-f-]{36})\/(accept|decline|result)$/.exec(
    path,
  );
  if (fight && post) {
    const [, id, action] = fight;
    if (action === 'accept') return s.acceptFight(token, id, await body());
    if (action === 'decline') return s.declineFight(token, id);
    return s.fightResult(token, id, await body());
  }
  if (path === '/v1/clans') {
    if (get) return s.clans(token, query.get('recruiting') === '1');
    if (post) return s.createClan(token, await body());
  }
  const byTag = /^\/v1\/clans\/by-tag\/([^/]{1,60})$/.exec(path);
  if (byTag && get) {
    let tag = '';
    try {
      tag = decodeURIComponent(byTag[1]);
    } catch {
      return NOT_FOUND;
    }
    return s.clan(token, tag);
  }
  const clan =
    /^\/v1\/clans\/([0-9a-f-]{36})(\/[a-z]+)?(?:\/([0-9a-f-]{36}))?$/.exec(
      path,
    );
  if (clan) {
    const [, id, rest = '', other] = clan;
    if (patch && rest === '') return s.updateClan(token, id, await body());
    if (post && rest === '/join') return s.askToJoin(token, id);
    if (post && rest === '/invites') return s.invite(token, id, await body());
    if (post && rest === '/leave') return s.leaveClan(token, id);
    if (rest === '/members' && other) {
      if (put) return s.setRole(token, id, other, await body());
      if (del) return s.removeMember(token, id, other);
    }
    if (rest === '/messages' && !other) {
      if (get) return s.messages(token, id, query.get('after'));
      if (post) return s.postMessage(token, id, await body());
    }
    if (rest === '/meetings' && !other) {
      if (get) return s.meetings(token, id);
      if (post) return s.createMeeting(token, id, await body());
    }
    return NOT_FOUND;
  }
  const answer =
    /^\/v1\/clan-requests\/([0-9a-f-]{36})\/(accept|decline)$/.exec(path);
  if (answer && post)
    return s.answerRequest(token, answer[1], answer[2] === 'accept');
  const message = /^\/v1\/messages\/([0-9a-f-]{36})(\/report)?$/.exec(path);
  if (message) {
    if (post && message[2])
      return s.reportMessage(token, message[1], await body());
    if (del && !message[2]) return s.hideMessage(token, message[1]);
    return NOT_FOUND;
  }
  const meeting = /^\/v1\/meetings\/([0-9a-f-]{36})(\/rsvp|\/ticket)?$/.exec(
    path,
  );
  if (meeting) {
    const [, id, rest = ''] = meeting;
    if (get && rest === '') return s.meeting(token, id);
    if (put && rest === '/rsvp') return s.rsvp(token, id, await body());
    if (post && rest === '/ticket') return s.boardTicket(token, id);
    return NOT_FOUND;
  }

  const venue = /^\/v1\/venues\/([a-z0-9-]{1,60})(\/[a-z-]+)?$/.exec(path);
  if (venue) {
    const [, slug, rest = ''] = venue;
    if (get && rest === '') return s.venue(token, slug);
    if (post && rest === '/staff-claim')
      return s.staffClaim(token, slug, await body());
    if (post && rest === '/recovery')
      return s.issueRecovery(token, slug, await body());
    if (post && rest === '/guests')
      return s.createGuest(token, slug, await body());
    if (get && rest === '/sessions') return s.openSessions(token, slug);
    if (get && rest === '/slots') return s.slots(token, slug, query.get('day'));
    if (post && rest === '/quote') return s.quote(token, slug, await body());
    if (rest === '/bookings') {
      if (get) return s.venueBookings(token, slug, query.get('day'));
      if (post) return s.book(token, slug, await body());
    }
    if (rest === '/coupons') {
      if (get) return s.coupons(token, slug);
      if (post) return s.createCoupon(token, slug, await body());
    }
    if (post && rest === '/fights')
      return s.challenge(token, slug, await body());
    if (get && rest === '/leaderboard') {
      return s.leaderboard(
        token,
        slug,
        query.get('scope'),
        query.get('period'),
      );
    }
    if (post && rest === '/sessions')
      return s.openSession(token, slug, await body());
    return NOT_FOUND;
  }
  const session = /^\/v1\/sessions\/([0-9a-f-]{36})(\/[a-z]+)?$/.exec(path);
  if (session) {
    const [, id, rest = ''] = session;
    if (get && rest === '') return s.session(token, id);
    if (post && rest === '/close') return s.closeSession(token, id);
    if (get && rest === '/skills')
      return s.rosterSkills(token, id, query.get('mode'));
    if (post && rest === '/checkins') return s.checkIn(token, id, await body());
    if (post && rest === '/matches') {
      const saved = await s.uploadMatch(
        token,
        id,
        await body(MATCH_LIMITS.uploadBytes),
      );
      // Without a log bucket, the hub isn't asked to send the raw log.
      return ctx.logsOn ? saved : { ...saved, logPath: null };
    }
    return NOT_FOUND;
  }
  const match = /^\/v1\/matches\/([0-9a-f-]{36})(\/log)?$/.exec(path);
  if (match) {
    const [, id, rest = ''] = match;
    if (get && rest === '') return s.match(token, id);
    if (put && rest === '/log') return s.attachLog(token, id, ctx.storeLog);
    return NOT_FOUND;
  }
  const checkIn = /^\/v1\/checkins\/([0-9a-f-]{36})$/.exec(path);
  if (checkIn && del) return s.release(token, checkIn[1]);
  return NOT_FOUND;
}

class BadBody extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The body as text, or null past `cap` bytes: read as it arrives. */
async function readCapped(
  request: Request,
  cap: number,
): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(all);
}

function json(status: number, body: unknown, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...headers,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

/** The daily sweep: expired guests and abandoned ceremonies. */
export async function sweep(env: Env, deps: Deps = {}): Promise<void> {
  if (!isReady(env)) return;
  const result = await (deps.service ?? serviceFor(env, deps.now)).sweep();
  (deps.log ?? console.log)(JSON.stringify({ route: 'sweep', ...result }));
}
