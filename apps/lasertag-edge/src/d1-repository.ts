import { storedPlan } from '@ah/products/lasertag/domain';
import { D1EventStore } from './d1-events';
import type {
  ArenaMap,
  ArenaPlan,
  CheckIn,
  CountryCode,
  Currency,
  Gear,
  GearKind,
  GearStatus,
  Lang,
  MapSize,
  PlaySession,
  StaffRole,
  StoreNumbers,
  Venue,
} from '@ah/products/lasertag/domain';
import type {
  AuditRow,
  BoardQuery,
  BoardTotals,
  ChallengeKind,
  ChallengeRow,
  GuestRow,
  LasertagRepository,
  MatchPlayerRow,
  MatchRow,
  PasskeyRow,
  PlayerRow,
  RecoveryRow,
  SkillRow,
  StaffRow,
  GuardianLinkRow,
} from '@ah/products/lasertag/server';

interface GuardianSql {
  guardian_id: string;
  consent_version: string;
  consented_at: string;
}

/** The part of Cloudflare's D1 binding this store uses. */
export interface D1Result<T = Record<string, unknown>> {
  readonly results?: T[];
  readonly meta?: {
    readonly changes?: number;
    /** The database's size in bytes, after the query. */
    readonly size_after?: number;
  };
}
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<D1Result>;
}
export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  /** Runs the statements in one transaction. */
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

interface PlayerSql {
  id: string;
  handle: string;
  handle_key: string;
  display_name: string;
  language: Lang;
  country: CountryCode;
  birth_year: number;
  minor: number;
  badge_key: string;
  created_at: string;
}
interface PasskeySql {
  id: string;
  player_id: string;
  public_key: string;
  counter: number;
  transports: string;
  created_at: string;
  last_used_at: string | null;
}
interface VenueSql {
  id: string;
  slug: string;
  name: string;
  city: string;
  country: CountryCode;
  timezone: string;
  currency: Currency;
}
interface MapSql {
  id: string;
  venue_id: string;
  name: string;
  indoor: number;
  width_m: number | null;
  length_m: number | null;
  plan: string | null;
}
interface GearSql {
  id: string;
  venue_id: string;
  kind: GearKind;
  label: string;
  paired_with: string | null;
  status: Exclude<GearStatus, 'planned'>;
  built: number;
}
interface GuestSql {
  id: string;
  venue_id: string;
  nickname: string;
  claim_hash: string;
  created_at: string;
  expires_at: string;
  claimed_by: string | null;
}
interface RecoverySql {
  hash: string;
  player_id: string;
  venue_id: string;
  issued_by: string;
  expires_at: string;
  used_at: string | null;
}
interface SessionSql {
  id: string;
  venue_id: string;
  map_id: string;
  opened_at: string;
  closed_at: string | null;
  capacity: number;
}
interface CheckInSql {
  id: string;
  session_id: string;
  wearer_kind: 'player' | 'guest';
  wearer_id: string;
  vest_id: string;
  blaster_id: string | null;
  at: string;
  released_at: string | null;
}

const player = (r: PlayerSql): PlayerRow => ({
  id: r.id,
  handle: r.handle,
  handleKey: r.handle_key,
  displayName: r.display_name,
  language: r.language,
  country: r.country,
  birthYear: r.birth_year,
  minor: r.minor === 1,
  badgeKey: r.badge_key,
  createdAt: r.created_at,
});
const passkey = (r: PasskeySql): PasskeyRow => ({
  id: r.id,
  playerId: r.player_id,
  publicKey: r.public_key,
  counter: r.counter,
  transports: JSON.parse(r.transports) as string[],
  createdAt: r.created_at,
  lastUsedAt: r.last_used_at,
});
const venue = (r: VenueSql): Venue => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  city: r.city,
  country: r.country,
  timezone: r.timezone,
  currency: r.currency,
});
const arenaMap = (r: MapSql): ArenaMap => ({
  id: r.id,
  venueId: r.venue_id,
  name: r.name,
  indoor: r.indoor === 1,
  size:
    r.width_m !== null && r.length_m !== null
      ? { widthM: r.width_m, lengthM: r.length_m }
      : null,
  plan: storedPlan(r.plan),
});
const gearRow = (r: GearSql): Gear => ({
  id: r.id,
  venueId: r.venue_id,
  kind: r.kind,
  label: r.label,
  pairedWith: r.paired_with,
  status: r.built ? r.status : 'planned',
});
/** How a state is stored: what isn't built keeps a status it doesn't have. */
const gearState = (status: GearStatus) =>
  status === 'planned' ? (['ready', 0] as const) : ([status, 1] as const);
