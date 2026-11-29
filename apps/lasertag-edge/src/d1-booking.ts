import type { SlotUse } from '@ah/products/lasertag/domain';
import type {
  BookingInviteRow,
  BookingRepository,
  BookingRow,
  CouponRow,
  FightRow,
  NoticeRow,
  RedemptionRow,
} from '@ah/products/lasertag/server';
import { D1SocialStore } from './d1-social';

interface BookingSql {
  id: string;
  code: string;
  venue_id: string;
  start: string;
  kind: BookingRow['kind'];
  package_id: BookingRow['packageId'];
  party: number;
  owner_id: string;
  status: BookingRow['status'];
  quote: string;
  created_at: string;
  cancelled_at: string | null;
  fight_id: string | null;
}
interface CouponSql {
  id: string;
  venue_id: string;
  label: string;
  kind: CouponRow['kind'];
  value: number;
  rules: string;
  code_hash: string;
  active: number;
  created_by: string;
  created_at: string;
}
interface FightSql {
  id: string;
  venue_id: string;
  challenger_id: string;
  challenged_id: string;
  slots: string;
  status: FightRow['status'];
  slot: string | null;
  booking_id: string | null;
  result: FightRow['result'];
  created_by: string;
  created_at: string;
  decided_at: string | null;
}
interface NoticeSql {
  id: string;
  player_id: string;
  kind: NoticeRow['kind'];
  data: string;
  created_at: string;
  read_at: string | null;
}

const booking = (r: BookingSql): BookingRow => ({
  id: r.id,
  code: r.code,
  venueId: r.venue_id,
  start: r.start,
  kind: r.kind,
  packageId: r.package_id,
  party: r.party,
  ownerId: r.owner_id,
  status: r.status,
  quote: JSON.parse(r.quote) as BookingRow['quote'],
  createdAt: r.created_at,
  cancelledAt: r.cancelled_at,
  fightId: r.fight_id,
});
const coupon = (r: CouponSql): CouponRow => ({
  id: r.id,
  venueId: r.venue_id,
  label: r.label,
  kind: r.kind,
  value: r.value,
  rules: JSON.parse(r.rules) as CouponRow['rules'],
  codeHash: r.code_hash,
  active: r.active === 1,
  createdBy: r.created_by,
  createdAt: r.created_at,
});
const fight = (r: FightSql): FightRow => ({
  id: r.id,
  venueId: r.venue_id,
  challengerId: r.challenger_id,
  challengedId: r.challenged_id,
  slots: JSON.parse(r.slots) as string[],
  status: r.status,
  slot: r.slot,
  bookingId: r.booking_id,
  result: r.result,
  createdBy: r.created_by,
  createdAt: r.created_at,
  decidedAt: r.decided_at,
});

const isUnique = (error: unknown) =>
  error instanceof Error && /UNIQUE constraint failed/i.test(error.message);

