import {
  BODY_LIMIT_BYTES,
  MATCH_LIMITS,
  type ErrorCode,
  MIN_TOKEN_SECRET_LENGTH,
  pushPayload,
  verifyTicket,
} from '@ah/products/lasertag/domain';
import {
  createService,
  dispatch,
  type LasertagService,
  NO_ROUTE,
  type PushSender,
  ServiceError,
  simpleWebAuthnPasskeys,
} from '@ah/products/lasertag/server';
import { sendPush } from '@ah/shared/push-sender';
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
  /**
   * Other addresses that may use those passkeys, comma-separated: the
   * team's app (ADR-0072). Browsers check it themselves too, in the
   * relying party's `/.well-known/webauthn`.
   */
  readonly RELATED_ORIGINS?: string;
  /**
   * Web Push keys (base64url), so news reaches phones (ADR-0070). Unset,
   * news stays in the app. `node tools/scripts/lasertag-push.mjs` makes them.
   */
  readonly VAPID_PUBLIC_KEY?: string;
  readonly VAPID_PRIVATE_KEY?: string;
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

const listed = (value = ''): string[] =>
  value
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

const origins = (env: Env): string[] => listed(env.ALLOWED_ORIGINS);

/** Where a passkey may be used: on the relying party, or where it says. */
export function passkeyOrigins(env: Env): string[] {
  const related = listed(env.RELATED_ORIGINS);
  return origins(env).filter((o) => {
    const host = new URL(o).hostname;
    return (
      host === env.RP_ID ||
      host.endsWith(`.${env.RP_ID}`) ||
      related.includes(o)
    );
  });
}

export function isReady(env: Env): boolean {
  return (
    (env.LASERTAG_TOKEN_SECRET?.length ?? 0) >= MIN_TOKEN_SECRET_LENGTH &&
    Boolean(env.DB) &&
    Boolean(env.RP_ID)
  );
}

/** A phone that doesn't answer in time counts as missed. */
const PUSH_TIMEOUT_MS = 8_000;

/** Sends news with the Worker's keys; null while they aren't set. */
export function pushSender(
  env: Pick<Env, 'VAPID_PUBLIC_KEY' | 'VAPID_PRIVATE_KEY' | 'RP_ID'>,
  now: () => Date = () => new Date(),
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): PushSender | null {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = env;
  if (!publicKey || !privateKey) return null;
  // The contact push services ask for: the app's own address.
  const keys = { publicKey, privateKey, subject: `https://${env.RP_ID}` };
  return {
    publicKey,
    async send(phone, message, ttlSeconds) {
      try {
        const result = await sendPush(
          {
            endpoint: phone.endpoint,
            keys: { p256dh: phone.p256dh, auth: phone.auth },
          },
          pushPayload(message),
          keys,
          { now: now(), ttlSeconds, urgent: message.urgent },
          (input, init) =>
            fetchFn(input, {
              ...init,
              signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
            }),
        );
        if (result.ok) return 'sent';
        return result.gone ? 'gone' : 'failed';
      } catch {
        // Unreachable, too slow, or keys a browser made up.
        return 'failed';
      }
    },
  };
}

export function serviceFor(env: Env, now?: () => Date): LasertagService {
  return createService({
    repo: new D1LasertagRepository(env.DB),
    passkeys: simpleWebAuthnPasskeys({
      id: env.RP_ID,
      name: env.RP_NAME,
      origins: passkeyOrigins(env),
    }),
    secret: env.LASERTAG_TOKEN_SECRET ?? '',
    bootstrapCode: env.LASERTAG_BOOTSTRAP_CODE ?? null,
    push: pushSender(env, now),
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
    if (data === NO_ROUTE) return failure(404, 'NOT_FOUND', 'Not found');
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
