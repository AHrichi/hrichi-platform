import type { ClanRole } from '@ah/products/lasertag/domain';
import type {
  ClanDecision,
  ClanRequestRow,
  ClanRow,
  FriendRow,
  MeetingRow,
  MembershipRow,
  MessageRow,
  ReportRow,
  RsvpRow,
  SocialRepository,
} from '@ah/products/lasertag/server';
import type { D1Database } from './d1-repository';

interface FriendSql {
  low_id: string;
  high_id: string;
  requested_by: string;
  created_at: string;
  accepted_at: string | null;
}
interface ClanSql {
  id: string;
  tag: string;
  tag_key: string;
  name: string;
  motto: string;
  venue_id: string;
  recruiting: number;
  created_by: string;
  created_at: string;
  disbanded_at: string | null;
}
interface MemberSql {
  clan_id: string;
  player_id: string;
  role: ClanRole;
  joined_at: string;
  left_at: string | null;
}
interface RequestSql {
  id: string;
  clan_id: string;
  player_id: string;
  kind: ClanRequestRow['kind'];
  created_by: string;
  created_at: string;
  decided_at: string | null;
  decision: ClanDecision | null;
}
interface MessageSql {
  id: string;
  clan_id: string;
  player_id: string;
  text: string;
  created_at: string;
  hidden_at: string | null;
}
interface MeetingSql {
  id: string;
  clan_id: string;
  title: string;
  agenda: string;
  starts_at: string;
  duration_min: number;
  created_by: string;
  created_at: string;
}
interface RsvpSql {
  meeting_id: string;
  player_id: string;
  answer: RsvpRow['answer'];
  at: string;
}

const friend = (r: FriendSql): FriendRow => ({
  low: r.low_id,
  high: r.high_id,
  requestedBy: r.requested_by,
  createdAt: r.created_at,
  acceptedAt: r.accepted_at,
});
const clan = (r: ClanSql): ClanRow => ({
  id: r.id,
  tag: r.tag,
  tagKey: r.tag_key,
  name: r.name,
  motto: r.motto,
  venueId: r.venue_id,
  recruiting: r.recruiting === 1,
  createdBy: r.created_by,
  createdAt: r.created_at,
  disbandedAt: r.disbanded_at,
});
const member = (r: MemberSql): MembershipRow => ({
  clanId: r.clan_id,
  playerId: r.player_id,
  role: r.role,
  joinedAt: r.joined_at,
  leftAt: r.left_at,
});
const request = (r: RequestSql): ClanRequestRow => ({
  id: r.id,
  clanId: r.clan_id,
  playerId: r.player_id,
  kind: r.kind,
  createdBy: r.created_by,
  createdAt: r.created_at,
  decidedAt: r.decided_at,
  decision: r.decision,
});
const message = (r: MessageSql): MessageRow => ({
  id: r.id,
  clanId: r.clan_id,
  playerId: r.player_id,
  text: r.text,
  createdAt: r.created_at,
  hiddenAt: r.hidden_at,
});
const meeting = (r: MeetingSql): MeetingRow => ({
  id: r.id,
  clanId: r.clan_id,
  title: r.title,
  agenda: r.agenda,
  startsAt: r.starts_at,
  durationMin: r.duration_min,
  createdBy: r.created_by,
  createdAt: r.created_at,
});

const uniqueFailure = (error: unknown) =>
  error instanceof Error && /UNIQUE constraint failed/i.test(error.message)
    ? error.message
    : null;

/** D1 binds at most 100 values a statement. */
const CHUNK = 90;

/** The social tables (migration 0005); the full store extends this. */
export class D1SocialStore implements SocialRepository {
  constructor(protected readonly db: D1Database) {}

  protected async rows<T>(sql: string, ...values: unknown[]): Promise<T[]> {
    return (
      (
        await this.db
          .prepare(sql)
          .bind(...values)
          .all<T>()
      ).results ?? []
    );
  }
  protected row<T>(sql: string, ...values: unknown[]): Promise<T | null> {
    return this.db
      .prepare(sql)
      .bind(...values)
      .first<T>();
  }
  protected async exec(sql: string, ...values: unknown[]): Promise<number> {
    const result = await this.db
      .prepare(sql)
      .bind(...values)
      .run();
    return result.meta?.changes ?? 0;
  }

