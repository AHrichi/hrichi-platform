import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  type KeyValueStore,
  type PasskeyDevice,
  PasskeyError,
} from '@ah/products/lasertag/data-access';
import {
  applyOp,
  type BoardServerMessage,
  type BoardState,
  EMPTY_BOARD,
  FIRST_VENUE_SLUG,
} from '@ah/products/lasertag/domain';
import {
  createService,
  type LasertagService,
  MemoryRepository,
  ServiceError,
} from '@ah/products/lasertag/server';
import {
  fakeCredential,
  fakePasskeys,
} from '@ah/products/lasertag/server/testing';
import { SiteConfigService } from '@ah/shared/site-config';
import { LASERTAG_ROUTES } from '../lasertag.routes';
import { PASSKEYS, SESSION_STORAGE } from '../state/barq-session';

export const BOOTSTRAP = 'test-warehouse-claim';
const BASE = 'http://edge.test';

/**
 * The real service in memory behind `fetch`, as lasertag-edge would answer,
 * and a passkey device that echoes the server's challenge. Screens run
 * against the same rules as production, without a network or a browser
 * authenticator.
 */
export function fakeBackend(now?: () => Date) {
  const passkeys = fakePasskeys();
  const service = createService({
    repo: new MemoryRepository(),
    passkeys,
    secret: 'a-test-secret-that-is-long-enough-for-hmac',
    bootstrapCode: BOOTSTRAP,
    now,
  });
  let credentialCount = 0;
  const device: PasskeyDevice & { cancelNext: boolean } = {
    cancelNext: false,
    supported: () => true,
    async create() {
      if (device.cancelNext) {
        device.cancelNext = false;
        throw new PasskeyError('cancelled');
      }
      credentialCount += 1;
      return fakeCredential(
        `cred-${credentialCount}`,
        passkeys.lastChallenge(),
      );
    },
    async get() {
      return fakeCredential('cred-1', passkeys.lastChallenge());
    },
  };
  const fetcher = async (url: string, init?: RequestInit) => {
    const { pathname: path, searchParams: query } = new URL(url);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const auth = (init?.headers as Record<string, string> | undefined)?.[
      'authorization'
    ];
    const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
    try {
      return answer(200, {
        ok: true,
        data: await route(service, method, path, body, token, query),
      });
    } catch (error) {
      if (error instanceof ServiceError) {
        return answer(error.status, {
          ok: false,
          code: error.code,
          message: error.message,
          ...(error.detail ? { detail: error.detail } : {}),
        });
      }
      throw error;
    }
  };
  const memory = new Map<string, string>();
  const storage: KeyValueStore = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => void memory.set(key, value),
    removeItem: (key) => void memory.delete(key),
  };
  return { service, passkeys, device, fetcher, storage };
}

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

