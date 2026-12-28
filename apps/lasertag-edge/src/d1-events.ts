import { type Lang, storedPlan } from '@ah/products/lasertag/domain';
import type {
  ArenaRow,
  Audience,
  EventChange,
  EventLine,
  EventRepository,
  EventRow,
  NewsRow,
  PhoneRow,
} from '@ah/products/lasertag/server';
import { D1BookingStore } from './d1-booking';

interface ArenaSql {
  id: string;
  venue_id: string;
  plan: string;
  updated_at: string;
  updated_by: string;
}
interface EventSql {
  id: string;
  venue_id: string;
  kind: EventRow['kind'];
  title: string;
  place: string;
  map_url: string | null;
  start: string;
  ends: string;
  places: number;
  price: number | null;
  theme: EventRow['theme'];
  note: string;
  status: EventRow['status'];
  created_by: string;
  created_at: string;
  going: number;
  drawn: number;
}
interface NewsSql {
  id: string;
  event_id: string;
  kind: NewsRow['kind'];
  text: string;
  at: string;
  sent_by: string;
  people: number;
  last_phone: string;
  phones: number;
  missed: number;
  done: number;
}
interface PhoneSql {
  endpoint: string;
  player_id: string;
  p256dh: string;
  auth: string;
  at: string;
  language: Lang;
}

/** An event without its tournament, which can be long, but with the counts. */
const EVENT_COLUMNS = `e.id, e.venue_id, e.kind, e.title, e.place, e.map_url, e.start, e.ends,
  e.places, e.price, e.theme, e.note, e.status, e.created_by, e.created_at,
  e.tournament IS NOT NULL AS drawn,
  (SELECT COUNT(*) FROM event_going g WHERE g.event_id = e.id) AS going`;

/** A random UUID, version 4, made by SQLite: one per inbox line. */
const NEW_ID = `lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
  substr(hex(randomblob(2)), 2) || '-8' || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))`;

const event = (r: EventSql): EventLine => ({
  id: r.id,
  venueId: r.venue_id,
  kind: r.kind,
  title: r.title,
  place: r.place,
  mapUrl: r.map_url,
  start: r.start,
  end: r.ends,
  places: r.places,
  price: r.price,
  theme: r.theme,
  note: r.note,
  status: r.status,
  createdBy: r.created_by,
  createdAt: r.created_at,
  going: r.going,
  drawn: r.drawn === 1,
});
const news = (r: NewsSql): NewsRow => ({
  id: r.id,
  eventId: r.event_id,
  kind: r.kind,
  text: r.text,
  at: r.at,
  by: r.sent_by,
  people: r.people,
  after: r.last_phone,
  phones: r.phones,
  missed: r.missed,
  done: r.done === 1,
});

/** The table of an audience, and the id its players hang on. */
const audienceOf = (a: Audience) =>
  a.kind === 'followers'
    ? { table: 'venue_followers', column: 'venue_id', id: a.venueId }
    : { table: 'event_going', column: 'event_id', id: a.eventId };

const isUnique = (error: unknown) =>
  error instanceof Error && /UNIQUE constraint failed/i.test(error.message);

