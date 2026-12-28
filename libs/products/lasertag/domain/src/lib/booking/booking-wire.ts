import * as v from 'valibot';
import type { PackageId, SlotKind, SlotView } from './calendar';
import type { CouponKind, CouponProblem, PricedQuote } from './coupons';
import type { FightResult, FightStatus } from './fights';

/** Bodies and answers for bookings, coupons, fights and the inbox (P5). */
const text = (max: number) => v.pipe(v.string(), v.maxLength(max));
const slotKind = v.picklist(['open', 'private']);
const packageId = v.picklist([
  'birthday',
  'team-building',
  'school',
  'league',
  'clan-war',
]);

export const BookingBodySchema = v.object({
  start: text(40),
  kind: slotKind,
  party: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  packageId: v.optional(v.nullable(packageId)),
  codes: v.optional(v.pipe(v.array(text(40)), v.maxLength(2))),
  /** Friends to invite, by handle. */
  invite: v.optional(v.pipe(v.array(text(80)), v.maxLength(20))),
  /** Invite the whole clan. */
  inviteClan: v.optional(v.boolean()),
});
export type BookingBody = v.InferOutput<typeof BookingBodySchema>;

const hour = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(24));
export const CouponBodySchema = v.object({
  label: text(80),
  kind: v.picklist(['percent', 'amount', 'free-game', 'upgrade']),
  value: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1_000_000)),
  /** A campaign code; absent for a random personal one. */
  code: v.optional(text(40)),
  validFrom: v.optional(v.nullable(text(40))),
  validTo: v.optional(v.nullable(text(40))),
  hours: v.optional(v.nullable(v.tuple([hour, hour]))),
  weekdays: v.optional(
    v.nullable(
      v.pipe(
        v.array(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(6))),
        v.maxLength(7),
      ),
    ),
  ),
  slotKinds: v.optional(v.nullable(v.array(slotKind))),
  minParty: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  ),
  firstVisitOnly: v.optional(v.boolean()),
  maxUses: v.optional(
    v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1))),
  ),
  perPlayer: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  ),
  stacks: v.optional(v.boolean()),
  /** Bind the code to one player (birthday) or clan, by handle or tag. */
  forHandle: v.optional(text(80)),
  forClanTag: v.optional(text(20)),
});
export type CouponBody = v.InferOutput<typeof CouponBodySchema>;

export const FightBodySchema = v.object({
  /** The challenged clan's tag. */
  tag: text(20),
  slots: v.pipe(v.array(text(40)), v.minLength(1), v.maxLength(3)),
});
export const FightAnswerSchema = v.object({ slot: text(40) });
export const FightResultSchema = v.object({
  result: v.picklist(['challenger', 'challenged', 'draw']),
});

export interface QuoteView extends PricedQuote {
  readonly currency: string;
  /** Codes that didn't apply, with why. */
  readonly refused: readonly {
    readonly code: string;
    readonly problem: CouponProblem | 'unknown';
  }[];
}

export interface BookingView {
  readonly id: string;
  /** Shown at the counter and in the QR: `BQ-7K2M9X`. */
  readonly code: string;
  readonly venue: string;
  readonly start: string;
  readonly end: string;
  readonly kind: SlotKind;
  readonly packageId: PackageId | null;
  readonly party: number;
  readonly owner: string;
  readonly mine: boolean;
  readonly status: 'confirmed' | 'cancelled';
  readonly quote: QuoteView;
  readonly invited: readonly {
    readonly handle: string;
    readonly answer: 'invited' | 'accepted' | 'declined';
  }[];
  /** The caller's answer, when invited. */
  readonly myAnswer: 'invited' | 'accepted' | 'declined' | null;
  readonly cancellableUntil: string;
  readonly fightId: string | null;
}

export interface CouponView {
  readonly id: string;
  readonly label: string;
  readonly kind: CouponKind;
  readonly value: number;
  readonly uses: number;
  readonly maxUses: number | null;
  readonly active: boolean;
  /** Shown once, when created. */
  readonly code?: string;
}

export interface FightView {
  readonly id: string;
  readonly challenger: { readonly tag: string; readonly name: string };
  readonly challenged: { readonly tag: string; readonly name: string };
  readonly slots: readonly string[];
  readonly status: FightStatus;
  readonly slot: string | null;
  readonly bookingId: string | null;
  readonly result: FightResult | null;
  /** Which side the caller's clan is, if either. */
  readonly side: 'challenger' | 'challenged' | null;
  /** The caller may accept, decline or cancel. */
  readonly canAnswer: boolean;
  readonly canCancel: boolean;
}

export interface SlotsView {
  readonly day: string;
  readonly slots: readonly SlotView[];
  readonly prices: { readonly open: number; readonly private: number };
  readonly privateMin: number;
  /** Players a slot takes. */
  readonly capacity: number;
  readonly currency: string;
}

export type NoticeKind =
  | 'friend-request'
  | 'friend-accepted'
  | 'clan-invite'
  | 'clan-request'
  | 'clan-joined'
  | 'meeting-planned'
  | 'booking-invite'
  | 'booking-reminder'
  | 'fight-challenge'
  | 'fight-accepted'
  | 'fight-result'
  | EventNoticeKind;

/** The venue's news about an evening (ADR-0070). */
export const EVENT_NOTICES = [
  'event-announced',
  'event-message',
  'event-cancelled',
] as const;
export type EventNoticeKind = (typeof EVENT_NOTICES)[number];
export const isEventNotice = (kind: NoticeKind): kind is EventNoticeKind =>
  (EVENT_NOTICES as readonly string[]).includes(kind);

/**
 * One line in the inbox. `data` holds names, ids and times; only the
 * venue's own news carries a text, typed by its manager.
 */
export interface NoticeView {
  readonly id: string;
  readonly kind: NoticeKind;
  readonly at: string;
  readonly read: boolean;
  readonly data: Readonly<Record<string, string>>;
}

export interface InboxView {
  readonly items: readonly NoticeView[];
  readonly unread: number;
}
