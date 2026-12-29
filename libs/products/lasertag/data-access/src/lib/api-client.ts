import {
  type Answer,
  type AppNumbers,
  type ArenaPlan,
  type ArenaSaved,
  type ArenasView,
  type ArenaThemeId,
  type CalendarBody,
  type EventBody,
  type EventsView,
  type GearStatus,
  type LaunchFeature,
  type NewsView,
  type NotesView,
  type PushBody,
  type TeamEventsView,
  type VenueCheck,
  type VenueNow,
  type MapSize,
  type StaffRole,
  type ChildCreate,
  type ChildView,
  type BookingBody,
  type BookingView,
  type CouponBody,
  type CouponView,
  type FightResult,
  type FightView,
  type InboxView,
  type QuoteView,
  type SlotsView,
  type BoardTicket,
  type ClanCreate,
  type ClanRole,
  type ClanSummary,
  type ClanView,
  type FriendsView,
  type MeetingCreate,
  type MeetingView,
  type MessageView,
  type MyClanView,
  type ReportReason,
  type RsvpAnswer,
  type BoardPeriod,
  type BoardScope,
  type BoardView,
  type ModeId,
  type ProgressView,
  type RosterSkill,
  type Career,
  type MatchListItem,
  type MatchLog,
  type MatchUpload,
  type MatchView,
  type UploadedMatch,
  type CeremonyStarted,
  type CheckInBody,
  type ErrorCode,
  type ErrorDetail,
  type GuestCreated,
  type GuestView,
  type PlayerView,
  type RecoveryIssued,
  ROUTES,
  type SessionView,
  type SignedIn,
  type SignupStart,
  type VenueView,
} from '@ah/products/lasertag/domain';
import type {
  Tournament,
  TournamentView,
} from '@ah/products/lasertag/domain/tournament';

/** Why a call failed: the server's code, or that it couldn't be reached. */
export type ApiErrorCode = ErrorCode | 'OFFLINE';

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly status: number,
    message: string,
    readonly detail?: ErrorDetail,
    readonly retryAfterSec?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiOptions {
  /** `lasertagUrl` from site-config.json; null when the service is off. */
  readonly baseUrl: string | null;
  /** The signed-in player's token, read at each call. */
  readonly token?: () => string | null;
  readonly fetch?: typeof fetch;
  /** A call that hangs this long counts as offline. */
  readonly timeoutMs?: number;
}

/** BARQ's API, one method per route of `lasertag-edge`. */
export class LasertagApi {
  private readonly fetcher: typeof fetch;

