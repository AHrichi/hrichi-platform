import type {
  ArenaMap,
  CheckIn,
  Heatmap,
  ModeId,
  RatingFamily,
  SlotStats,
  CountryCode,
  Gear,
  Lang,
  PlaySession,
  StaffRole,
  Venue,
  MapSize,
  StoreNumbers,
} from '@ah/products/lasertag/domain';

import type { BookingRepository } from './booking-repository';
import type { EventRepository } from './event-repository';
import type { GuardianRepository } from './guardian-repository';
import type { SocialRepository } from './social-repository';

/** Rows as the service sees them; a store maps them to its own tables. */
export interface PlayerRow {
  readonly id: string;
  readonly handle: string;
  /** The handle folded for comparison (`handleKey`), unique. */
  readonly handleKey: string;
  readonly displayName: string;
  readonly language: Lang;
  readonly country: CountryCode;
  readonly birthYear: number;
  readonly minor: boolean;
  /** 32 random bytes, base64url: the key of the player's rotating badge. */
  readonly badgeKey: string;
  readonly createdAt: string;
}

export interface PasskeyRow {
  /** The credential id, base64url, as the browser reports it. */
  readonly id: string;
  readonly playerId: string;
  readonly publicKey: string;
  readonly counter: number;
  readonly transports: readonly string[];
  readonly createdAt: string;
  readonly lastUsedAt: string | null;
}

export type ChallengeKind = 'signup' | 'signin' | 'recovery';

/** What the managers wrote about the project (ADR-0074). */
export interface NotesRow {
  readonly text: string;
  readonly rev: number;
  readonly updatedAt: string;
  readonly updatedBy: string;
}

/** A passkey ceremony under way: used once, then gone. */
export interface ChallengeRow {
  readonly id: string;
  readonly kind: ChallengeKind;
  readonly challenge: string;
  readonly expiresAt: string;
  /** JSON: the sign-up draft, or the recovery's player and code hash. */
  readonly data: string | null;
}

export interface StaffRow {
  readonly venueId: string;
  readonly playerId: string;
  readonly role: StaffRole;
  readonly since: string;
}

export interface GuestRow {
  readonly id: string;
  readonly venueId: string;
  readonly nickname: string;
  readonly claimHash: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly claimedBy: string | null;
}

export interface RecoveryRow {
  readonly hash: string;
  readonly playerId: string;
  readonly venueId: string;
  readonly issuedBy: string;
  readonly expiresAt: string;
  readonly usedAt: string | null;
}

/** A match the venue's hub uploaded, with its summary. */
export interface MatchRow {
  readonly id: string;
  readonly sessionId: string;
  readonly venueId: string;
  readonly mapId: string;
  readonly mode: ModeId;
  readonly startedAt: string;
  readonly durationS: number;
  readonly winner: string;
  readonly simulated: boolean;
  readonly seed: number;
  readonly teamScores: Readonly<Record<string, number>>;
  readonly mvp: number;
  readonly slotCount: number;
  readonly arena: {
    readonly widthM: number;
    readonly lengthM: number;
    readonly measured: boolean;
  };
  /** Where the raw log is stored; null until the hub sends it. */
  readonly logKey: string | null;
  readonly createdBy: string;
  readonly createdAt: string;
}

/** One slot of a match: who (null for a bot), and what they did. */
export interface MatchPlayerRow {
  readonly matchId: string;
  readonly slot: number;
  readonly wearer: CheckIn['wearer'] | null;
  readonly label: string;
  readonly team: string;
  readonly weapon: string;
  readonly won: boolean;
  readonly stats: SlotStats;
  readonly heatmap: Heatmap;
  /** Skill points gained or lost, for players; null for guests and bots. */
  readonly ratingDelta: number | null;
}

/** A player's skill in one family of modes (OpenSkill's mu and sigma). */
export interface SkillRow {
  readonly playerId: string;
  readonly family: RatingFamily;
  readonly mu: number;
  readonly sigma: number;
  readonly games: number;
  readonly updatedAt: string;
}

/** Which games a leaderboard sums: one venue or one country, since a date. */
export interface BoardQuery {
  readonly venueId?: string;
  readonly country?: string;
  /** Only these players: a friends or clan board. */
  readonly playerIds?: readonly string[];
  readonly since: string | null;
}

/** One player's totals on a board, before ranking. */
export interface BoardTotals {
  readonly playerId: string;
  readonly handle: string;
  readonly games: number;
  readonly wins: number;
  readonly tags: number;
  readonly score: number;
}

export interface AuditRow {
  readonly at: string;
  readonly venueId: string | null;
  readonly actorId: string;
  readonly action: string;
  readonly subjectId: string | null;
}

/**
 * Everything the service needs from a store. Each method is one atomic
 * step; the uniqueness rules (handles, one active check-in per vest and per
 * wearer) live in the store, so two staff phones can't both win a race.
 */