  async friendship(low: string, high: string) {
    const r = await this.row<FriendSql>(
      'SELECT * FROM friendships WHERE low_id = ? AND high_id = ?',
      low,
      high,
    );
    return r ? friend(r) : null;
  }
  async putFriendship(row: FriendRow) {
    await this.exec(
      `INSERT INTO friendships (low_id, high_id, requested_by, created_at, accepted_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (low_id, high_id) DO UPDATE SET accepted_at = excluded.accepted_at`,
      row.low,
      row.high,
      row.requestedBy,
      row.createdAt,
      row.acceptedAt,
    );
  }
  async deleteFriendship(low: string, high: string) {
    return (
      (await this.exec(
        'DELETE FROM friendships WHERE low_id = ? AND high_id = ?',
        low,
        high,
      )) > 0
    );
  }
  async friendshipsOf(playerId: string) {
    return (
      await this.rows<FriendSql>(
        'SELECT * FROM friendships WHERE low_id = ? OR high_id = ?',
        playerId,
        playerId,
      )
    ).map(friend);
  }

  async insertClan(row: ClanRow, leader: MembershipRow) {
    try {
      await this.db.batch([
        this.db
          .prepare(
            `INSERT INTO clans (id, tag, tag_key, name, motto, venue_id, recruiting, created_by, created_at, disbanded_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            row.id,
            row.tag,
            row.tagKey,
            row.name,
            row.motto,
            row.venueId,
            row.recruiting ? 1 : 0,
            row.createdBy,
            row.createdAt,
            row.disbandedAt,
          ),
        this.db
          .prepare(
            'INSERT INTO clan_members (clan_id, player_id, role, joined_at, left_at) VALUES (?, ?, ?, ?, ?)',
          )
          .bind(
            leader.clanId,
            leader.playerId,
            leader.role,
            leader.joinedAt,
            leader.leftAt,
          ),
      ]);
      return 'ok' as const;
    } catch (error) {
      const unique = uniqueFailure(error);
      if (!unique) throw error;
      return unique.includes('clan_members')
        ? ('in-clan' as const)
        : ('tag-taken' as const);
    }
  }
  async clanById(id: string) {
    const r = await this.row<ClanSql>('SELECT * FROM clans WHERE id = ?', id);
    return r ? clan(r) : null;
  }
  async clanByTagKey(tagKey: string) {
    const r = await this.row<ClanSql>(
      'SELECT * FROM clans WHERE tag_key = ? AND disbanded_at IS NULL',
      tagKey,
    );
    return r ? clan(r) : null;
  }
  async updateClan(
    id: string,
    change: { readonly motto?: string; readonly recruiting?: boolean },
  ) {
    if (change.motto !== undefined) {
      await this.exec(
        'UPDATE clans SET motto = ? WHERE id = ?',
        change.motto,
        id,
      );
    }
    if (change.recruiting !== undefined) {
      await this.exec(
        'UPDATE clans SET recruiting = ? WHERE id = ?',
        change.recruiting ? 1 : 0,
        id,
      );
    }
  }
  async listClans(recruitingOnly: boolean, limit: number) {
    return (
      await this.rows<ClanSql>(
        `SELECT * FROM clans WHERE disbanded_at IS NULL ${recruitingOnly ? 'AND recruiting = 1' : ''}
         ORDER BY created_at LIMIT ?`,
        limit,
      )
    ).map(clan);
  }
  async disbandClan(id: string, at: string) {
    await this.exec(
      'UPDATE clans SET disbanded_at = ?, recruiting = 0 WHERE id = ?',
      at,
      id,
    );
  }

  async membershipOf(playerId: string) {
    const r = await this.row<MemberSql>(
      'SELECT * FROM clan_members WHERE player_id = ? AND left_at IS NULL',
      playerId,
    );
    return r ? member(r) : null;
  }
  async membersOf(clanId: string) {
    return (
      await this.rows<MemberSql>(
        'SELECT * FROM clan_members WHERE clan_id = ? AND left_at IS NULL ORDER BY joined_at',
        clanId,
      )
    ).map(member);
  }
  async stintsOf(playerId: string) {
    const rows = await this.rows<MemberSql & { c_json: string }>(
      `SELECT m.*, json_object('id', c.id, 'tag', c.tag, 'tag_key', c.tag_key, 'name', c.name,
              'motto', c.motto, 'venue_id', c.venue_id, 'recruiting', c.recruiting,
              'created_by', c.created_by, 'created_at', c.created_at,
              'disbanded_at', c.disbanded_at) AS c_json
       FROM clan_members m JOIN clans c ON c.id = m.clan_id
       WHERE m.player_id = ? ORDER BY m.joined_at`,
      playerId,
    );
    return rows.map((r) => ({
      stint: member(r),
      clan: clan(JSON.parse(r.c_json) as ClanSql),
    }));
  }
  async addMember(row: MembershipRow) {
    try {
      await this.exec(
        'INSERT INTO clan_members (clan_id, player_id, role, joined_at, left_at) VALUES (?, ?, ?, ?, ?)',
        row.clanId,
        row.playerId,
        row.role,
        row.joinedAt,
        row.leftAt,
      );
      return 'ok' as const;
    } catch (error) {
      if (uniqueFailure(error)) return 'conflict' as const;
      throw error;
    }
  }
  async setRole(clanId: string, playerId: string, role: ClanRole) {
    await this.exec(
      'UPDATE clan_members SET role = ? WHERE clan_id = ? AND player_id = ? AND left_at IS NULL',
      role,
      clanId,
      playerId,
    );
  }
  async endMembership(clanId: string, playerId: string, at: string) {
    return (
      (await this.exec(
        'UPDATE clan_members SET left_at = ? WHERE clan_id = ? AND player_id = ? AND left_at IS NULL',
        at,
        clanId,
        playerId,
      )) > 0
    );
  }
  async clanPoints(clanIds: readonly string[], since: string | null) {
    const points = new Map<string, number>(clanIds.map((id) => [id, 0]));
    for (let i = 0; i < clanIds.length; i += CHUNK) {
      const ids = clanIds.slice(i, i + CHUNK);
      const rows = await this.rows<{ clan_id: string; points: number }>(
        `SELECT cm.clan_id AS clan_id, COALESCE(SUM(p.score), 0) AS points
         FROM clan_members cm
         JOIN match_players p ON p.wearer_kind = 'player' AND p.wearer_id = cm.player_id
         JOIN matches m ON m.id = p.match_id
           AND m.started_at >= cm.joined_at
           AND (cm.left_at IS NULL OR m.started_at < cm.left_at)
         WHERE cm.clan_id IN (${ids.map(() => '?').join(', ')})
           ${since ? 'AND m.started_at >= ?' : ''}
         GROUP BY cm.clan_id`,
        ...ids,
        ...(since ? [since] : []),
      );
      for (const r of rows) points.set(r.clan_id, r.points);
    }
    return points;
  }

  async insertClanRequest(row: ClanRequestRow) {
    await this.exec(
      `INSERT INTO clan_requests (id, clan_id, player_id, kind, created_by, created_at, decided_at, decision)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      row.id,
      row.clanId,
      row.playerId,
      row.kind,
      row.createdBy,
      row.createdAt,
      row.decidedAt,
      row.decision,
    );
  }
  async clanRequestById(id: string) {
    const r = await this.row<RequestSql>(
      'SELECT * FROM clan_requests WHERE id = ?',
      id,
    );
    return r ? request(r) : null;
  }
  async openClanRequest(clanId: string, playerId: string) {
    const r = await this.row<RequestSql>(
      'SELECT * FROM clan_requests WHERE clan_id = ? AND player_id = ? AND decision IS NULL',
      clanId,
      playerId,
    );
    return r ? request(r) : null;
  }
  async openRequestsOfClan(clanId: string) {
    return (
      await this.rows<RequestSql>(
        'SELECT * FROM clan_requests WHERE clan_id = ? AND decision IS NULL ORDER BY created_at',
        clanId,
      )
    ).map(request);
  }
  async openRequestsOfPlayer(playerId: string) {
    return (
      await this.rows<RequestSql>(
        'SELECT * FROM clan_requests WHERE player_id = ? AND decision IS NULL ORDER BY created_at',
        playerId,
      )
    ).map(request);
  }
  async decideClanRequest(id: string, decision: ClanDecision, at: string) {
    return (
      (await this.exec(
        'UPDATE clan_requests SET decision = ?, decided_at = ? WHERE id = ? AND decision IS NULL',
        decision,
        at,
        id,
      )) > 0
    );
  }
  async closeRequestsOf(playerId: string, at: string) {
    await this.exec(
      "UPDATE clan_requests SET decision = 'cancelled', decided_at = ? WHERE player_id = ? AND decision IS NULL",
      at,
      playerId,
    );
  }

  async insertMessage(row: MessageRow) {
    await this.exec(
      'INSERT INTO clan_messages (id, clan_id, player_id, text, created_at, hidden_at) VALUES (?, ?, ?, ?, ?, ?)',
      row.id,
      row.clanId,
      row.playerId,
      row.text,
      row.createdAt,
      row.hiddenAt,
    );
  }
  async messageById(id: string) {
    const r = await this.row<MessageSql>(
      'SELECT * FROM clan_messages WHERE id = ?',
      id,
    );
    return r ? message(r) : null;
  }
  async messagesOf(clanId: string, after: string | null, limit: number) {
    const rows = await this.rows<MessageSql>(
      `SELECT * FROM clan_messages WHERE clan_id = ? AND hidden_at IS NULL ${after ? 'AND created_at > ?' : ''}
       ORDER BY created_at DESC, id DESC LIMIT ?`,
      clanId,
      ...(after ? [after] : []),
      limit,
    );
    return rows.reverse().map(message);
  }
  async countMessagesSince(playerId: string, since: string) {
    const r = await this.row<{ n: number }>(
      'SELECT COUNT(*) AS n FROM clan_messages WHERE player_id = ? AND created_at >= ?',
      playerId,
      since,
    );
    return r?.n ?? 0;
  }
  async reportMessage(row: ReportRow) {
    await this.exec(
      'INSERT OR IGNORE INTO message_reports (message_id, player_id, reason, created_at) VALUES (?, ?, ?, ?)',
      row.messageId,
      row.playerId,
      row.reason,
      row.createdAt,
    );
    const r = await this.row<{ n: number }>(
      'SELECT COUNT(*) AS n FROM message_reports WHERE message_id = ?',
      row.messageId,
    );
    return r?.n ?? 0;
  }
  async hideMessage(id: string, at: string) {
    await this.exec(
      'UPDATE clan_messages SET hidden_at = ? WHERE id = ? AND hidden_at IS NULL',
      at,
      id,
    );
  }

  async insertMeeting(row: MeetingRow) {
    await this.exec(
      `INSERT INTO clan_meetings (id, clan_id, title, agenda, starts_at, duration_min, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      row.id,
      row.clanId,
      row.title,
      row.agenda,
      row.startsAt,
      row.durationMin,
      row.createdBy,
      row.createdAt,
    );
  }
  async meetingById(id: string) {
    const r = await this.row<MeetingSql>(
      'SELECT * FROM clan_meetings WHERE id = ?',
      id,
    );
    return r ? meeting(r) : null;
  }
  async meetingsOf(clanId: string, from: string) {
    return (
      await this.rows<MeetingSql>(
        'SELECT * FROM clan_meetings WHERE clan_id = ? AND starts_at >= ? ORDER BY starts_at',
        clanId,
        from,
      )
    ).map(meeting);
  }
  async setRsvp(row: RsvpRow) {
    await this.exec(
      `INSERT INTO meeting_rsvps (meeting_id, player_id, answer, at) VALUES (?, ?, ?, ?)
       ON CONFLICT (meeting_id, player_id) DO UPDATE SET answer = excluded.answer, at = excluded.at`,
      row.meetingId,
      row.playerId,
      row.answer,
      row.at,
    );
  }
  async rsvpsOf(meetingId: string) {
    return (
      await this.rows<RsvpSql>(
        'SELECT * FROM meeting_rsvps WHERE meeting_id = ?',
        meetingId,
      )
    ).map((r) => ({
      meetingId: r.meeting_id,
      playerId: r.player_id,
      answer: r.answer,
      at: r.at,
    }));
  }
}