const guest = (r: GuestSql): GuestRow => ({
  id: r.id,
  venueId: r.venue_id,
  nickname: r.nickname,
  claimHash: r.claim_hash,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  claimedBy: r.claimed_by,
});
const recovery = (r: RecoverySql): RecoveryRow => ({
  hash: r.hash,
  playerId: r.player_id,
  venueId: r.venue_id,
  issuedBy: r.issued_by,
  expiresAt: r.expires_at,
  usedAt: r.used_at,
});
const session = (r: SessionSql): PlaySession => ({
  id: r.id,
  venueId: r.venue_id,
  mapId: r.map_id,
  openedAt: r.opened_at,
  closedAt: r.closed_at,
  capacity: r.capacity,
});
const checkIn = (r: CheckInSql): CheckIn => ({
  id: r.id,
  sessionId: r.session_id,
  wearer: { kind: r.wearer_kind, id: r.wearer_id },
  vestId: r.vest_id,
  blasterId: r.blaster_id,
  at: r.at,
  releasedAt: r.released_at,
});

interface MatchSql {
  id: string;
  session_id: string;
  venue_id: string;
  map_id: string;
  mode: MatchRow['mode'];
  started_at: string;
  duration_s: number;
  winner: string;
  simulated: number;
  seed: number;
  team_scores: string;
  mvp: number;
  slot_count: number;
  arena: string;
  log_key: string | null;
  created_by: string;
  created_at: string;
}
interface MatchPlayerSql {
  match_id: string;
  slot: number;
  wearer_kind: 'player' | 'guest' | null;
  wearer_id: string | null;
  label: string;
  team: string;
  weapon: string;
  won: number;
  stats: string;
  heatmap: string;
  rating_delta: number | null;
}
interface SkillSql {
  player_id: string;
  family: SkillRow['family'];
  mu: number;
  sigma: number;
  games: number;
  updated_at: string;
}
interface BoardSql {
  player_id: string;
  handle: string;
  games: number;
  wins: number;
  tags: number;
  score: number;
}
/** A match line's columns, joined to its match under other names. */
interface LineColumns {
  l_slot: number;
  l_label: string;
  l_team: string;
  l_weapon: string;
  l_won: number;
  l_stats: string;
  l_heatmap: string;
  l_rating_delta: number | null;
}

const matchRow = (r: MatchSql): MatchRow => ({
  id: r.id,
  sessionId: r.session_id,
  venueId: r.venue_id,
  mapId: r.map_id,
  mode: r.mode,
  startedAt: r.started_at,
  durationS: r.duration_s,
  winner: r.winner,
  simulated: r.simulated === 1,
  seed: r.seed,
  teamScores: JSON.parse(r.team_scores) as MatchRow['teamScores'],
  mvp: r.mvp,
  slotCount: r.slot_count,
  arena: JSON.parse(r.arena) as MatchRow['arena'],
  logKey: r.log_key,
  createdBy: r.created_by,
  createdAt: r.created_at,
});
const matchLine = (r: MatchPlayerSql): MatchPlayerRow => ({
  matchId: r.match_id,
  slot: r.slot,
  wearer:
    r.wearer_kind && r.wearer_id
      ? { kind: r.wearer_kind, id: r.wearer_id }
      : null,
  label: r.label,
  team: r.team,
  weapon: r.weapon,
  won: r.won === 1,
  stats: JSON.parse(r.stats) as MatchPlayerRow['stats'],
  heatmap: JSON.parse(r.heatmap) as MatchPlayerRow['heatmap'],
  ratingDelta: r.rating_delta,
});

const isUnique = (error: unknown) =>
  error instanceof Error && /UNIQUE constraint failed/i.test(error.message);