/** The booking tables (migration 0006); the full store extends this. */
export class D1BookingStore extends D1SocialStore implements BookingRepository {
  async slotUses(venueId: string, from: string, to: string) {
    const rows = await this.rows<{
      start: string;
      private: number;
      players: number;
    }>(
      `SELECT start, MAX(kind = 'private') AS private, SUM(party) AS players
       FROM bookings WHERE venue_id = ? AND status = 'confirmed' AND start >= ? AND start < ?
       GROUP BY start`,
      venueId,
      from,
      to,
    );
    return new Map<string, SlotUse>(
      rows.map((r) => [
        r.start,
        { kind: r.private ? 'private' : 'open', players: r.players },
      ]),
    );
  }
  async insertBooking(
    row: BookingRow,
    invites: readonly BookingInviteRow[],
    redemptions: readonly RedemptionRow[],
  ) {
    try {
      await this.db.batch([
        this.db
          .prepare(
            `INSERT INTO bookings (id, code, venue_id, start, kind, package_id, party, owner_id, status, quote, created_at, cancelled_at, fight_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            row.id,
            row.code,
            row.venueId,
            row.start,
            row.kind,
            row.packageId,
            row.party,
            row.ownerId,
            row.status,
            JSON.stringify(row.quote),
            row.createdAt,
            row.cancelledAt,
            row.fightId,
          ),
        ...invites.map((i) =>
          this.db
            .prepare(
              'INSERT INTO booking_invites (booking_id, player_id, answer, at) VALUES (?, ?, ?, ?)',
            )
            .bind(i.bookingId, i.playerId, i.answer, i.at),
        ),
        ...redemptions.map((r) =>
          this.db
            .prepare(
              'INSERT INTO coupon_redemptions (coupon_id, booking_id, player_id, at) VALUES (?, ?, ?, ?)',
            )
            .bind(r.couponId, r.bookingId, r.playerId, r.at),
        ),
      ]);
      return 'ok' as const;
    } catch (error) {
      if (isUnique(error)) return 'conflict' as const;
      throw error;
    }
  }
  async bookingById(id: string) {
    const r = await this.row<BookingSql>(
      'SELECT * FROM bookings WHERE id = ?',
      id,
    );
    return r ? booking(r) : null;
  }
  async bookingByCode(venueId: string, code: string) {
    const r = await this.row<BookingSql>(
      'SELECT * FROM bookings WHERE venue_id = ? AND code = ?',
      venueId,
      code,
    );
    return r ? booking(r) : null;
  }
  async bookingsOf(playerId: string, from: string) {
    return (
      await this.rows<BookingSql>(
        `SELECT * FROM bookings
         WHERE start >= ? AND (owner_id = ? OR id IN (SELECT booking_id FROM booking_invites WHERE player_id = ?))
         ORDER BY start`,
        from,
        playerId,
        playerId,
      )
    ).map(booking);
  }
  async bookingsAt(venueId: string, from: string, to: string) {
    return (
      await this.rows<BookingSql>(
        'SELECT * FROM bookings WHERE venue_id = ? AND start >= ? AND start < ? ORDER BY start, created_at',
        venueId,
        from,
        to,
      )
    ).map(booking);
  }
  async invitesOf(bookingId: string) {
    return (
      await this.rows<{
        booking_id: string;
        player_id: string;
        answer: BookingInviteRow['answer'];
        at: string;
      }>('SELECT * FROM booking_invites WHERE booking_id = ?', bookingId)
    ).map((r) => ({
      bookingId: r.booking_id,
      playerId: r.player_id,
      answer: r.answer,
      at: r.at,
    }));
  }
  async setInvite(row: BookingInviteRow) {
    await this.exec(
      `INSERT INTO booking_invites (booking_id, player_id, answer, at) VALUES (?, ?, ?, ?)
       ON CONFLICT (booking_id, player_id) DO UPDATE SET answer = excluded.answer, at = excluded.at`,
      row.bookingId,
      row.playerId,
      row.answer,
      row.at,
    );
  }
  async cancelBooking(id: string, at: string) {
    const [update] = await this.db.batch([
      this.db
        .prepare(
          "UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ? AND status = 'confirmed'",
        )
        .bind(at, id),
      this.db
        .prepare('DELETE FROM coupon_redemptions WHERE booking_id = ?')
        .bind(id),
    ]);
    return (update.meta?.changes ?? 0) > 0;
  }
  async hasVisited(playerId: string, venueId: string) {
    const r = await this.row<{ n: number }>(
      `SELECT (SELECT COUNT(*) FROM bookings WHERE owner_id = ? AND venue_id = ? AND status = 'confirmed')
            + (SELECT COUNT(*) FROM match_players p JOIN matches m ON m.id = p.match_id
               WHERE p.wearer_kind = 'player' AND p.wearer_id = ? AND m.venue_id = ?) AS n`,
      playerId,
      venueId,
      playerId,
      venueId,
    );
    return (r?.n ?? 0) > 0;
  }

  async insertCoupon(row: CouponRow) {
    try {
      await this.exec(
        `INSERT INTO coupons (id, venue_id, label, kind, value, rules, code_hash, active, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        row.id,
        row.venueId,
        row.label,
        row.kind,
        row.value,
        JSON.stringify(row.rules),
        row.codeHash,
        row.active ? 1 : 0,
        row.createdBy,
        row.createdAt,
      );
      return 'ok' as const;
    } catch (error) {
      if (isUnique(error)) return 'taken' as const;
      throw error;
    }
  }
  async couponByHash(venueId: string, hash: string) {
    const r = await this.row<CouponSql>(
      'SELECT * FROM coupons WHERE venue_id = ? AND code_hash = ? AND active = 1',
      venueId,
      hash,
    );
    return r ? coupon(r) : null;
  }
  async couponsOf(venueId: string) {
    return (
      await this.rows<CouponSql>(
        'SELECT * FROM coupons WHERE venue_id = ? ORDER BY created_at DESC',
        venueId,
      )
    ).map(coupon);
  }
  async couponById(id: string) {
    const r = await this.row<CouponSql>(
      'SELECT * FROM coupons WHERE id = ?',
      id,
    );
    return r ? coupon(r) : null;
  }
  async setCouponActive(id: string, active: boolean) {
    await this.exec(
      'UPDATE coupons SET active = ? WHERE id = ?',
      active ? 1 : 0,
      id,
    );
  }
  async couponUses(couponId: string, playerId: string) {
    const r = await this.row<{ total: number; mine: number }>(
      `SELECT COUNT(*) AS total, COALESCE(SUM(player_id = ?), 0) AS mine
       FROM coupon_redemptions WHERE coupon_id = ?`,
      playerId,
      couponId,
    );
    return { total: r?.total ?? 0, mine: r?.mine ?? 0 };
  }

  async insertFight(row: FightRow) {
    await this.exec(
      `INSERT INTO fights (id, venue_id, challenger_id, challenged_id, slots, status, slot, booking_id, result, created_by, created_at, decided_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      row.id,
      row.venueId,
      row.challengerId,
      row.challengedId,
      JSON.stringify(row.slots),
      row.status,
      row.slot,
      row.bookingId,
      row.result,
      row.createdBy,
      row.createdAt,
      row.decidedAt,
    );
  }
  async fightById(id: string) {
    const r = await this.row<FightSql>('SELECT * FROM fights WHERE id = ?', id);
    return r ? fight(r) : null;
  }
  async fightsOfClan(clanId: string) {
    return (
      await this.rows<FightSql>(
        'SELECT * FROM fights WHERE challenger_id = ? OR challenged_id = ? ORDER BY created_at DESC',
        clanId,
        clanId,
      )
    ).map(fight);
  }
  async updateFight(
    id: string,
    change: Partial<
      Pick<FightRow, 'status' | 'slot' | 'bookingId' | 'result' | 'decidedAt'>
    >,
  ) {
    const columns: Record<string, string> = {
      status: 'status',
      slot: 'slot',
      bookingId: 'booking_id',
      result: 'result',
      decidedAt: 'decided_at',
    };
    const keys = Object.keys(change).filter(
      (k) => k in columns,
    ) as (keyof typeof change)[];
    if (keys.length === 0) return;
    await this.exec(
      `UPDATE fights SET ${keys.map((k) => `${columns[k]} = ?`).join(', ')} WHERE id = ?`,
      ...keys.map((k) => change[k] ?? null),
      id,
    );
  }

  async insertNotices(rows: readonly NoticeRow[]) {
    if (rows.length === 0) return;
    await this.db.batch(
      rows.map((n) =>
        this.db
          .prepare(
            'INSERT INTO notices (id, player_id, kind, data, created_at, read_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .bind(
            n.id,
            n.playerId,
            n.kind,
            JSON.stringify(n.data),
            n.createdAt,
            n.readAt,
          ),
      ),
    );
  }
  async noticesOf(playerId: string, limit: number) {
    return (
      await this.rows<NoticeSql>(
        'SELECT * FROM notices WHERE player_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
        playerId,
        limit,
      )
    ).map((n) => ({
      id: n.id,
      playerId: n.player_id,
      kind: n.kind,
      data: JSON.parse(n.data) as Record<string, string>,
      createdAt: n.created_at,
      readAt: n.read_at,
    }));
  }
  async markNoticesRead(playerId: string, at: string) {
    await this.exec(
      'UPDATE notices SET read_at = ? WHERE player_id = ? AND read_at IS NULL',
      at,
      playerId,
    );
  }
  async deleteNoticesBefore(at: string) {
    return this.exec('DELETE FROM notices WHERE created_at < ?', at);
  }
}
