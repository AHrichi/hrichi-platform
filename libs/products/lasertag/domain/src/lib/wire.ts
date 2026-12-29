import * as v from 'valibot';
import { type ArenaPlan, ArenaPlanSchema } from './arena/plan';
import type { CheckInProblem, PlaySession, Wearer } from './checkin';
import type { NameProblem } from './players';
import type { BookingConfig } from './booking/calendar';
import { ARENA_THEME_IDS, type ArenaThemeId } from './booking/themes';
import type { Launch } from './events/launch';
import type { ArenaMap, Gear, Lang, Venue } from './venue';
import type { TeamMember, VenueCheck } from './venue-admin';

/**
 * What the app and `lasertag-edge` say to each other. Every body is JSON
 * under `BODY_LIMIT_BYTES`; every answer is `{ ok: true, data }` or
 * `{ ok: false, code, message, detail? }`. The schemas check shape only;
 * the service checks meaning (handles, ages, codes).
 */
export const BODY_LIMIT_BYTES = 32 * 1024;

const shortText = (max: number) => v.pipe(v.string(), v.maxLength(max));
const LangSchema = v.picklist(['ar', 'fr', 'en']);

export const SignupStartSchema = v.object({
  handle: shortText(80),
  displayName: shortText(120),
  birthYear: v.pipe(v.number(), v.integer()),
  language: LangSchema,
  country: v.picklist(['TN']),
});
export type SignupStart = v.InferOutput<typeof SignupStartSchema>;

/** A WebAuthn response as `@simplewebauthn/browser` returns it. */
const CredentialSchema = v.looseObject({
  id: shortText(1024),
  rawId: shortText(1024),
  type: v.literal('public-key'),
  response: v.looseObject({}),
});

export const CeremonyFinishSchema = v.object({
  challengeId: shortText(64),
  credential: CredentialSchema,
});
export type CeremonyFinish = v.InferOutput<typeof CeremonyFinishSchema>;

export const CodeSchema = v.object({ code: shortText(40) });
export type CodeBody = v.InferOutput<typeof CodeSchema>;

export const RecoveryIssueSchema = v.object({ handle: shortText(80) });
export const GuestCreateSchema = v.object({ nickname: shortText(80) });
export const SessionOpenSchema = v.object({ mapId: shortText(64) });

/** A check-in names the wearer by badge scan or guest id, and the vest. */
export const CheckInSchema = v.object({
  badge: v.optional(shortText(200)),
  guestId: v.optional(shortText(64)),
  gear: shortText(200),
});
export type CheckInBody = v.InferOutput<typeof CheckInSchema>;

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'TOO_LARGE'
  | 'FORBIDDEN_ORIGIN'
  | 'RATE_LIMITED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'UNAVAILABLE'
  | 'HANDLE_INVALID'
  | 'HANDLE_TAKEN'
  | 'NAME_INVALID'
  | 'AGE_INVALID'
  | 'GUARDIAN_REQUIRED'
  | 'CHALLENGE_EXPIRED'
  | 'PASSKEY_FAILED'
  | 'BADGE_INVALID'
  | 'CODE_INVALID'
  | 'GUEST_PLAYING'
  | 'GUEST_TOGETHER'
  | 'MATCH_INVALID'
  | 'GEAR_UNKNOWN'
  | 'CHECKIN_REFUSED'
  | 'CLAN_INVALID'
  | 'CLAN_TAKEN'
  | 'JOIN_REFUSED'
  | 'ROLE_REFUSED'
  | 'FRIEND_REFUSED'
  | 'MESSAGE_BLOCKED'
  | 'CHAT_MINOR'
  | 'MEETING_INVALID'
  | 'BOOKING_REFUSED'
  | 'COUPON_INVALID'
  | 'FIGHT_REFUSED'
  | 'GUARDIAN_REFUSED'
  | 'SETTINGS_INVALID'
  | 'GEAR_REFUSED'
  | 'STAFF_REFUSED';