/** BARQ's data in D1, with the rules the service relies on. */
export class D1LasertagRepository
  extends D1EventStore
  implements LasertagRepository
{
  private async all<T>(sql: string, ...values: unknown[]): Promise<T[]> {
    return (
      (
        await this.db
          .prepare(sql)
          .bind(...values)
          .all<T>()
      ).results ?? []
    );
  }
  private first<T>(sql: string, ...values: unknown[]): Promise<T | null> {
    return this.db
      .prepare(sql)
      .bind(...values)
      .first<T>();
  }
  private async changes(sql: string, ...values: unknown[]): Promise<number> {
    const result = await this.db
      .prepare(sql)
      .bind(...values)
      .run();
    return result.meta?.changes ?? 0;
  }

  async insertPlayer(row: PlayerRow): Promise<'ok' | 'handle-taken'> {
    try {
      await this.changes(
        `INSERT INTO players (id, handle, handle_key, display_name, language, country, birth_year, minor, badge_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        row.id,
        row.handle,
        row.handleKey,
        row.displayName,
        row.language,
        row.country,
        row.birthYear,
        row.minor ? 1 : 0,
        row.badgeKey,
        row.createdAt,
      );
      return 'ok';
    } catch (error) {
      if (isUnique(error)) return 'handle-taken';
      throw error;
    }
  }
  async playerById(id: string) {
    const r = await this.first<PlayerSql>(
      'SELECT * FROM players WHERE id = ?',
      id,
    );
    return r ? player(r) : null;
  }
  async playerByHandleKey(key: string) {
    const r = await this.first<PlayerSql>(
      'SELECT * FROM players WHERE handle_key = ?',
      key,
    );
    return r ? player(r) : null;
  }

  async insertPasskey(row: PasskeyRow) {
    await this.changes(
      `INSERT INTO passkeys (id, player_id, public_key, counter, transports, created_at, last_used_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      row.id,
      row.playerId,
      row.publicKey,
      row.counter,
      JSON.stringify(row.transports),
      row.createdAt,
      row.lastUsedAt,
    );
  }
  async passkeyById(id: string) {
    const r = await this.first<PasskeySql>(
      'SELECT * FROM passkeys WHERE id = ?',
      id,
    );
    return r ? passkey(r) : null;
  }
  async passkeysOf(playerId: string) {
    return (
      await this.all<PasskeySql>(
        'SELECT * FROM passkeys WHERE player_id = ? ORDER BY created_at',
        playerId,
      )
    ).map(passkey);
  }
  async touchPasskey(id: string, counter: number, at: string) {
    await this.changes(
      'UPDATE passkeys SET counter = ?, last_used_at = ? WHERE id = ?',
      counter,
      at,
      id,
    );
  }

  async putChallenge(row: ChallengeRow) {
    await this.changes(
      'INSERT INTO challenges (id, kind, challenge, expires_at, data) VALUES (?, ?, ?, ?, ?)',
      row.id,
      row.kind,
      row.challenge,
      row.expiresAt,
      row.data,
    );
  }
  async takeChallenge(id: string): Promise<ChallengeRow | null> {
    // DELETE … RETURNING: two answers for one challenge can't both get it.
    const r = await this.first<{
      id: string;
      kind: ChallengeKind;
      challenge: string;
      expires_at: string;
      data: string | null;
    }>('DELETE FROM challenges WHERE id = ? RETURNING *', id);
    return r
      ? {
          id: r.id,
          kind: r.kind,
          challenge: r.challenge,
          expiresAt: r.expires_at,
          data: r.data,
        }
      : null;
  }
  deleteChallengesBefore(at: string) {
    return this.changes('DELETE FROM challenges WHERE expires_at < ?', at);
  }

  async venueBySlug(slug: string) {
    const r = await this.first<VenueSql>(
      'SELECT * FROM venues WHERE slug = ?',
      slug,
    );
    return r ? venue(r) : null;
  }
  async venueById(id: string) {
    const r = await this.first<VenueSql>(
      'SELECT * FROM venues WHERE id = ?',
      id,
    );
    return r ? venue(r) : null;
  }
  async mapsOf(venueId: string) {
    return (
      await this.all<MapSql>(
        'SELECT * FROM maps WHERE venue_id = ? ORDER BY name',
        venueId,
      )
    ).map(arenaMap);
  }
  async gearOf(venueId: string) {
    return (
      await this.all<GearSql>(
        'SELECT * FROM gear WHERE venue_id = ? ORDER BY label',
        venueId,
      )
    ).map(gearRow);
  }
  async gearById(id: string) {
    const r = await this.first<GearSql>('SELECT * FROM gear WHERE id = ?', id);
    return r ? gearRow(r) : null;
  }
  async insertGear(rows: readonly Gear[]) {
    try {
      // One batch is one transaction: all the kits or none.
      await this.db.batch(
        rows.map((g) =>
          this.db
            .prepare(
              'INSERT INTO gear (id, venue_id, kind, label, paired_with, status, built) VALUES (?, ?, ?, ?, ?, ?, ?)',
            )
            .bind(
              g.id,
              g.venueId,
              g.kind,
              g.label,
              g.pairedWith,
              ...gearState(g.status),
            ),
        ),
      );
      return 'ok' as const;
    } catch (error) {
      if (isUnique(error)) return 'conflict' as const;
      throw error;
    }
  }
  async setGearStatus(id: string, status: GearStatus) {
    await this.changes(
      'UPDATE gear SET status = ?, built = ? WHERE id = ?',
      ...gearState(status),
      id,
    );
  }
  async setMapSize(mapId: string, size: MapSize) {
    await this.changes(
      'UPDATE maps SET width_m = ?, length_m = ?, plan = NULL WHERE id = ?',
      size.widthM,
      size.lengthM,
      mapId,
    );
  }
  async setMapPlan(mapId: string, plan: ArenaPlan | null) {
    if (plan === null) {
      await this.changes('UPDATE maps SET plan = NULL WHERE id = ?', mapId);
      return;
    }
    await this.changes(
      'UPDATE maps SET width_m = ?, length_m = ?, plan = ? WHERE id = ?',
      plan.widthM,
      plan.lengthM,
      JSON.stringify(plan),
      mapId,
    );
  }
  async calendarOf(venueId: string) {
    const r = await this.first<{ calendar: string }>(
      'SELECT calendar FROM venue_settings WHERE venue_id = ?',
      venueId,
    );
    return r?.calendar ?? null;
  }
  async saveCalendar(venueId: string, json: string, at: string) {
    await this.changes(
      `INSERT INTO venue_settings (venue_id, calendar, updated_at) VALUES (?, ?, ?)
       ON CONFLICT (venue_id) DO UPDATE SET calendar = excluded.calendar, updated_at = excluded.updated_at`,
      venueId,
      json,
      at,
    );
  }
  async notesOf(venueId: string) {
    const r = await this.first<{
      text: string;
      rev: number;
      updated_at: string;
      updated_by: string;
    }>(
      'SELECT text, rev, updated_at, updated_by FROM venue_notes WHERE venue_id = ?',
      venueId,
    );
    return (
      r && {
        text: r.text,
        rev: r.rev,
        updatedAt: r.updated_at,
        updatedBy: r.updated_by,
      }
    );
  }
  async saveNotes(
    venueId: string,
    text: string,
    rev: number,
    at: string,
    by: string,
  ) {
    const changed =
      rev === 0
        ? await this.changes(
            `INSERT INTO venue_notes (venue_id, text, rev, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)
             ON CONFLICT (venue_id) DO NOTHING`,
            venueId,
            text,
            at,
            by,
          )
        : await this.changes(
            `UPDATE venue_notes SET text = ?, rev = rev + 1, updated_at = ?, updated_by = ?
             WHERE venue_id = ? AND rev = ?`,
            text,
            at,
            by,
            venueId,
            rev,
          );
    return changed > 0;
  }
  async numbersOf(venueId: string) {
    const { results, meta } = await this.db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM players) AS players,
           (SELECT COUNT(*) FROM matches WHERE venue_id = ?1) AS matches,
           (SELECT COUNT(*) FROM events WHERE venue_id = ?1) AS events,
           (SELECT COUNT(*) FROM bookings WHERE venue_id = ?1) AS bookings,
           (SELECT COUNT(*) FROM phones) AS phones`,
      )
      .bind(venueId)
      .all<Omit<StoreNumbers, 'bytes'>>();
    const none = { players: 0, matches: 0, events: 0, bookings: 0, phones: 0 };
    return { ...none, ...results?.[0], bytes: meta?.size_after ?? null };
  }
  async checksOf(venueId: string) {
    const rows = await this.all<{ check_id: string; done_at: string }>(
      'SELECT check_id, done_at FROM venue_checks WHERE venue_id = ?',
      venueId,
    );
    return new Map(rows.map((r) => [r.check_id, r.done_at]));
  }
  async setCheck(
    venueId: string,
    check: string,
    at: string | null,
    by: string,
  ) {
    if (at === null) {
      await this.changes(
        'DELETE FROM venue_checks WHERE venue_id = ? AND check_id = ?',
        venueId,
        check,
      );
      return;
    }
    await this.changes(
      `INSERT INTO venue_checks (venue_id, check_id, done_at, done_by) VALUES (?, ?, ?, ?)
       ON CONFLICT (venue_id, check_id) DO UPDATE SET done_at = excluded.done_at, done_by = excluded.done_by`,
      venueId,
      check,
      at,
      by,
    );
  }

  async staffRole(venueId: string, playerId: string) {
    const r = await this.first<{ role: StaffRole }>(
      'SELECT role FROM venue_staff WHERE venue_id = ? AND player_id = ?',
      venueId,
      playerId,
    );
    return r?.role ?? null;
  }
  async staffOf(playerId: string) {
    return (
      await this.all<{ slug: string; role: StaffRole }>(
        `SELECT v.slug, s.role FROM venue_staff s JOIN venues v ON v.id = s.venue_id
         WHERE s.player_id = ? ORDER BY v.slug`,
        playerId,
      )
    ).map((r) => ({ venueSlug: r.slug, role: r.role }));
  }
  async staffCount(venueId: string) {
    const r = await this.first<{ n: number }>(
      'SELECT COUNT(*) AS n FROM venue_staff WHERE venue_id = ?',
      venueId,
    );
    return r?.n ?? 0;
  }
  async staffAt(venueId: string) {
    return (
      await this.all<{
        venue_id: string;
        player_id: string;
        role: StaffRole;
        since: string;
      }>('SELECT * FROM venue_staff WHERE venue_id = ? ORDER BY since', venueId)
    ).map((r) => ({
      venueId: r.venue_id,
      playerId: r.player_id,
      role: r.role,
      since: r.since,
    }));
  }
  async removeStaff(venueId: string, playerId: string) {
    // One statement, so two managers can't remove each other at once.
    return (
      (await this.changes(
        `DELETE FROM venue_staff WHERE venue_id = ? AND player_id = ?
         AND EXISTS (SELECT 1 FROM venue_staff o
           WHERE o.venue_id = ? AND o.player_id <> ? AND o.role = 'manager')`,
        venueId,
        playerId,
        venueId,
        playerId,
      )) > 0
    );
  }
  async addStaff(row: StaffRow) {
    await this.changes(
      'INSERT OR IGNORE INTO venue_staff (venue_id, player_id, role, since) VALUES (?, ?, ?, ?)',
      row.venueId,
      row.playerId,
      row.role,
      row.since,
    );
  }

  async insertGuest(row: GuestRow) {
    await this.changes(
      `INSERT INTO guests (id, venue_id, nickname, claim_hash, created_at, expires_at, claimed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      row.id,
      row.venueId,
      row.nickname,
      row.claimHash,
      row.createdAt,
      row.expiresAt,
      row.claimedBy,
    );
  }
  async guestById(id: string) {
    const r = await this.first<GuestSql>(
      'SELECT * FROM guests WHERE id = ?',
      id,
    );
    return r ? guest(r) : null;
  }
  async guestByClaimHash(hash: string) {
    const r = await this.first<GuestSql>(
      'SELECT * FROM guests WHERE claim_hash = ?',
      hash,
    );
    return r ? guest(r) : null;
  }
  async claimGuest(guestId: string, playerId: string) {
    let claimed: D1Result;
    try {
      [claimed] = await this.db.batch([
        this.db
          .prepare(
            'UPDATE guests SET claimed_by = ? WHERE id = ? AND claimed_by IS NULL',
          )
          .bind(playerId, guestId),
        // Only moves anything if the first statement claimed the guest: once
        // claimed, the guest's check-ins already name a player.
        this.db
          .prepare(
            `UPDATE checkins SET wearer_kind = 'player', wearer_id = ?
           WHERE wearer_kind = 'guest' AND wearer_id = ?`,
          )
          .bind(playerId, guestId),
        this.db
          .prepare(
            `UPDATE match_players SET wearer_kind = 'player', wearer_id = ?
           WHERE wearer_kind = 'guest' AND wearer_id = ?`,
          )
          .bind(playerId, guestId),
      ]);
    } catch (error) {
      // The player wears gear in a session the guest is still in: the
      // service refuses that first, so this is a race lost, not a crash.
      if (isUnique(error)) return false;
      throw error;
    }
    return (claimed.meta?.changes ?? 0) > 0;
  }
  async deleteExpiredGuests(at: string) {
    const [, , removed] = await this.db.batch([
      // Their games stay on the scoreboards, without a name.
      this.db
        .prepare(
          `UPDATE match_players SET wearer_kind = NULL, wearer_id = NULL, label = 'Guest'
           WHERE wearer_kind = 'guest' AND wearer_id IN
           (SELECT id FROM guests WHERE claimed_by IS NULL AND expires_at < ?)`,
        )
        .bind(at),
      this.db
        .prepare(
          `DELETE FROM checkins WHERE wearer_kind = 'guest' AND wearer_id IN
           (SELECT id FROM guests WHERE claimed_by IS NULL AND expires_at < ?)`,
        )
        .bind(at),
      this.db
        .prepare(
          'DELETE FROM guests WHERE claimed_by IS NULL AND expires_at < ?',
        )
        .bind(at),
    ]);
    return removed.meta?.changes ?? 0;
  }

  async insertRecovery(row: RecoveryRow) {
    await this.changes(
      `INSERT INTO recoveries (hash, player_id, venue_id, issued_by, expires_at, used_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      row.hash,
      row.playerId,
      row.venueId,
      row.issuedBy,
      row.expiresAt,
      row.usedAt,
    );
  }
  async recoveryByHash(hash: string) {
    const r = await this.first<RecoverySql>(
      'SELECT * FROM recoveries WHERE hash = ?',
      hash,
    );
    return r ? recovery(r) : null;
  }
  async useRecovery(hash: string, at: string) {
    return (
      (await this.changes(
        'UPDATE recoveries SET used_at = ? WHERE hash = ? AND used_at IS NULL AND expires_at > ?',
        at,
        hash,
        at,
      )) === 1
    );
  }

  async insertSession(row: PlaySession) {
    await this.changes(
      `INSERT INTO play_sessions (id, venue_id, map_id, opened_at, closed_at, capacity)
       VALUES (?, ?, ?, ?, ?, ?)`,
      row.id,
      row.venueId,
      row.mapId,
      row.openedAt,
      row.closedAt,
      row.capacity,
    );
  }
  async sessionById(id: string) {
    const r = await this.first<SessionSql>(
      'SELECT * FROM play_sessions WHERE id = ?',
      id,
    );
    return r ? session(r) : null;
  }
  async openSessionsOf(venueId: string) {
    return (
      await this.all<SessionSql>(
        'SELECT * FROM play_sessions WHERE venue_id = ? AND closed_at IS NULL ORDER BY opened_at DESC',
        venueId,
      )
    ).map(session);
  }
  async closeSession(id: string, at: string) {
    await this.db.batch([
      this.db
        .prepare(
          'UPDATE play_sessions SET closed_at = ? WHERE id = ? AND closed_at IS NULL',
        )
        .bind(at, id),
      this.db
        .prepare(
          'UPDATE checkins SET released_at = ? WHERE session_id = ? AND released_at IS NULL',
        )
        .bind(at, id),
    ]);
  }

  async checkInsOf(sessionId: string) {
    return (
      await this.all<CheckInSql>(
        'SELECT * FROM checkins WHERE session_id = ? ORDER BY at, id',
        sessionId,
      )
    ).map(checkIn);
  }
  async checkInById(id: string) {
    const r = await this.first<CheckInSql>(
      'SELECT * FROM checkins WHERE id = ?',
      id,
    );
    return r ? checkIn(r) : null;
  }
  async insertCheckIn(row: CheckIn): Promise<'ok' | 'conflict'> {
    try {
      await this.changes(
        `INSERT INTO checkins (id, session_id, wearer_kind, wearer_id, vest_id, blaster_id, at, released_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        row.id,
        row.sessionId,
        row.wearer.kind,
        row.wearer.id,
        row.vestId,
        row.blasterId,
        row.at,
        row.releasedAt,
      );
      return 'ok';
    } catch (error) {
      if (isUnique(error)) return 'conflict';
      throw error;
    }
  }
  async releaseCheckIn(id: string, at: string) {
    return (
      (await this.changes(
        'UPDATE checkins SET released_at = ? WHERE id = ? AND released_at IS NULL',
        at,
        id,
      )) === 1
    );
  }

  async hasActiveCheckIn(wearer: CheckIn['wearer']) {
    const r = await this.first<{ n: number }>(
      `SELECT COUNT(*) AS n FROM checkins
       WHERE wearer_kind = ? AND wearer_id = ? AND released_at IS NULL`,
      wearer.kind,
      wearer.id,
    );
    return (r?.n ?? 0) > 0;
  }

  async insertMatch(match: MatchRow, players: readonly MatchPlayerRow[]) {
    await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO matches (id, session_id, venue_id, map_id, mode, started_at, duration_s, winner, simulated, seed, team_scores, mvp, slot_count, arena, log_key, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          match.id,
          match.sessionId,
          match.venueId,
          match.mapId,
          match.mode,
          match.startedAt,
          match.durationS,
          match.winner,
          match.simulated ? 1 : 0,
          match.seed,
          JSON.stringify(match.teamScores),
          match.mvp,
          match.slotCount,
          JSON.stringify(match.arena),
          match.logKey,
          match.createdBy,
          match.createdAt,
        ),
      ...players.map((p) =>
        this.db
          .prepare(
            `INSERT INTO match_players (match_id, slot, wearer_kind, wearer_id, label, team, weapon, won, stats, heatmap, score, tags, rating_delta)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            p.matchId,
            p.slot,
            p.wearer?.kind ?? null,
            p.wearer?.id ?? null,
            p.label,
            p.team,
            p.weapon,
            p.won ? 1 : 0,
            JSON.stringify(p.stats),
            JSON.stringify(p.heatmap),
            p.stats.score,
            p.stats.tags,
            p.ratingDelta,
          ),
      ),
    ]);
  }
  async matchById(id: string) {
    const r = await this.first<MatchSql>(
      'SELECT * FROM matches WHERE id = ?',
      id,
    );
    return r ? matchRow(r) : null;
  }
  async sameMatch(sessionId: string, startedAt: string, seed: number) {
    const r = await this.first<{ id: string }>(
      'SELECT id FROM matches WHERE session_id = ? AND started_at = ? AND seed = ?',
      sessionId,
      startedAt,
      seed,
    );
    return r?.id ?? null;
  }
  async matchPlayers(matchId: string) {
    return (
      await this.all<MatchPlayerSql>(
        'SELECT * FROM match_players WHERE match_id = ? ORDER BY slot',
        matchId,
      )
    ).map(matchLine);
  }
  async matchesOf(wearer: CheckIn['wearer'], limit: number) {
    const rows = await this.all<MatchSql & LineColumns>(
      `SELECT m.*, p.slot AS l_slot, p.label AS l_label, p.team AS l_team, p.weapon AS l_weapon,
              p.won AS l_won, p.stats AS l_stats, p.heatmap AS l_heatmap,
              p.rating_delta AS l_rating_delta
       FROM match_players p JOIN matches m ON m.id = p.match_id
       WHERE p.wearer_kind = ? AND p.wearer_id = ?
       ORDER BY m.started_at DESC LIMIT ?`,
      wearer.kind,
      wearer.id,
      limit,
    );
    return rows.map((r) => ({
      match: matchRow(r),
      line: matchLine({
        match_id: r.id,
        slot: r.l_slot,
        wearer_kind: wearer.kind,
        wearer_id: wearer.id,
        label: r.l_label,
        team: r.l_team,
        weapon: r.l_weapon,
        won: r.l_won,
        stats: r.l_stats,
        heatmap: r.l_heatmap,
        rating_delta: r.l_rating_delta,
      }),
    }));
  }
  async setLogKey(matchId: string, key: string) {
    await this.changes(
      'UPDATE matches SET log_key = ? WHERE id = ?',
      key,
      matchId,
    );
  }

  async skillsOf(playerIds: readonly string[], family: SkillRow['family']) {
    const found = new Map<string, SkillRow>();
    // D1 binds at most 100 values a statement; a match has far fewer players.
    for (let i = 0; i < playerIds.length; i += 90) {
      const ids = playerIds.slice(i, i + 90);
      const rows = await this.all<SkillSql>(
        `SELECT * FROM skills WHERE family = ? AND player_id IN (${ids.map(() => '?').join(', ')})`,
        family,
        ...ids,
      );
      for (const r of rows) {
        found.set(r.player_id, {
          playerId: r.player_id,
          family: r.family,
          mu: r.mu,
          sigma: r.sigma,
          games: r.games,
          updatedAt: r.updated_at,
        });
      }
    }
    return found;
  }
  async saveSkills(rows: readonly SkillRow[]) {
    if (rows.length === 0) return;
    await this.db.batch(
      rows.map((r) =>
        this.db
          .prepare(
            `INSERT INTO skills (player_id, family, mu, sigma, games, updated_at) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT (player_id, family) DO UPDATE SET mu = excluded.mu, sigma = excluded.sigma,
               games = excluded.games, updated_at = excluded.updated_at`,
          )
          .bind(r.playerId, r.family, r.mu, r.sigma, r.games, r.updatedAt),
      ),
    );
  }
  async leaderboard(query: BoardQuery): Promise<readonly BoardTotals[]> {
    const where = ["p.wearer_kind = 'player'"];
    const values: unknown[] = [];
    if (query.venueId) {
      where.push('m.venue_id = ?');
      values.push(query.venueId);
    }
    if (query.country) {
      where.push('m.venue_id IN (SELECT id FROM venues WHERE country = ?)');
      values.push(query.country);
    }
    if (query.playerIds) {
      // Friends (80 at most) and clans (30): within D1's 100 bound values.
      const ids = query.playerIds.slice(0, 90);
      where.push(
        ids.length
          ? 'p.wearer_id IN (' + ids.map(() => '?').join(', ') + ')'
          : '0',
      );
      values.push(...ids);
    }
    if (query.since) {
      where.push('m.started_at >= ?');
      values.push(query.since);
    }
    const rows = await this.all<BoardSql>(
      `SELECT pl.id AS player_id, pl.handle AS handle, COUNT(*) AS games, SUM(p.won) AS wins,
              SUM(p.tags) AS tags, SUM(p.score) AS score
       FROM match_players p
       JOIN matches m ON m.id = p.match_id
       JOIN players pl ON pl.id = p.wearer_id
       WHERE ${where.join(' AND ')}
       GROUP BY pl.id
       ORDER BY score DESC, tags DESC, pl.handle
       LIMIT 500`,
      ...values,
    );
    return rows.map((r) => ({
      playerId: r.player_id,
      handle: r.handle,
      games: r.games,
      wins: r.wins,
      tags: r.tags,
      score: r.score,
    }));
  }

  async insertChild(child: PlayerRow, link: GuardianLinkRow) {
    try {
      await this.db.batch([
        this.db
          .prepare(
            `INSERT INTO players (id, handle, handle_key, display_name, language, country, birth_year, minor, badge_key, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            child.id,
            child.handle,
            child.handleKey,
            child.displayName,
            child.language,
            child.country,
            child.birthYear,
            child.minor ? 1 : 0,
            child.badgeKey,
            child.createdAt,
          ),
        this.db
          .prepare(
            'INSERT INTO guardian_links (child_id, guardian_id, consent_version, consented_at) VALUES (?, ?, ?, ?)',
          )
          .bind(
            link.childId,
            link.guardianId,
            link.consentVersion,
            link.consentedAt,
          ),
      ]);
      return 'ok' as const;
    } catch (error) {
      if (isUnique(error)) return 'handle-taken' as const;
      throw error;
    }
  }
  async childrenOf(guardianId: string) {
    const rows = await this.all<PlayerSql & GuardianSql>(
      `SELECT p.*, g.guardian_id, g.consent_version, g.consented_at
       FROM guardian_links g JOIN players p ON p.id = g.child_id
       WHERE g.guardian_id = ? ORDER BY p.created_at`,
      guardianId,
    );
    return rows.map((r) => ({
      player: player(r),
      link: {
        childId: r.id,
        guardianId: r.guardian_id,
        consentVersion: r.consent_version,
        consentedAt: r.consented_at,
      },
    }));
  }
  async guardianLinkOf(childId: string) {
    const r = await this.first<GuardianSql & { child_id: string }>(
      'SELECT * FROM guardian_links WHERE child_id = ?',
      childId,
    );
    return r
      ? {
          childId: r.child_id,
          guardianId: r.guardian_id,
          consentVersion: r.consent_version,
          consentedAt: r.consented_at,
        }
      : null;
  }
  /** Every table that names the player, in one transaction. */
  async erasePlayer(id: string) {
    const statements: [string, ...unknown[]][] = [
      [
        "UPDATE match_players SET wearer_kind = NULL, wearer_id = NULL, label = 'Player' WHERE wearer_kind = 'player' AND wearer_id = ?",
        id,
      ],
      [
        "DELETE FROM checkins WHERE wearer_kind = 'player' AND wearer_id = ?",
        id,
      ],
      [
        'DELETE FROM coupon_redemptions WHERE player_id = ? OR booking_id IN (SELECT id FROM bookings WHERE owner_id = ?)',
        id,
        id,
      ],
      [
        'DELETE FROM booking_invites WHERE player_id = ? OR booking_id IN (SELECT id FROM bookings WHERE owner_id = ?)',
        id,
        id,
      ],
      ['DELETE FROM bookings WHERE owner_id = ?', id],
      [
        'DELETE FROM message_reports WHERE player_id = ? OR message_id IN (SELECT id FROM clan_messages WHERE player_id = ?)',
        id,
        id,
      ],
      ['DELETE FROM clan_messages WHERE player_id = ?', id],
      ['DELETE FROM meeting_rsvps WHERE player_id = ?', id],
      ['DELETE FROM clan_requests WHERE player_id = ?', id],
      ['DELETE FROM clan_members WHERE player_id = ?', id],
      ['DELETE FROM friendships WHERE low_id = ? OR high_id = ?', id, id],
      ['DELETE FROM notices WHERE player_id = ?', id],
      ['DELETE FROM event_going WHERE player_id = ?', id],
      ['DELETE FROM venue_followers WHERE player_id = ?', id],
      ['DELETE FROM phones WHERE player_id = ?', id],
      ['DELETE FROM skills WHERE player_id = ?', id],
      ['DELETE FROM recoveries WHERE player_id = ?', id],
      ['DELETE FROM venue_staff WHERE player_id = ?', id],
      ['DELETE FROM passkeys WHERE player_id = ?', id],
      ['DELETE FROM guardian_links WHERE child_id = ?', id],
      ['DELETE FROM players WHERE id = ?', id],
    ];
    await this.db.batch(
      statements.map(([sql, ...values]) =>
        this.db.prepare(sql).bind(...values),
      ),
    );
  }

  async audit(row: AuditRow) {
    await this.changes(
      'INSERT INTO audit_log (at, venue_id, actor_id, action, subject_id) VALUES (?, ?, ?, ?, ?)',
      row.at,
      row.venueId,
      row.actorId,
      row.action,
      row.subjectId,
    );
  }
}
