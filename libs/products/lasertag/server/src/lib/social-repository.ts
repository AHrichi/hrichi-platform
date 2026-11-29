import type {
  ClanRole,
  ReportReason,
  RsvpAnswer,
} from '@ah/products/lasertag/domain';

/**
 * Friends, clans, chat and meetings as the service sees them (P4). A
 * friendship is stored once, under the pair in id order (`low`, `high`).
 */
export interface FriendRow {
  readonly low: string;
  readonly high: string;
  readonly requestedBy: string;
  readonly createdAt: string;
  readonly acceptedAt: string | null;
}

export interface ClanRow {
  readonly id: string;
  readonly tag: string;
  /** `clanTagKey(tag)`, unique among clans that exist. */
  readonly tagKey: string;
  readonly name: string;
  readonly motto: string;
  readonly venueId: string;
  readonly recruiting: boolean;
  readonly createdBy: string;
  readonly createdAt: string;
  /** Set when the last member leaves; the tag is free again. */
  readonly disbandedAt: string | null;
}

export interface MembershipRow {
  readonly clanId: string;
  readonly playerId: string;
  readonly role: ClanRole;
  readonly joinedAt: string;
  readonly leftAt: string | null;
}

export type ClanRequestKind = 'request' | 'invite';
export type ClanDecision = 'accepted' | 'declined' | 'cancelled';

export interface ClanRequestRow {
  readonly id: string;
  readonly clanId: string;
  readonly playerId: string;
  readonly kind: ClanRequestKind;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly decidedAt: string | null;
  readonly decision: ClanDecision | null;
}

export interface MessageRow {
  readonly id: string;
  readonly clanId: string;
  readonly playerId: string;
  readonly text: string;
  readonly createdAt: string;
  readonly hiddenAt: string | null;
}

export interface ReportRow {
  readonly messageId: string;
  readonly playerId: string;
  readonly reason: ReportReason;
  readonly createdAt: string;
}

export interface MeetingRow {
  readonly id: string;
  readonly clanId: string;
  readonly title: string;
  readonly agenda: string;
  readonly startsAt: string;
  readonly durationMin: number;
  readonly createdBy: string;
  readonly createdAt: string;
}

export interface RsvpRow {
  readonly meetingId: string;
  readonly playerId: string;
  readonly answer: RsvpAnswer;
  readonly at: string;
}

export interface SocialRepository {
  friendship(low: string, high: string): Promise<FriendRow | null>;
  putFriendship(row: FriendRow): Promise<void>;
  deleteFriendship(low: string, high: string): Promise<boolean>;
  /** Every friendship and request the player is part of. */
  friendshipsOf(playerId: string): Promise<readonly FriendRow[]>;

  /**
   * The clan with its founder as leader. 'tag-taken' when a clan that
   * exists has the same tag key; 'in-clan' when the founder belongs to one.
   */
  insertClan(
    row: ClanRow,
    leader: MembershipRow,
  ): Promise<'ok' | 'tag-taken' | 'in-clan'>;
  clanById(id: string): Promise<ClanRow | null>;
  clanByTagKey(tagKey: string): Promise<ClanRow | null>;
  updateClan(
    id: string,
    change: { readonly motto?: string; readonly recruiting?: boolean },
  ): Promise<void>;
  /** Clans that exist, recruiting ones only if asked. */
  listClans(
    recruitingOnly: boolean,
    limit: number,
  ): Promise<readonly ClanRow[]>;
  disbandClan(id: string, at: string): Promise<void>;

  /** The player's current membership, if any. */
  membershipOf(playerId: string): Promise<MembershipRow | null>;
  /** Current members, by join date. */
  membersOf(clanId: string): Promise<readonly MembershipRow[]>;
  /** Every stint the player had, with the clan as it is now. */
  stintsOf(
    playerId: string,
  ): Promise<
    readonly { readonly stint: MembershipRow; readonly clan: ClanRow }[]
  >;
  /** 'conflict' when the player already belongs to a clan. */
  addMember(row: MembershipRow): Promise<'ok' | 'conflict'>;
  setRole(clanId: string, playerId: string, role: ClanRole): Promise<void>;
  endMembership(clanId: string, playerId: string, at: string): Promise<boolean>;
  /** Each clan's points: its members' scores in games played while members. */
  clanPoints(
    clanIds: readonly string[],
    since: string | null,
  ): Promise<ReadonlyMap<string, number>>;

  insertClanRequest(row: ClanRequestRow): Promise<void>;
  clanRequestById(id: string): Promise<ClanRequestRow | null>;
  openClanRequest(
    clanId: string,
    playerId: string,
  ): Promise<ClanRequestRow | null>;
  openRequestsOfClan(clanId: string): Promise<readonly ClanRequestRow[]>;
  openRequestsOfPlayer(playerId: string): Promise<readonly ClanRequestRow[]>;
  /** Decides an open request; false if it was decided already. */
  decideClanRequest(
    id: string,
    decision: ClanDecision,
    at: string,
  ): Promise<boolean>;
  /** Closes the player's other open requests and invites (they joined a clan). */
  closeRequestsOf(playerId: string, at: string): Promise<void>;

  insertMessage(row: MessageRow): Promise<void>;
  messageById(id: string): Promise<MessageRow | null>;
  /** Visible messages after a time, oldest first, the latest `limit`. */
  messagesOf(
    clanId: string,
    after: string | null,
    limit: number,
  ): Promise<readonly MessageRow[]>;
  countMessagesSince(playerId: string, since: string): Promise<number>;
  /** Records a report once per player; returns how many players reported. */
  reportMessage(row: ReportRow): Promise<number>;
  hideMessage(id: string, at: string): Promise<void>;

  insertMeeting(row: MeetingRow): Promise<void>;
  meetingById(id: string): Promise<MeetingRow | null>;
  /** Meetings starting at or after `from`, soonest first. */
  meetingsOf(clanId: string, from: string): Promise<readonly MeetingRow[]>;
  setRsvp(row: RsvpRow): Promise<void>;
  rsvpsOf(meetingId: string): Promise<readonly RsvpRow[]>;
}

/** The pair a friendship is stored under. */
export function friendPair(a: string, b: string): readonly [string, string] {
  return a < b ? [a, b] : [b, a];
}