/** A name or check-in problem, or which part of a match upload disagrees. */
export type ErrorDetail = NameProblem | CheckInProblem | (string & {});

export interface Failure {
  readonly ok: false;
  readonly code: ErrorCode;
  readonly message: string;
  readonly detail?: ErrorDetail;
  readonly retryAfterSec?: number;
}
export interface Success<T> {
  readonly ok: true;
  readonly data: T;
}
export type Answer<T> = Success<T> | Failure;

export type StaffRole = 'manager' | 'game-master';

export interface PlayerView {
  readonly id: string;
  readonly handle: string;
  readonly displayName: string;
  readonly language: Lang;
  readonly minor: boolean;
  readonly createdAt: string;
  readonly staff: readonly {
    readonly venue: string;
    readonly role: StaffRole;
  }[];
}

export interface SignedIn {
  readonly token: string;
  readonly expiresAt: string;
  readonly player: PlayerView;
  /** The badge key (base64url): the device makes the rotating QR with it. */
  readonly badgeKey: string;
}

/** The start of a passkey ceremony: options for the browser, and its id. */
export interface CeremonyStarted {
  readonly challengeId: string;
  /** `PublicKeyCredentialCreationOptionsJSON` or `…RequestOptionsJSON`. */
  readonly options: Record<string, unknown>;
}

export interface GuestView {
  readonly id: string;
  readonly nickname: string;
  readonly expiresAt: string;
  readonly claimedBy: string | null;
}

export interface GuestCreated {
  readonly guest: GuestView;
  /** Shown once, on screen or paper: `4K7Q9-XMD2B`. */
  readonly claimCode: string;
}

export interface RecoveryIssued {
  readonly code: string;
  readonly expiresAt: string;
}

export interface VenueView {
  readonly venue: Venue;
  readonly maps: readonly ArenaMap[];
  readonly gear: readonly Gear[];
  readonly calendar: BookingConfig;
  /** False while the calendar is still the placeholders. */
  readonly calendarSet: boolean;
  /** The ticked lines of both lists, with their dates. */
  readonly checks: Readonly<Partial<Record<VenueCheck, string>>>;
  readonly team: readonly TeamMember[];
  /** The app's features open to players (ADR-0070). */
  readonly launch: Launch;
  /** What the arena is dressed as, until someone says otherwise. */
  readonly theme: ArenaThemeId | null;
}

/** Drawings of the removable arena a venue keeps (ADR-0070). */
export const ARENAS_PER_VENUE = 20;
export interface SavedArena {
  readonly id: string;
  readonly plan: ArenaPlan;
  readonly updatedAt: string;
}
export interface ArenasView {
  /** The latest change first. */
  readonly arenas: readonly SavedArena[];
}
/** After a save: the list, and which one it was. */
export interface ArenaSaved extends ArenasView {
  readonly saved: string;
}
/** An `id` saves over that drawing; without one it is a new one. */
export const ArenaSaveSchema = v.object({
  id: v.optional(v.nullable(shortText(64))),
  plan: ArenaPlanSchema,
});
/** Sets the arena up for the games to come; null is the plain warehouse. */
export const ArenaUseSchema = v.object({
  mapId: shortText(64),
  plan: v.nullable(ArenaPlanSchema),
});
export const ThemeBodySchema = v.object({
  theme: v.nullable(v.picklist(ARENA_THEME_IDS)),
});

export interface RosterEntry {
  readonly checkInId: string;
  readonly wearer: Wearer;
  /** The handle, or the guest's nickname. */
  readonly name: string;
  readonly vest: string;
  readonly blaster: string | null;
  readonly at: string;
}

export interface SessionView {
  readonly session: PlaySession;
  readonly roster: readonly RosterEntry[];
}

