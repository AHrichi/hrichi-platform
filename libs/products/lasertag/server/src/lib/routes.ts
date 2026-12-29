import { MATCH_LIMITS } from '@ah/products/lasertag/domain';
import type { LasertagService } from './service';

/** What a request brings to the route table. */
export interface RouteContext {
  readonly service: LasertagService;
  readonly token: string | null;
  /** The JSON body, read when a route asks for it, under a cap. */
  readonly body: (cap?: number) => Promise<unknown>;
  readonly query: URLSearchParams;
  readonly storeLog: (key: string) => Promise<void>;
  /** Raw match logs are kept (an R2 bucket is bound). */
  readonly logsOn: boolean;
}

/** No route matches the method and path. */
export const NO_ROUTE = Symbol('no route');

/**
 * BARQ's routes, each one call to the service. The Worker, the in-browser
 * demo and the screen tests all go through this one table, so none of them
 * can drift from the others.
 */
export async function dispatch(
  method: string,
  path: string,
  ctx: RouteContext,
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
    return NO_ROUTE;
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
    return NO_ROUTE;
  }
  if (get && path === '/v1/me/fights') return s.fights(token);
  if (post && path === '/v1/me/push') return s.pushOn(token, await body());
  if (post && path === '/v1/me/push/off') return s.pushOff(token, await body());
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
    return NO_ROUTE;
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
      return NO_ROUTE;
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
    return NO_ROUTE;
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
    return NO_ROUTE;
  }
  const meeting = /^\/v1\/meetings\/([0-9a-f-]{36})(\/rsvp|\/ticket)?$/.exec(
    path,
  );
  if (meeting) {
    const [, id, rest = ''] = meeting;
    if (get && rest === '') return s.meeting(token, id);
    if (put && rest === '/rsvp') return s.rsvp(token, id, await body());
    if (post && rest === '/ticket') return s.boardTicket(token, id);
    return NO_ROUTE;
  }

  const gear = /^\/v1\/gear\/([0-9a-f-]{36})$/.exec(path);
  if (gear && patch) return s.setGearStatus(token, gear[1], await body());
  const member =
    /^\/v1\/venues\/([a-z0-9-]{1,60})\/staff\/([0-9a-f-]{36})$/.exec(path);
  if (member && del) return s.removeStaff(token, member[1], member[2]);
  const event = /^\/v1\/events\/([0-9a-f-]{36})(\/[a-z]+)?$/.exec(path);
  if (event) {
    const [, id, rest = ''] = event;
    if (put && rest === '') return s.changeEvent(token, id, await body());
    if (del && rest === '') return s.deleteEvent(token, id);
    if (put && rest === '/going') return s.setGoing(token, id, await body());
    if (post && rest === '/announce') return s.announce(token, id);
    if (post && rest === '/news') return s.sendNews(token, id, await body());
    if (post && rest === '/cancel')
      return s.cancelEvent(token, id, await body());
    if (get && rest === '/tournament') return s.tournament(token, id);
    if (put && rest === '/tournament')
      return s.saveTournament(token, id, await body());
    return NO_ROUTE;
  }
  const news = /^\/v1\/news\/([0-9a-f-]{36})\/send$/.exec(path);
  if (news && post) return s.pushNews(token, news[1]);
  const drawing =
    /^\/v1\/venues\/([a-z0-9-]{1,60})\/arenas\/([0-9a-f-]{36})$/.exec(path);
  if (drawing && del) return s.deleteArena(token, drawing[1], drawing[2]);
  const venue = /^\/v1\/venues\/([a-z0-9-]{1,60})(\/[a-z-]+)?$/.exec(path);
  if (venue) {
    const [, slug, rest = ''] = venue;
    if (get && rest === '') return s.venue(token, slug);
    if (put && rest === '/calendar')
      return s.saveCalendar(token, slug, await body());
    if (put && rest === '/map') return s.measureMap(token, slug, await body());
    if (rest === '/arenas') {
      if (get) return s.arenas(token, slug);
      if (post) return s.saveArena(token, slug, await body());
    }
    if (put && rest === '/arena') return s.useArena(token, slug, await body());
    if (put && rest === '/launch')
      return s.setLaunch(token, slug, await body());
    if (put && rest === '/theme') return s.setTheme(token, slug, await body());
    if (get && rest === '/now') return s.venueNow(slug);
    if (rest === '/notes') {
      if (get) return s.notes(token, slug);
      if (put) return s.saveNotes(token, slug, await body());
    }
    if (get && rest === '/numbers') return s.numbers(token, slug);
    if (rest === '/events') {
      if (get) return s.events(token, slug);
      if (post) return s.createEvent(token, slug, await body());
    }
    if (get && rest === '/team-events') return s.teamEvents(token, slug);
    if (put && rest === '/follow') return s.follow(token, slug, await body());
    if (post && rest === '/kits') return s.addKits(token, slug, await body());
    if (put && rest === '/checks') return s.setCheck(token, slug, await body());
    if (post && rest === '/staff') return s.addStaff(token, slug, await body());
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
    return NO_ROUTE;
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
    return NO_ROUTE;
  }
  const match = /^\/v1\/matches\/([0-9a-f-]{36})(\/log)?$/.exec(path);
  if (match) {
    const [, id, rest = ''] = match;
    if (get && rest === '') return s.match(token, id);
    if (put && rest === '/log') return s.attachLog(token, id, ctx.storeLog);
    return NO_ROUTE;
  }
  const checkIn = /^\/v1\/checkins\/([0-9a-f-]{36})$/.exec(path);
  if (checkIn && del) return s.release(token, checkIn[1]);
  return NO_ROUTE;
}