async function route(
  s: LasertagService,
  method: string,
  path: string,
  body: unknown,
  token: string | null,
  query: URLSearchParams,
): Promise<unknown> {
  const slug = FIRST_VENUE_SLUG;
  const venue = `/v1/venues/${slug}`;
  const session = /^\/v1\/sessions\/([0-9a-f-]{36})(\/[a-z]+)?$/.exec(path);
  if (path === '/v1/signup/start') return s.signupStart(body);
  if (path === '/v1/signup/finish') return s.signupFinish(body);
  if (path === '/v1/signin/start') return s.signinStart();
  if (path === '/v1/signin/finish') return s.signinFinish(body);
  if (path === '/v1/recovery/start') return s.recoveryStart(body);
  if (path === '/v1/recovery/finish') return s.recoveryFinish(body);
  if (path === '/v1/me') return s.me(token);
  if (path === '/v1/me/claim') return s.claimGuest(token, body);
  if (path === '/v1/me/matches') return s.myMatches(token);
  if (path === '/v1/me/career') return s.career(token);
  if (path === '/v1/me/progress') return s.progress(token);
  if (path === '/v1/me/friends') {
    return method === 'GET' ? s.friends(token) : s.addFriend(token, body);
  }
  const friend = /^\/v1\/me\/friends\/([0-9a-f-]{36})(\/accept)?$/.exec(path);
  if (friend) {
    return friend[2]
      ? s.acceptFriend(token, friend[1])
      : s.removeFriend(token, friend[1]);
  }
  if (path === '/v1/me/clan') return s.myClan(token);
  if (path === '/v1/me/bookings') return s.myBookings(token);
  if (path === '/v1/me/children') {
    return method === 'GET' ? s.children(token) : s.addChild(token, body);
  }
  const child =
    /^\/v1\/me\/children\/([0-9a-f-]{36})(\/device-code|\/progress|\/games)?$/.exec(
      path,
    );
  if (child) {
    const [, id, rest = ''] = child;
    if (rest === '/device-code') return s.childDeviceCode(token, id);
    if (rest === '/progress') return s.childProgress(token, id);
    if (rest === '/games') return s.childGames(token, id);
    return s.removeChild(token, id);
  }
  if (path === '/v1/me/fights') return s.fights(token);
  if (path === '/v1/me/inbox') return s.inbox(token);
  if (path === '/v1/me/inbox/read') return s.readInbox(token);
  if (path === `${venue}/slots`) return s.slots(token, slug, query.get('day'));
  if (path === `${venue}/quote`) return s.quote(token, slug, body);
  if (path === `${venue}/bookings`) {
    return method === 'GET'
      ? s.venueBookings(token, slug, query.get('day'))
      : s.book(token, slug, body);
  }
  const byCode = new RegExp(`^${venue}/bookings/by-code/(.+)$`).exec(path);
  if (byCode)
    return s.bookingByCode(token, slug, decodeURIComponent(byCode[1]));
  if (path === `${venue}/coupons`) {
    return method === 'GET'
      ? s.coupons(token, slug)
      : s.createCoupon(token, slug, body);
  }
  if (path === `${venue}/fights`) return s.challenge(token, slug, body);
  const booking =
    /^\/v1\/bookings\/([0-9a-f-]{36})(\/accept|\/decline|\/cancel)?$/.exec(
      path,
    );
  if (booking) {
    const [, id, rest = ''] = booking;
    if (rest === '/accept') return s.answerInvite(token, id, true);
    if (rest === '/decline') return s.answerInvite(token, id, false);
    if (rest === '/cancel') return s.cancelBooking(token, id);
    return s.booking(token, id);
  }
  const coupon = /^\/v1\/coupons\/([0-9a-f-]{36})$/.exec(path);
  if (coupon) {
    return s.setCouponActive(
      token,
      coupon[1],
      (body as { active?: boolean })?.active === true,
    );
  }
  const fight = /^\/v1\/fights\/([0-9a-f-]{36})\/(accept|decline|result)$/.exec(
    path,
  );
  if (fight) {
    const [, id, action] = fight;
    if (action === 'accept') return s.acceptFight(token, id, body);
    if (action === 'decline') return s.declineFight(token, id);
    return s.fightResult(token, id, body);
  }
  if (path === '/v1/clans') {
    return method === 'GET'
      ? s.clans(token, query.get('recruiting') === '1')
      : s.createClan(token, body);
  }
  const byTag = /^\/v1\/clans\/by-tag\/([^/]+)$/.exec(path);
  if (byTag) return s.clan(token, decodeURIComponent(byTag[1]));
  const clan =
    /^\/v1\/clans\/([0-9a-f-]{36})(\/[a-z]+)?(?:\/([0-9a-f-]{36}))?$/.exec(
      path,
    );
  if (clan) {
    const [, id, rest = '', other] = clan;
    if (rest === '') return s.updateClan(token, id, body);
    if (rest === '/join') return s.askToJoin(token, id);
    if (rest === '/invites') return s.invite(token, id, body);
    if (rest === '/leave') return s.leaveClan(token, id);
    if (rest === '/members' && other) {
      return method === 'PUT'
        ? s.setRole(token, id, other, body)
        : s.removeMember(token, id, other);
    }
    if (rest === '/messages') {
      return method === 'GET'
        ? s.messages(token, id, query.get('after'))
        : s.postMessage(token, id, body);
    }
    if (rest === '/meetings') {
      return method === 'GET'
        ? s.meetings(token, id)
        : s.createMeeting(token, id, body);
    }
  }
  const answer =
    /^\/v1\/clan-requests\/([0-9a-f-]{36})\/(accept|decline)$/.exec(path);
  if (answer) return s.answerRequest(token, answer[1], answer[2] === 'accept');
  const message = /^\/v1\/messages\/([0-9a-f-]{36})(\/report)?$/.exec(path);
  if (message) {
    return message[2]
      ? s.reportMessage(token, message[1], body)
      : s.hideMessage(token, message[1]);
  }
  const meeting = /^\/v1\/meetings\/([0-9a-f-]{36})(\/rsvp|\/ticket)?$/.exec(
    path,
  );
  if (meeting) {
    const [, id, rest = ''] = meeting;
    if (rest === '/rsvp') return s.rsvp(token, id, body);
    if (rest === '/ticket') return s.boardTicket(token, id);
    return s.meeting(token, id);
  }
  const match = /^\/v1\/matches\/([0-9a-f-]{36})(\/log)?$/.exec(path);
  if (match && !match[2]) return s.match(token, match[1]);
  if (match) return s.attachLog(token, match[1], async () => undefined);
  if (path === venue) return s.venue(token, slug);
  if (path === `${venue}/leaderboard`) {
    return s.leaderboard(token, slug, query.get('scope'), query.get('period'));
  }
  if (path === `${venue}/staff-claim`) return s.staffClaim(token, slug, body);
  if (path === `${venue}/recovery`) return s.issueRecovery(token, slug, body);
  if (path === `${venue}/guests`) return s.createGuest(token, slug, body);
  if (path === `${venue}/sessions`) {
    return method === 'GET'
      ? s.openSessions(token, slug)
      : s.openSession(token, slug, body);
  }
  if (session && !session[2]) return s.session(token, session[1]);
  if (session?.[2] === '/close') return s.closeSession(token, session[1]);
  if (session?.[2] === '/skills') {
    return s.rosterSkills(token, session[1], query.get('mode'));
  }
  if (session?.[2] === '/checkins') return s.checkIn(token, session[1], body);
  if (session?.[2] === '/matches')
    return s.uploadMatch(token, session[1], body);
  const release = /^\/v1\/checkins\/([0-9a-f-]{36})$/.exec(path);
  if (release) return s.release(token, release[1]);
  throw new ServiceError('NOT_FOUND', 404, `No route ${method} ${path}`);
}