/** The routes, so the app and the Worker can't drift apart. */
export const ROUTES = {
  health: '/health',
  signupStart: '/v1/signup/start',
  signupFinish: '/v1/signup/finish',
  signinStart: '/v1/signin/start',
  signinFinish: '/v1/signin/finish',
  recoveryStart: '/v1/recovery/start',
  recoveryFinish: '/v1/recovery/finish',
  me: '/v1/me',
  claimGuest: '/v1/me/claim',
  /** `/v1/venues/:slug…` */
  venue: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}`,
  staffClaim: (slug: string) =>
    `/v1/venues/${encodeURIComponent(slug)}/staff-claim`,
  recoveryIssue: (slug: string) =>
    `/v1/venues/${encodeURIComponent(slug)}/recovery`,
  guests: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/guests`,
  sessions: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/sessions`,
  session: (id: string) => `/v1/sessions/${encodeURIComponent(id)}`,
  sessionClose: (id: string) => `/v1/sessions/${encodeURIComponent(id)}/close`,
  checkIns: (id: string) => `/v1/sessions/${encodeURIComponent(id)}/checkins`,
  checkIn: (id: string) => `/v1/checkins/${encodeURIComponent(id)}`,
  matches: (sessionId: string) =>
    `/v1/sessions/${encodeURIComponent(sessionId)}/matches`,
  match: (id: string) => `/v1/matches/${encodeURIComponent(id)}`,
  matchLog: (id: string) => `/v1/matches/${encodeURIComponent(id)}/log`,
  myMatches: '/v1/me/matches',
  career: '/v1/me/career',
  progress: '/v1/me/progress',
  /** `?scope=venue|country&period=week|season|all` */
  leaderboard: (slug: string) =>
    `/v1/venues/${encodeURIComponent(slug)}/leaderboard`,
  /** `?mode=` picks which family of skill to read. */
  rosterSkills: (sessionId: string) =>
    `/v1/sessions/${encodeURIComponent(sessionId)}/skills`,
  // P4: friends, clans, chat, meetings
  friends: '/v1/me/friends',
  friend: (playerId: string) =>
    `/v1/me/friends/${encodeURIComponent(playerId)}`,
  myClan: '/v1/me/clan',
  clans: '/v1/clans',
  clanByTag: (tag: string) => `/v1/clans/by-tag/${encodeURIComponent(tag)}`,
  clan: (id: string) => `/v1/clans/${encodeURIComponent(id)}`,
  clanRequest: (id: string, answer: 'accept' | 'decline') =>
    `/v1/clan-requests/${encodeURIComponent(id)}/${answer}`,
  message: (id: string) => `/v1/messages/${encodeURIComponent(id)}`,
  meeting: (id: string) => `/v1/meetings/${encodeURIComponent(id)}`,
  // The removable arena (ADR-0070): drawings, launch, events, news
  arenas: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/arenas`,
  savedArena: (slug: string, id: string) =>
    `/v1/venues/${encodeURIComponent(slug)}/arenas/${encodeURIComponent(id)}`,
  arena: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/arena`,
  launch: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/launch`,
  theme: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/theme`,
  now: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/now`,
  // Looking after the project and the app (ADR-0074)
  notes: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/notes`,
  numbers: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/numbers`,
  events: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/events`,
  teamEvents: (slug: string) =>
    `/v1/venues/${encodeURIComponent(slug)}/team-events`,
  follow: (slug: string) => `/v1/venues/${encodeURIComponent(slug)}/follow`,
  event: (id: string) => `/v1/events/${encodeURIComponent(id)}`,
  eventGoing: (id: string) => `/v1/events/${encodeURIComponent(id)}/going`,
  eventNews: (id: string, kind: 'announce' | 'news' | 'cancel') =>
    `/v1/events/${encodeURIComponent(id)}/${kind}`,
  tournament: (id: string) => `/v1/events/${encodeURIComponent(id)}/tournament`,
  newsSend: (id: string) => `/v1/news/${encodeURIComponent(id)}/send`,
  push: '/v1/me/push',
  pushOff: '/v1/me/push/off',
} as const;

/** The first venue: the warehouse the owner will rent (ADR-0033). */
export const FIRST_VENUE_SLUG = 'barq-warehouse';
