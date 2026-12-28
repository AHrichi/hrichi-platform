import type {
  CouponKind,
  CouponRules,
  FightResult,
  FightStatus,
  NoticeKind,
  PackageId,
  PricedQuote,
  SlotKind,
  SlotUse,
} from '@ah/products/lasertag/domain';

/** Bookings, coupons, fights and the inbox as the service sees them (P5). */
export interface BookingRow {
  readonly id: string;
  /** Shown at the counter: 8 characters, unique per venue. */
  readonly code: string;
  readonly venueId: string;
  readonly start: string;
  readonly kind: SlotKind;
  readonly packageId: PackageId | null;
  readonly party: number;
  readonly ownerId: string;
  readonly status: 'confirmed' | 'cancelled';
  readonly quote: PricedQuote;
  readonly createdAt: string;
  readonly cancelledAt: string | null;
  readonly fightId: string | null;
}

export type InviteAnswer = 'invited' | 'accepted' | 'declined';

export interface BookingInviteRow {
  readonly bookingId: string;
  readonly playerId: string;
  readonly answer: InviteAnswer;
  readonly at: string;
}

export interface CouponRow {
  readonly id: string;
  readonly venueId: string;
  readonly label: string;
  readonly kind: CouponKind;
  readonly value: number;
  readonly rules: CouponRules;
  /** `hashCode('coupon', code)`: the code itself is never kept. */
  readonly codeHash: string;
  readonly active: boolean;
  readonly createdBy: string;
  readonly createdAt: string;
}

export interface RedemptionRow {
  readonly couponId: string;
  readonly bookingId: string;
  readonly playerId: string;
  readonly at: string;
}

export interface FightRow {
  readonly id: string;
  readonly venueId: string;
  readonly challengerId: string;
  readonly challengedId: string;
  readonly slots: readonly string[];
  readonly status: FightStatus;
  readonly slot: string | null;
  readonly bookingId: string | null;
  readonly result: FightResult | null;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly decidedAt: string | null;
}

export interface NoticeRow {
  readonly id: string;
  readonly playerId: string;
  readonly kind: NoticeKind;
  /**
   * Handles, tags, ids and times; only an event's own news carries a text,
   * typed by the venue's manager.
   */
  readonly data: Readonly<Record<string, string>>;
  readonly createdAt: string;
  readonly readAt: string | null;
}

export interface BookingRepository {
  /** Confirmed bookings' use of each slot start in `[from, to)`. */
  slotUses(
    venueId: string,
    from: string,
    to: string,
  ): Promise<ReadonlyMap<string, SlotUse>>;
  /**
   * The booking, its invites and coupon redemptions together. 'conflict'
   * when its code is taken, or a private slot is already held.
   */
  insertBooking(
    row: BookingRow,
    invites: readonly BookingInviteRow[],
    redemptions: readonly RedemptionRow[],
  ): Promise<'ok' | 'conflict'>;
  bookingById(id: string): Promise<BookingRow | null>;
  bookingByCode(venueId: string, code: string): Promise<BookingRow | null>;
  /** Bookings the player owns or is invited to, starting after `from`. */
  bookingsOf(playerId: string, from: string): Promise<readonly BookingRow[]>;
  bookingsAt(
    venueId: string,
    from: string,
    to: string,
  ): Promise<readonly BookingRow[]>;
  invitesOf(bookingId: string): Promise<readonly BookingInviteRow[]>;
  setInvite(row: BookingInviteRow): Promise<void>;
  /** Cancels a confirmed booking and frees its coupon uses. */
  cancelBooking(id: string, at: string): Promise<boolean>;
  /** The player booked or played at the venue before. */
  hasVisited(playerId: string, venueId: string): Promise<boolean>;

  /** 'taken' when an active coupon at the venue has the same code. */
  insertCoupon(row: CouponRow): Promise<'ok' | 'taken'>;
  couponByHash(venueId: string, hash: string): Promise<CouponRow | null>;
  couponsOf(venueId: string): Promise<readonly CouponRow[]>;
  couponById(id: string): Promise<CouponRow | null>;
  setCouponActive(id: string, active: boolean): Promise<void>;
  couponUses(
    couponId: string,
    playerId: string,
  ): Promise<{ total: number; mine: number }>;

  insertFight(row: FightRow): Promise<void>;
  fightById(id: string): Promise<FightRow | null>;
  /** The clan's fights, either side, newest first. */
  fightsOfClan(clanId: string): Promise<readonly FightRow[]>;
  updateFight(
    id: string,
    change: Partial<
      Pick<FightRow, 'status' | 'slot' | 'bookingId' | 'result' | 'decidedAt'>
    >,
  ): Promise<void>;

  insertNotices(rows: readonly NoticeRow[]): Promise<void>;
  /** Newest first. */
  noticesOf(playerId: string, limit: number): Promise<readonly NoticeRow[]>;
  markNoticesRead(playerId: string, at: string): Promise<void>;
  deleteNoticesBefore(at: string): Promise<number>;
}
