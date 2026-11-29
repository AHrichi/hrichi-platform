import {
  type BookingConfig,
  type BookingRequest,
  localClock,
  type Quote,
  type SlotKind,
} from './calendar';

/**
 * Coupons (ADR-0033): checked on the server only, every use logged, tries
 * limited. A **campaign** code is chosen by the venue and meant to be
 * shared ("BARQ-SUMMER"); a **personal** code is random and bound to one
 * player (birthdays, win-backs) or one clan. The server keeps a hash of
 * the code, never the code.
 */
export type CouponKind = 'percent' | 'amount' | 'free-game' | 'upgrade';
export const COUPON_KINDS: readonly CouponKind[] = [
  'percent',
  'amount',
  'free-game',
  'upgrade',
];

export interface CouponRules {
  readonly validFrom: string | null;
  readonly validTo: string | null;
  /** Local hours `[from, to)`: off-peak, say 14 to 18. */
  readonly hours: readonly [number, number] | null;
  /** Local weekdays, Sunday 0; null for every day. */
  readonly weekdays: readonly number[] | null;
  readonly slotKinds: readonly SlotKind[] | null;
  readonly minParty: number;
  readonly firstVisitOnly: boolean;
  /** Uses across everyone; null for no limit. */
  readonly maxUses: number | null;
  readonly perPlayer: number;
  /** May join another stacking coupon on one booking. */
  readonly stacks: boolean;
  /** Only this player may use it. */
  readonly playerId: string | null;
  /** Only this clan's members may use it. */
  readonly clanId: string | null;
}

export interface Coupon {
  readonly id: string;
  readonly venueId: string;
  /** What staff and the booking see: "Summer 20 %". */
  readonly label: string;
  readonly kind: CouponKind;
  /** Percent (1–100) or an amount in millimes; unused for the others. */
  readonly value: number;
  readonly rules: CouponRules;
  readonly active: boolean;
}

export const NO_RULES: CouponRules = {
  validFrom: null,
  validTo: null,
  hours: null,
  weekdays: null,
  slotKinds: null,
  minParty: 1,
  firstVisitOnly: false,
  maxUses: null,
  perPlayer: 1,
  stacks: false,
  playerId: null,
  clanId: null,
};

/** At most two coupons on a booking, and only if both stack. */
export const COUPONS_MAX = 2;

export type CouponProblem =
  | 'inactive'
  | 'not-yet'
  | 'expired'
  | 'hours'
  | 'day'
  | 'slot-kind'
  | 'party'
  | 'first-visit'
  | 'used-up'
  | 'used'
  | 'not-yours'
  | 'stack'
  | 'nothing-to-upgrade';

export interface CouponContext {
  readonly request: BookingRequest;
  readonly config: BookingConfig;
  readonly playerId: string;
  readonly clanId: string | null;
  /** The player has played or booked here before. */
  readonly visitedBefore: boolean;
  readonly usesTotal: number;
  readonly usesByPlayer: number;
  /** How many coupons the booking carries, this one included. */
  readonly together: number;
  readonly othersStack: boolean;
}

export function couponProblem(
  coupon: Coupon,
  c: CouponContext,
): CouponProblem | null {
  const r = coupon.rules;
  const start = new Date(c.request.start);
  if (!coupon.active) return 'inactive';
  if (r.validFrom && start.toISOString() < r.validFrom) return 'not-yet';
  if (r.validTo && start.toISOString() >= r.validTo) return 'expired';
  const clock = localClock(start, c.config);
  if (r.hours && (clock.hour < r.hours[0] || clock.hour >= r.hours[1]))
    return 'hours';
  if (r.weekdays && !r.weekdays.includes(clock.weekday)) return 'day';
  if (r.slotKinds && !r.slotKinds.includes(c.request.kind)) return 'slot-kind';
  if (c.request.party < r.minParty) return 'party';
  if (r.firstVisitOnly && c.visitedBefore) return 'first-visit';
  if (r.playerId && r.playerId !== c.playerId) return 'not-yours';
  if (r.clanId && r.clanId !== c.clanId) return 'not-yours';
  if (r.maxUses !== null && c.usesTotal >= r.maxUses) return 'used-up';
  if (c.usesByPlayer >= r.perPlayer) return 'used';
  if (c.together > 1 && !(r.stacks && c.othersStack)) return 'stack';
  if (coupon.kind === 'upgrade' && !c.request.packageId)
    return 'nothing-to-upgrade';
  return null;
}

/** What a coupon takes off a quote; never more than what is left. */
export function couponDiscount(coupon: Coupon, q: Quote, left: number): number {
  const players = q.lines.find((l) => l.kind === 'players');
  const pkg = q.lines.find((l) => l.kind === 'package');
  const raw =
    coupon.kind === 'percent'
      ? Math.round(
          (left * Math.min(100, Math.max(0, coupon.value))) / 100,
        )
      : coupon.kind === 'amount'
        ? coupon.value
        : coupon.kind === 'free-game'
          ? (players?.unit ?? 0)
          : (pkg?.amount ?? 0);
  return Math.max(0, Math.min(left, raw));
}

export interface PricedQuote extends Quote {
  readonly discounts: readonly {
    readonly couponId: string;
    readonly label: string;
    readonly amount: number;
  }[];
  readonly total: number;
}

/**
 * Applies coupons in order; each takes from what the others left, so a
 * percentage after an amount is a percentage of what is still to pay.
 */
export function priceWith(q: Quote, coupons: readonly Coupon[]): PricedQuote {
  let left = q.subtotal;
  const discounts = coupons.map((coupon) => {
    const amount = couponDiscount(coupon, q, left);
    left -= amount;
    return { couponId: coupon.id, label: coupon.label, amount };
  });
  return { ...q, discounts, total: left };
}

/** A campaign code as people type it: letters, digits and dashes, 4–20. */
export function campaignCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/\s+/g, '').replace(/_/g, '-');
  return /^[A-Z0-9][A-Z0-9-]{3,19}$/.test(code) ? code : null;
}