  constructor(private readonly options: ApiOptions) {
    this.fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);
  }

  get available(): boolean {
    return this.options.baseUrl !== null;
  }

  private async call<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const base = this.options.baseUrl;
    if (!base) throw new ApiError('UNAVAILABLE', 0, 'BARQ’s service is off');
    const token = this.options.token?.() ?? null;
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      this.options.timeoutMs ?? 15_000,
    );
    let response: Response;
    try {
      response = await this.fetcher(`${base.replace(/\/+$/, '')}${path}`, {
        method,
        signal: controller.signal,
        headers: {
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        // A RawJson body is sent as it is: a match log, already serialised.
        body:
          body === undefined
            ? undefined
            : body instanceof RawJson
              ? body.text
              : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('OFFLINE', 0, 'BARQ can’t be reached');
    } finally {
      clearTimeout(timer);
    }
    let answer: Answer<T>;
    try {
      answer = (await response.json()) as Answer<T>;
    } catch {
      throw new ApiError('UNAVAILABLE', response.status, 'Unexpected answer');
    }
    if (answer.ok) return answer.data;
    throw new ApiError(
      answer.code,
      response.status,
      answer.message,
      answer.detail,
      answer.retryAfterSec,
    );
  }

  signupStart(body: SignupStart) {
    return this.call<CeremonyStarted>('POST', ROUTES.signupStart, body);
  }
  signupFinish(challengeId: string, credential: unknown) {
    return this.call<SignedIn>('POST', ROUTES.signupFinish, {
      challengeId,
      credential,
    });
  }
  signinStart() {
    return this.call<CeremonyStarted>('POST', ROUTES.signinStart, {});
  }
  signinFinish(challengeId: string, credential: unknown) {
    return this.call<SignedIn>('POST', ROUTES.signinFinish, {
      challengeId,
      credential,
    });
  }
  recoveryStart(code: string) {
    return this.call<CeremonyStarted>('POST', ROUTES.recoveryStart, { code });
  }
  recoveryFinish(challengeId: string, credential: unknown) {
    return this.call<SignedIn>('POST', ROUTES.recoveryFinish, {
      challengeId,
      credential,
    });
  }
  me() {
    return this.call<{ player: PlayerView; badgeKey: string }>(
      'GET',
      ROUTES.me,
    );
  }
  claimGuest(code: string) {
    return this.call<GuestView>('POST', ROUTES.claimGuest, { code });
  }
  staffClaim(venue: string, code: string) {
    return this.call<PlayerView>('POST', ROUTES.staffClaim(venue), { code });
  }
  venue(venue: string) {
    return this.call<VenueView>('GET', ROUTES.venue(venue));
  }
  // Running the venue
  saveCalendar(venue: string, body: CalendarBody) {
    return this.call<{ venue: VenueView; outside: number }>(
      'PUT',
      `${ROUTES.venue(venue)}/calendar`,
      body,
    );
  }
  measureMap(venue: string, mapId: string, size: MapSize) {
    return this.call<VenueView>('PUT', `${ROUTES.venue(venue)}/map`, {
      mapId,
      ...size,
    });
  }
  addKits(venue: string, count: number) {
    return this.call<VenueView>('POST', `${ROUTES.venue(venue)}/kits`, {
      count,
    });
  }
  setGearStatus(gearId: string, status: GearStatus) {
    return this.call<VenueView>(
      'PATCH',
      `/v1/gear/${encodeURIComponent(gearId)}`,
      { status },
    );
  }
  setCheck(venue: string, check: VenueCheck, done: boolean) {
    return this.call<VenueView>('PUT', `${ROUTES.venue(venue)}/checks`, {
      check,
      done,
    });
  }
  // The removable arena (ADR-0070)
  arenas(venue: string) {
    return this.call<ArenasView>('GET', ROUTES.arenas(venue));
  }
  /** Saves over the drawing `id`, or a new one without it. */
  saveArena(venue: string, plan: ArenaPlan, id: string | null = null) {
    return this.call<ArenaSaved>('POST', ROUTES.arenas(venue), { id, plan });
  }
  deleteArena(venue: string, id: string) {
    return this.call<ArenasView>('DELETE', ROUTES.savedArena(venue, id));
  }
  useArena(venue: string, mapId: string, plan: ArenaPlan | null) {
    return this.call<VenueView>('PUT', ROUTES.arena(venue), { mapId, plan });
  }
  setLaunch(venue: string, features: readonly LaunchFeature[] | null) {
    return this.call<VenueView>('PUT', ROUTES.launch(venue), { features });
  }
  // Looking after the project and the app (ADR-0074)
  notes(venue: string) {
    return this.call<NotesView>('GET', ROUTES.notes(venue));
  }
  saveNotes(venue: string, rev: number, text: string) {
    return this.call<NotesView>('PUT', ROUTES.notes(venue), { rev, text });
  }
  numbers(venue: string) {
    return this.call<AppNumbers>('GET', ROUTES.numbers(venue));
  }
  setTheme(venue: string, theme: ArenaThemeId | null) {
    return this.call<VenueView>('PUT', ROUTES.theme(venue), { theme });
  }
  // Evenings, for everyone
  venueNow(venue: string) {
    return this.call<VenueNow>('GET', ROUTES.now(venue));
  }
  events(venue: string) {
    return this.call<EventsView>('GET', ROUTES.events(venue));
  }
  setGoing(eventId: string, on: boolean) {
    return this.call<EventsView>('PUT', ROUTES.eventGoing(eventId), { on });
  }
  follow(venue: string, on: boolean) {
    return this.call<EventsView>('PUT', ROUTES.follow(venue), { on });
  }
  pushOn(phone: PushBody) {
    return this.call<{ on: true }>('POST', ROUTES.push, phone);
  }
  pushOff(endpoint: string) {
    return this.call<{ on: false }>('POST', ROUTES.pushOff, { endpoint });
  }
  tournament(eventId: string) {
    return this.call<TournamentView>('GET', ROUTES.tournament(eventId));
  }
  // Evenings, for the team
  teamEvents(venue: string) {
    return this.call<TeamEventsView>('GET', ROUTES.teamEvents(venue));
  }
  createEvent(venue: string, event: EventBody) {
    return this.call<TeamEventsView>('POST', ROUTES.events(venue), event);
  }
  changeEvent(eventId: string, event: EventBody) {
    return this.call<TeamEventsView>('PUT', ROUTES.event(eventId), event);
  }
  deleteEvent(eventId: string) {
    return this.call<TeamEventsView>('DELETE', ROUTES.event(eventId));
  }
  announce(eventId: string) {
    return this.call<TeamEventsView>(
      'POST',
      ROUTES.eventNews(eventId, 'announce'),
      {},
    );
  }
  /** To the people who are coming. */
  sendNews(eventId: string, text: string) {
    return this.call<TeamEventsView>(
      'POST',
      ROUTES.eventNews(eventId, 'news'),
      { text },
    );
  }
  cancelEvent(eventId: string, text: string) {
    return this.call<TeamEventsView>(
      'POST',
      ROUTES.eventNews(eventId, 'cancel'),
      { text },
    );
  }
  /** Wakes the next few phones; again until `done`. */
  pushNews(newsId: string) {
    return this.call<NewsView>('POST', ROUTES.newsSend(newsId), {});
  }
  saveTournament(eventId: string, rev: number, tournament: Tournament | null) {
    return this.call<TournamentView>('PUT', ROUTES.tournament(eventId), {
      rev,
      tournament,
    });
  }
  addStaff(venue: string, handle: string, role: StaffRole) {
    return this.call<VenueView>('POST', `${ROUTES.venue(venue)}/staff`, {
      handle,
      role,
    });
  }
  removeStaff(venue: string, playerId: string) {
    return this.call<VenueView>(
      'DELETE',
      `${ROUTES.venue(venue)}/staff/${encodeURIComponent(playerId)}`,
    );
  }
  issueRecovery(venue: string, handle: string) {
    return this.call<RecoveryIssued>('POST', ROUTES.recoveryIssue(venue), {
      handle,
    });
  }
  createGuest(venue: string, nickname: string) {
    return this.call<GuestCreated>('POST', ROUTES.guests(venue), { nickname });
  }
  openSessions(venue: string) {
    return this.call<SessionView[]>('GET', ROUTES.sessions(venue));
  }
  openSession(venue: string, mapId: string) {
    return this.call<SessionView>('POST', ROUTES.sessions(venue), { mapId });
  }
  session(id: string) {
    return this.call<SessionView>('GET', ROUTES.session(id));
  }
  closeSession(id: string) {
    return this.call<SessionView>('POST', ROUTES.sessionClose(id), {});
  }
  checkIn(sessionId: string, body: CheckInBody) {
    return this.call<SessionView>('POST', ROUTES.checkIns(sessionId), body);
  }
  release(checkInId: string) {
    return this.call<SessionView>('DELETE', ROUTES.checkIn(checkInId));
  }
  uploadMatch(sessionId: string, upload: MatchUpload) {
    return this.call<UploadedMatch>('POST', ROUTES.matches(sessionId), upload);
  }
  /** The raw log, after the summary: kept for audits and recomputes. */
  putMatchLog(path: string, log: MatchLog) {
    return this.call<{ stored: boolean }>(
      'PUT',
      path,
      new RawJson(JSON.stringify(log)),
    );
  }
  match(id: string) {
    return this.call<MatchView>('GET', ROUTES.match(id));
  }
  myMatches() {
    return this.call<MatchListItem[]>('GET', ROUTES.myMatches);
  }
  career() {
    return this.call<Career>('GET', ROUTES.career);
  }
  progress() {
    return this.call<ProgressView>('GET', ROUTES.progress);
  }
  leaderboard(slug: string, scope: BoardScope, period: BoardPeriod) {
    const query = new URLSearchParams({ scope, period });
    return this.call<BoardView>(
      'GET',
      ROUTES.leaderboard(slug) + '?' + query.toString(),
    );
  }
  // P4: friends
  friends() {
    return this.call<FriendsView>('GET', ROUTES.friends);
  }
  addFriend(handle: string) {
    return this.call<FriendsView>('POST', ROUTES.friends, { handle });
  }
  acceptFriend(playerId: string) {
    return this.call<FriendsView>('POST', `${ROUTES.friend(playerId)}/accept`);
  }
  removeFriend(playerId: string) {
    return this.call<FriendsView>('DELETE', ROUTES.friend(playerId));
  }
  // Clans
  myClan() {
    return this.call<MyClanView>('GET', ROUTES.myClan);
  }
  clans(recruiting: boolean) {
    return this.call<ClanSummary[]>(
      'GET',
      recruiting ? `${ROUTES.clans}?recruiting=1` : ROUTES.clans,
    );
  }
  clan(tag: string) {
    return this.call<ClanView>('GET', ROUTES.clanByTag(tag));
  }
  createClan(body: ClanCreate) {
    return this.call<ClanView>('POST', ROUTES.clans, body);
  }
  updateClan(id: string, change: { motto?: string; recruiting?: boolean }) {
    return this.call<ClanView>('PATCH', ROUTES.clan(id), change);
  }
  askToJoin(id: string) {
    return this.call<MyClanView>('POST', `${ROUTES.clan(id)}/join`);
  }
  invite(id: string, handle: string) {
    return this.call<ClanView>('POST', `${ROUTES.clan(id)}/invites`, {
      handle,
    });
  }
  answerRequest(id: string, accept: boolean) {
    return this.call<MyClanView>(
      'POST',
      ROUTES.clanRequest(id, accept ? 'accept' : 'decline'),
    );
  }
  leaveClan(id: string) {
    return this.call<MyClanView>('POST', `${ROUTES.clan(id)}/leave`);
  }
  setRole(id: string, playerId: string, role: ClanRole) {
    return this.call<ClanView>(
      'PUT',
      `${ROUTES.clan(id)}/members/${encodeURIComponent(playerId)}`,
      { role },
    );
  }
  removeMember(id: string, playerId: string) {
    return this.call<ClanView>(
      'DELETE',
      `${ROUTES.clan(id)}/members/${encodeURIComponent(playerId)}`,
    );
  }
  // Chat
  messages(clanId: string, after: string | null) {
    const query = after ? `?${new URLSearchParams({ after })}` : '';
    return this.call<MessageView[]>(
      'GET',
      `${ROUTES.clan(clanId)}/messages${query}`,
    );
  }
  postMessage(clanId: string, text: string) {
    return this.call<MessageView>('POST', `${ROUTES.clan(clanId)}/messages`, {
      text,
    });
  }
  reportMessage(id: string, reason: ReportReason) {
    return this.call<{ hidden: boolean }>(
      'POST',
      `${ROUTES.message(id)}/report`,
      { reason },
    );
  }
  hideMessage(id: string) {
    return this.call<{ hidden: boolean }>('DELETE', ROUTES.message(id));
  }
  // Meetings
  meetings(clanId: string) {
    return this.call<MeetingView[]>('GET', `${ROUTES.clan(clanId)}/meetings`);
  }
  createMeeting(clanId: string, body: MeetingCreate) {
    return this.call<MeetingView>(
      'POST',
      `${ROUTES.clan(clanId)}/meetings`,
      body,
    );
  }
  meeting(id: string) {
    return this.call<MeetingView>('GET', ROUTES.meeting(id));
  }
  rsvp(id: string, answer: RsvpAnswer) {
    return this.call<MeetingView>('PUT', `${ROUTES.meeting(id)}/rsvp`, {
      answer,
    });
  }
  boardTicket(id: string) {
    return this.call<BoardTicket>('POST', `${ROUTES.meeting(id)}/ticket`);
  }
  // P5: bookings
  slots(slug: string, day: string) {
    return this.call<SlotsView>(
      'GET',
      `${ROUTES.venue(slug)}/slots?${new URLSearchParams({ day })}`,
    );
  }
  quote(slug: string, body: BookingBody) {
    return this.call<QuoteView>('POST', `${ROUTES.venue(slug)}/quote`, body);
  }
  book(slug: string, body: BookingBody) {
    return this.call<BookingView>(
      'POST',
      `${ROUTES.venue(slug)}/bookings`,
      body,
    );
  }
  myBookings() {
    return this.call<BookingView[]>('GET', '/v1/me/bookings');
  }
  booking(id: string) {
    return this.call<BookingView>(
      'GET',
      `/v1/bookings/${encodeURIComponent(id)}`,
    );
  }
  answerBooking(id: string, accept: boolean) {
    return this.call<BookingView>(
      'POST',
      `/v1/bookings/${encodeURIComponent(id)}/${accept ? 'accept' : 'decline'}`,
    );
  }
  cancelBooking(id: string) {
    return this.call<BookingView>(
      'POST',
      `/v1/bookings/${encodeURIComponent(id)}/cancel`,
    );
  }
  venueBookings(slug: string, day: string) {
    return this.call<BookingView[]>(
      'GET',
      `${ROUTES.venue(slug)}/bookings?${new URLSearchParams({ day })}`,
    );
  }
  bookingByCode(slug: string, code: string) {
    return this.call<BookingView>(
      'GET',
      `${ROUTES.venue(slug)}/bookings/by-code/${encodeURIComponent(code)}`,
    );
  }
  // Coupons
  coupons(slug: string) {
    return this.call<CouponView[]>('GET', `${ROUTES.venue(slug)}/coupons`);
  }
  createCoupon(slug: string, body: CouponBody) {
    return this.call<CouponView>('POST', `${ROUTES.venue(slug)}/coupons`, body);
  }
  setCouponActive(id: string, active: boolean) {
    return this.call<CouponView>(
      'PATCH',
      `/v1/coupons/${encodeURIComponent(id)}`,
      {
        active,
      },
    );
  }
  // Fights
  challenge(slug: string, tag: string, slots: readonly string[]) {
    return this.call<FightView>('POST', `${ROUTES.venue(slug)}/fights`, {
      tag,
      slots,
    });
  }
  fights() {
    return this.call<FightView[]>('GET', '/v1/me/fights');
  }
  acceptFight(id: string, slot: string) {
    return this.call<FightView>(
      'POST',
      `/v1/fights/${encodeURIComponent(id)}/accept`,
      { slot },
    );
  }
  declineFight(id: string) {
    return this.call<FightView>(
      'POST',
      `/v1/fights/${encodeURIComponent(id)}/decline`,
    );
  }
  fightResult(id: string, result: FightResult) {
    return this.call<FightView>(
      'POST',
      `/v1/fights/${encodeURIComponent(id)}/result`,
      { result },
    );
  }
  // The guardian flow
  children() {
    return this.call<ChildView[]>('GET', '/v1/me/children');
  }
  addChild(body: ChildCreate) {
    return this.call<ChildView>('POST', '/v1/me/children', body);
  }
  childDeviceCode(id: string) {
    return this.call<RecoveryIssued>(
      'POST',
      `/v1/me/children/${encodeURIComponent(id)}/device-code`,
    );
  }
  childProgress(id: string) {
    return this.call<ProgressView>(
      'GET',
      `/v1/me/children/${encodeURIComponent(id)}/progress`,
    );
  }
  removeChild(id: string) {
    return this.call<{ erased: true }>(
      'DELETE',
      `/v1/me/children/${encodeURIComponent(id)}`,
    );
  }
  // The inbox
  inbox() {
    return this.call<InboxView>('GET', '/v1/me/inbox');
  }
  readInbox() {
    return this.call<InboxView>('POST', '/v1/me/inbox/read');
  }

  /** The WebSocket address of a live board, from its ticket. */
  liveUrl(ticket: BoardTicket): string | null {
    const base = this.options.baseUrl;
    if (!base) return null;
    const url = new URL(`${base.replace(/\/+$/, '')}${ticket.path}`);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('ticket', ticket.ticket);
    return url.toString();
  }

  rosterSkills(sessionId: string, mode: ModeId) {
    const query = new URLSearchParams({ mode });
    return this.call<RosterSkill[]>(
      'GET',
      ROUTES.rosterSkills(sessionId) + '?' + query.toString(),
    );
  }
}

/** JSON already serialised, sent without a second stringify. */
export class RawJson {
  constructor(readonly text: string) {}
}