/** The removable arena's tables (migration 0009); the full store extends this. */
export class D1EventStore
  extends D1BookingStore
  implements Omit<EventRepository, 'setMapPlan'>
{
  async arenasOf(venueId: string) {
    const rows = await this.rows<ArenaSql>(
      'SELECT * FROM arena_plans WHERE venue_id = ? ORDER BY updated_at DESC, id',
      venueId,
    );
    return rows.flatMap((r): ArenaRow[] => {
      const plan = storedPlan(r.plan);
      return plan
        ? [
            {
              id: r.id,
              venueId: r.venue_id,
              plan,
              updatedAt: r.updated_at,
              updatedBy: r.updated_by,
            },
          ]
        : [];
    });
  }
  async saveArena(row: ArenaRow) {
    await this.exec(
      `INSERT INTO arena_plans (id, venue_id, plan, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET plan = excluded.plan, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      row.id,
      row.venueId,
      JSON.stringify(row.plan),
      row.updatedAt,
      row.updatedBy,
    );
  }
  async deleteArena(venueId: string, id: string) {
    return (
      (await this.exec(
        'DELETE FROM arena_plans WHERE venue_id = ? AND id = ?',
        venueId,
        id,
      )) > 0
    );
  }

  async launchOf(venueId: string) {
    const r = await this.row<{
      features: string | null;
      theme: string | null;
    }>('SELECT features, theme FROM venue_launch WHERE venue_id = ?', venueId);
    return { features: r?.features ?? null, theme: r?.theme ?? null };
  }
  async saveLaunch(venueId: string, features: string | null) {
    await this.exec(
      `INSERT INTO venue_launch (venue_id, features) VALUES (?, ?)
       ON CONFLICT (venue_id) DO UPDATE SET features = excluded.features`,
      venueId,
      features,
    );
  }
  async saveTheme(venueId: string, theme: string | null) {
    await this.exec(
      `INSERT INTO venue_launch (venue_id, theme) VALUES (?, ?)
       ON CONFLICT (venue_id) DO UPDATE SET theme = excluded.theme`,
      venueId,
      theme,
    );
  }

  async insertEvent(e: EventRow) {
    await this.exec(
      `INSERT INTO events (id, venue_id, kind, title, place, map_url, start, ends, places, price, theme, note, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      e.id,
      e.venueId,
      e.kind,
      e.title,
      e.place,
      e.mapUrl,
      e.start,
      e.end,
      e.places,
      e.price,
      e.theme,
      e.note,
      e.status,
      e.createdBy,
      e.createdAt,
    );
  }
  async changeEvent(id: string, e: EventChange) {
    await this.exec(
      `UPDATE events SET kind = ?, title = ?, place = ?, map_url = ?, start = ?, ends = ?,
       places = ?, price = ?, theme = ?, note = ? WHERE id = ?`,
      e.kind,
      e.title,
      e.place,
      e.mapUrl,
      e.start,
      e.end,
      e.places,
      e.price,
      e.theme,
      e.note,
      id,
    );
  }
  async setEventStatus(
    id: string,
    from: EventRow['status'],
    to: EventRow['status'],
  ) {
    return (
      (await this.exec(
        'UPDATE events SET status = ? WHERE id = ? AND status = ?',
        to,
        id,
        from,
      )) > 0
    );
  }
  async deleteDraft(id: string) {
    return (
      (await this.exec(
        "DELETE FROM events WHERE id = ? AND status = 'draft'",
        id,
      )) > 0
    );
  }
  async eventById(id: string) {
    const r = await this.row<EventSql>(
      `SELECT ${EVENT_COLUMNS} FROM events e WHERE e.id = ?`,
      id,
    );
    return r ? event(r) : null;
  }
  async eventsOf(venueId: string, since: string) {
    return (
      await this.rows<EventSql>(
        `SELECT ${EVENT_COLUMNS} FROM events e WHERE e.venue_id = ? AND e.ends > ? ORDER BY e.start, e.id`,
        venueId,
        since,
      )
    ).map(event);
  }
  async tournamentOf(eventId: string) {
    const r = await this.row<{
      tournament: string | null;
      tournament_rev: number;
    }>('SELECT tournament, tournament_rev FROM events WHERE id = ?', eventId);
    return { json: r?.tournament ?? null, rev: r?.tournament_rev ?? 0 };
  }
  async saveTournament(eventId: string, json: string | null, rev: number) {
    return (
      (await this.exec(
        'UPDATE events SET tournament = ?, tournament_rev = tournament_rev + 1 WHERE id = ? AND tournament_rev = ?',
        json,
        eventId,
        rev,
      )) > 0
    );
  }

  async goingOf(playerId: string, venueId: string) {
    return (
      await this.rows<{ event_id: string }>(
        `SELECT g.event_id FROM event_going g JOIN events e ON e.id = g.event_id
         WHERE g.player_id = ? AND e.venue_id = ? ORDER BY g.event_id`,
        playerId,
        venueId,
      )
    ).map((r) => r.event_id);
  }
  async addGoing(
    eventId: string,
    playerId: string,
    at: string,
    places: number,
  ) {
    // Counted and written in one statement: two phones can't both take
    // the last place.
    const added = await this.exec(
      `INSERT INTO event_going (event_id, player_id, at)
       SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM event_going WHERE event_id = ?) < ?
       ON CONFLICT (event_id, player_id) DO NOTHING`,
      eventId,
      playerId,
      at,
      eventId,
      places,
    );
    if (added > 0) return true;
    const already = await this.row(
      'SELECT 1 AS yes FROM event_going WHERE event_id = ? AND player_id = ?',
      eventId,
      playerId,
    );
    return already !== null;
  }
  async removeGoing(eventId: string, playerId: string) {
    await this.exec(
      'DELETE FROM event_going WHERE event_id = ? AND player_id = ?',
      eventId,
      playerId,
    );
  }
  async isFollowing(venueId: string, playerId: string) {
    const r = await this.row(
      'SELECT 1 AS yes FROM venue_followers WHERE venue_id = ? AND player_id = ?',
      venueId,
      playerId,
    );
    return r !== null;
  }
  async setFollowing(venueId: string, playerId: string, at: string | null) {
    if (at === null) {
      await this.exec(
        'DELETE FROM venue_followers WHERE venue_id = ? AND player_id = ?',
        venueId,
        playerId,
      );
      return;
    }
    await this.exec(
      `INSERT INTO venue_followers (venue_id, player_id, at) VALUES (?, ?, ?)
       ON CONFLICT (venue_id, player_id) DO NOTHING`,
      venueId,
      playerId,
      at,
    );
  }
  async reach(venueId: string) {
    const r = await this.row<{ followers: number; phones: number }>(
      `SELECT (SELECT COUNT(*) FROM venue_followers WHERE venue_id = ?1) AS followers,
        (SELECT COUNT(*) FROM phones p JOIN venue_followers f ON f.player_id = p.player_id
         WHERE f.venue_id = ?1) AS phones`,
      venueId,
    );
    return { followers: r?.followers ?? 0, phones: r?.phones ?? 0 };
  }

  async insertNews(
    n: Pick<NewsRow, 'id' | 'eventId' | 'kind' | 'text' | 'at' | 'by'>,
    audience: Audience,
    notice: {
      readonly kind: string;
      readonly data: Readonly<Record<string, string>>;
    },
  ) {
    const { table, column, id } = audienceOf(audience);
    try {
      // The inbox lines are copied from the audience inside the database:
      // one statement, however many people.
      await this.db.batch([
        this.db
          .prepare(
            `INSERT INTO event_news (id, event_id, kind, text, at, sent_by, people)
             VALUES (?, ?, ?, ?, ?, ?, (SELECT COUNT(*) FROM ${table} WHERE ${column} = ?))`,
          )
          .bind(n.id, n.eventId, n.kind, n.text, n.at, n.by, id),
        this.db
          .prepare(
            `INSERT INTO notices (id, player_id, kind, data, created_at, read_at)
             SELECT ${NEW_ID}, player_id, ?, ?, ?, NULL FROM ${table} WHERE ${column} = ?`,
          )
          .bind(notice.kind, JSON.stringify(notice.data), n.at, id),
      ]);
      return true;
    } catch (error) {
      if (isUnique(error)) return false;
      throw error;
    }
  }
  async newsById(id: string) {
    const r = await this.row<NewsSql>(
      'SELECT * FROM event_news WHERE id = ?',
      id,
    );
    return r ? news(r) : null;
  }
  async newsOf(venueId: string, since: string) {
    return (
      await this.rows<NewsSql>(
        `SELECT n.* FROM event_news n JOIN events e ON e.id = n.event_id
         WHERE e.venue_id = ? AND e.ends > ? ORDER BY n.at, n.id`,
        venueId,
        since,
      )
    ).map(news);
  }
  async phonesFor(audience: Audience, after: string, limit: number) {
    const { table, column, id } = audienceOf(audience);
    return (
      await this.rows<PhoneSql>(
        `SELECT p.*, pl.language FROM phones p
         JOIN players pl ON pl.id = p.player_id
         JOIN ${table} a ON a.player_id = p.player_id AND a.${column} = ?
         WHERE p.endpoint > ? ORDER BY p.endpoint LIMIT ?`,
        id,
        after,
        limit,
      )
    ).map((r) => ({
      endpoint: r.endpoint,
      playerId: r.player_id,
      p256dh: r.p256dh,
      auth: r.auth,
      at: r.at,
      language: r.language,
    }));
  }
  async claimNews(id: string, from: string, to: string, done: boolean) {
    return (
      (await this.exec(
        'UPDATE event_news SET last_phone = ?, done = ? WHERE id = ? AND last_phone = ? AND done = 0',
        to,
        done ? 1 : 0,
        id,
        from,
      )) > 0
    );
  }
  async countNews(id: string, phones: number, missed: number) {
    await this.exec(
      'UPDATE event_news SET phones = phones + ?, missed = missed + ? WHERE id = ?',
      phones,
      missed,
      id,
    );
  }

  async savePhone(p: PhoneRow, most: number) {
    await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO phones (endpoint, player_id, p256dh, auth, at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (endpoint) DO UPDATE SET player_id = excluded.player_id,
           p256dh = excluded.p256dh, auth = excluded.auth, at = excluded.at`,
        )
        .bind(p.endpoint, p.playerId, p.p256dh, p.auth, p.at),
      this.db
        .prepare(
          `DELETE FROM phones WHERE player_id = ?1 AND endpoint NOT IN
           (SELECT endpoint FROM phones WHERE player_id = ?1 ORDER BY at DESC, endpoint LIMIT ?2)`,
        )
        .bind(p.playerId, most),
    ]);
  }
  async deletePhones(endpoints: readonly string[], playerId?: string) {
    if (endpoints.length === 0) return;
    await this.db.batch(
      endpoints.map((endpoint) =>
        playerId
          ? this.db
              .prepare(
                'DELETE FROM phones WHERE endpoint = ? AND player_id = ?',
              )
              .bind(endpoint, playerId)
          : this.db
              .prepare('DELETE FROM phones WHERE endpoint = ?')
              .bind(endpoint),
      ),
    );
  }
}