/** TestBed with BARQ's routes, the fake backend and a site config naming it. */
export function setupBarq(now?: () => Date) {
  const backend = fakeBackend(now);
  vi.stubGlobal('fetch', backend.fetcher);
  vi.stubGlobal('WebSocket', FakeLiveSocket);
  FakeLiveSocket.rooms.clear();
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter(LASERTAG_ROUTES),
      { provide: PASSKEYS, useValue: backend.device },
      { provide: SESSION_STORAGE, useValue: backend.storage },
      {
        provide: SiteConfigService,
        useValue: { load: async () => ({ lasertagUrl: BASE }) },
      },
    ],
  });
  return backend;
}

/**
 * The live tactic board's room in memory, behind `WebSocket`: it applies
 * ops in order and sends each to everyone in the meeting, as the Durable
 * Object does. The ticket was issued by the real service; the room trusts
 * the URL, which is enough for screen tests.
 */
export class FakeLiveSocket extends EventTarget {
  static readonly OPEN = 1;
  static readonly rooms = new Map<
    string,
    { state: BoardState; sockets: Set<FakeLiveSocket> }
  >();
  readyState = 0;
  private readonly room: { state: BoardState; sockets: Set<FakeLiveSocket> };

  constructor(url: string) {
    super();
    const meeting =
      /\/v1\/meetings\/([0-9a-f-]{36})\/live/.exec(url)?.[1] ?? '';
    const rooms = FakeLiveSocket.rooms;
    if (!rooms.has(meeting))
      rooms.set(meeting, { state: EMPTY_BOARD, sockets: new Set() });
    this.room = rooms.get(meeting) as {
      state: BoardState;
      sockets: Set<FakeLiveSocket>;
    };
    setTimeout(() => {
      this.readyState = FakeLiveSocket.OPEN;
      this.room.sockets.add(this);
      const present = this.room.sockets.size;
      this.receive({ type: 'state', state: this.room.state, present });
      for (const s of this.room.sockets)
        if (s !== this) s.receive({ type: 'present', present });
    });
  }

  send(text: string): void {
    const { op } = JSON.parse(text) as { op: Parameters<typeof applyOp>[1] };
    const next = applyOp(this.room.state, op);
    if (typeof next === 'string') {
      this.receive({ type: 'refused', problem: next });
      return;
    }
    this.room.state = next;
    for (const s of this.room.sockets) {
      s.receive({ type: 'op', op, version: next.version, by: 'test' });
    }
  }

  close(): void {
    this.readyState = 3;
    this.room.sockets.delete(this);
    this.dispatchEvent(new Event('close'));
  }

  private receive(message: BoardServerMessage): void {
    this.dispatchEvent(
      new MessageEvent('message', { data: JSON.stringify(message) }),
    );
  }
}