export interface LasertagRepository
  extends
    SocialRepository,
    BookingRepository,
    GuardianRepository,
    EventRepository {
  insertPlayer(row: PlayerRow): Promise<'ok' | 'handle-taken'>;
  playerById(id: string): Promise<PlayerRow | null>;
  playerByHandleKey(key: string): Promise<PlayerRow | null>;

  insertPasskey(row: PasskeyRow): Promise<void>;
  passkeyById(id: string): Promise<PasskeyRow | null>;
  passkeysOf(playerId: string): Promise<readonly PasskeyRow[]>;
  touchPasskey(id: string, counter: number, at: string): Promise<void>;

  putChallenge(row: ChallengeRow): Promise<void>;
  /** Returns the challenge and deletes it, so it can't be used twice. */
  takeChallenge(id: string): Promise<ChallengeRow | null>;
  deleteChallengesBefore(at: string): Promise<number>;

  venueBySlug(slug: string): Promise<Venue | null>;
  venueById(id: string): Promise<Venue | null>;
  mapsOf(venueId: string): Promise<readonly ArenaMap[]>;
  gearOf(venueId: string): Promise<readonly Gear[]>;
  gearById(id: string): Promise<Gear | null>;
  /** 'conflict' when a label is taken: two phones added kits at once. */
  insertGear(rows: readonly Gear[]): Promise<'ok' | 'conflict'>;
  setGearStatus(id: string, status: Gear['status']): Promise<void>;
  /** A size measured by hand; it takes a drawing off the map. */
  setMapSize(mapId: string, size: MapSize): Promise<void>;
  /** The calendar the manager saved, as JSON; null until they do. */
  calendarOf(venueId: string): Promise<string | null>;
  saveCalendar(venueId: string, json: string, at: string): Promise<void>;
  /** The opening list's ticked lines: the check and when. */
  checksOf(venueId: string): Promise<ReadonlyMap<string, string>>;
  /** Ticks a line, or takes the tick away (`at` null). */
  setCheck(
    venueId: string,
    check: string,
    at: string | null,
    by: string,
  ): Promise<void>;
  /** The managers' notes; null until someone writes. */
  notesOf(venueId: string): Promise<NotesRow | null>;
  /**
   * Saves over version `rev` (0: the first one). False if someone else
   * saved since, and nothing changes.
   */
  saveNotes(
    venueId: string,
    text: string,
    rev: number,
    at: string,
    by: string,
  ): Promise<boolean>;
  /** How much is kept: the venue's games, everyone's accounts. */
  numbersOf(venueId: string): Promise<StoreNumbers>;

  staffRole(venueId: string, playerId: string): Promise<StaffRole | null>;
  staffOf(
    playerId: string,
  ): Promise<
    readonly { readonly venueSlug: string; readonly role: StaffRole }[]
  >;
  staffCount(venueId: string): Promise<number>;
  addStaff(row: StaffRow): Promise<void>;
  /** Everyone who works at the venue, first come first. */
  staffAt(venueId: string): Promise<readonly StaffRow[]>;
  /** False when it would leave the venue without a manager. */
  removeStaff(venueId: string, playerId: string): Promise<boolean>;

  insertGuest(row: GuestRow): Promise<void>;
  guestById(id: string): Promise<GuestRow | null>;
  guestByClaimHash(hash: string): Promise<GuestRow | null>;
  /** Marks the guest claimed and moves their check-ins and matches to the player. */
  claimGuest(guestId: string, playerId: string): Promise<boolean>;
  /** Unclaimed guests past their date, with their check-ins; their match lines stay, without a name. */
  deleteExpiredGuests(at: string): Promise<number>;

  insertRecovery(row: RecoveryRow): Promise<void>;
  recoveryByHash(hash: string): Promise<RecoveryRow | null>;
  /** Marks the code used if it still can be; false if it was already. */
  useRecovery(hash: string, at: string): Promise<boolean>;

  insertSession(row: PlaySession): Promise<void>;
  sessionById(id: string): Promise<PlaySession | null>;
  openSessionsOf(venueId: string): Promise<readonly PlaySession[]>;
  /** Closes the session and releases its check-ins. */
  closeSession(id: string, at: string): Promise<void>;

  checkInsOf(sessionId: string): Promise<readonly CheckIn[]>;
  checkInById(id: string): Promise<CheckIn | null>;
  /** 'conflict' when the vest or the wearer is already checked in. */
  insertCheckIn(row: CheckIn): Promise<'ok' | 'conflict'>;
  releaseCheckIn(id: string, at: string): Promise<boolean>;
  /** True while the wearer has gear in any session. */
  hasActiveCheckIn(wearer: CheckIn['wearer']): Promise<boolean>;

  insertMatch(
    match: MatchRow,
    players: readonly MatchPlayerRow[],
  ): Promise<void>;
  matchById(id: string): Promise<MatchRow | null>;
  /** The match a session already has from that start, with that seed. */
  sameMatch(
    sessionId: string,
    startedAt: string,
    seed: number,
  ): Promise<string | null>;
  matchPlayers(matchId: string): Promise<readonly MatchPlayerRow[]>;
  /** A wearer's matches, newest first. */
  matchesOf(
    wearer: CheckIn['wearer'],
    limit: number,
  ): Promise<
    readonly { readonly match: MatchRow; readonly line: MatchPlayerRow }[]
  >;
  setLogKey(matchId: string, key: string): Promise<void>;

  skillsOf(
    playerIds: readonly string[],
    family: RatingFamily,
  ): Promise<ReadonlyMap<string, SkillRow>>;
  saveSkills(rows: readonly SkillRow[]): Promise<void>;
  /** Players' totals over the matching games, best score first. */
  leaderboard(query: BoardQuery): Promise<readonly BoardTotals[]>;

  audit(row: AuditRow): Promise<void>;
}
