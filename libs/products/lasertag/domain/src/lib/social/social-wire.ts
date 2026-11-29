import * as v from 'valibot';
import type { ClanRecord } from '../booking/fights';
import type { CareerLine, ClanRole, TransferWindow } from './clans';

/** Bodies and answers for friends, clans, chat and meetings (P4). */
const text = (max: number) => v.pipe(v.string(), v.maxLength(max));

export const HandleBodySchema = v.object({ handle: text(80) });

export const ClanCreateSchema = v.object({
  name: text(80),
  tag: text(20),
  motto: v.optional(text(200)),
  venue: text(60),
});
export type ClanCreate = v.InferOutput<typeof ClanCreateSchema>;

export const ClanUpdateSchema = v.object({
  motto: v.optional(text(200)),
  recruiting: v.optional(v.boolean()),
});

export const RoleBodySchema = v.object({
  role: v.picklist(['leader', 'officer', 'member', 'recruit']),
});

export const MESSAGE_MAX = 500;
export const MessageBodySchema = v.object({ text: text(2000) });

export const REPORT_REASONS = ['abuse', 'contact', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const ReportBodySchema = v.object({
  reason: v.picklist(REPORT_REASONS),
});

export const MeetingCreateSchema = v.object({
  title: text(200),
  agenda: v.optional(text(4000)),
  startsAt: text(40),
  durationMin: v.pipe(v.number(), v.integer(), v.minValue(15), v.maxValue(180)),
});
export type MeetingCreate = v.InferOutput<typeof MeetingCreateSchema>;

export type RsvpAnswer = 'yes' | 'maybe' | 'no';
export const RsvpBodySchema = v.object({
  answer: v.picklist(['yes', 'maybe', 'no']),
});

export interface FriendLine {
  readonly playerId: string;
  readonly handle: string;
  readonly since: string;
}

export interface FriendsView {
  readonly friends: readonly FriendLine[];
  /** Asked me; I can accept or decline. */
  readonly incoming: readonly FriendLine[];
  /** I asked; I can cancel. */
  readonly outgoing: readonly FriendLine[];
}

export interface ClanSummary {
  readonly id: string;
  readonly tag: string;
  readonly name: string;
  readonly motto: string;
  readonly venue: string;
  readonly members: number;
  readonly points: number;
  readonly level: number;
  readonly recruiting: boolean;
  /** Fights played: wins, losses and draws. */
  readonly record: ClanRecord;
}

export interface ClanMemberView {
  readonly playerId: string;
  readonly handle: string;
  readonly role: ClanRole;
  readonly joinedAt: string;
  readonly you: boolean;
}

/** A player asking to join, or a clan inviting a player. */
export interface ClanRequestView {
  readonly id: string;
  readonly kind: 'request' | 'invite';
  readonly playerId: string;
  readonly handle: string;
  readonly clanId: string;
  readonly tag: string;
  readonly clanName: string;
  readonly at: string;
}

export interface ClanView {
  readonly clan: ClanSummary;
  readonly members: readonly ClanMemberView[];
  /** The caller's role, if they belong. */
  readonly role: ClanRole | null;
  /** Requests and invites waiting; only officers and the leader see them. */
  readonly pending: readonly ClanRequestView[];
  readonly window: TransferWindow;
}

export interface MyClanView {
  readonly clan: ClanSummary | null;
  readonly role: ClanRole | null;
  /** Clans that invited me, and clans I asked to join. */
  readonly invites: readonly ClanRequestView[];
  readonly requests: readonly ClanRequestView[];
  readonly window: TransferWindow;
  /** Until when I can't join, after leaving a clan. */
  readonly cooldownUntil: string | null;
  readonly career: readonly CareerLine[];
  /** Minors don't see clan chat (ADR-0033). */
  readonly chat: boolean;
}

export interface MessageView {
  readonly id: string;
  readonly playerId: string;
  readonly handle: string;
  readonly text: string;
  readonly at: string;
  readonly you: boolean;
}

export interface MeetingView {
  readonly id: string;
  readonly clanId: string;
  readonly title: string;
  readonly agenda: string;
  readonly startsAt: string;
  readonly durationMin: number;
  readonly by: string;
  readonly rsvp: Readonly<Record<RsvpAnswer, number>>;
  readonly mine: RsvpAnswer | null;
}

/** A short-lived pass into a meeting's live tactic board. */
export interface BoardTicket {
  readonly ticket: string;
  readonly path: string;
  readonly expiresAt: string;
}
