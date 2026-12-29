import { type Lang, newId } from '@ah/products/lasertag/domain';
import type { NoticeRow } from './booking-repository';
import type {
  ArenaRow,
  Audience,
  EventChange,
  EventLine,
  EventRepository,
  EventRow,
  NewsRow,
  PhoneRow,
} from './event-repository';

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The removable arena's rows in memory; the full store extends this. */
export abstract class MemoryEventStore implements Omit<
  EventRepository,
  'setMapPlan'
> {
  private readonly arenas = new Map<string, ArenaRow>();
  private readonly launches = new Map<
    string,
    { features: string | null; theme: string | null }
  >();
  private readonly events = new Map<string, EventRow>();
  private readonly tournaments = new Map<
    string,
    { json: string | null; rev: number }
  >();
  /** `event:player` and `venue:player`, with when. */
  private readonly going = new Map<string, string>();
  private readonly following = new Map<string, string>();
  private readonly news = new Map<string, NewsRow>();
  private readonly phones = new Map<string, PhoneRow>();

  protected abstract languageOf(playerId: string): Lang;
  abstract insertNotices(rows: readonly NoticeRow[]): Promise<void>;

  protected eventCount(venueId: string): number {
    return [...this.events.values()].filter((e) => e.venueId === venueId)
      .length;
  }
  protected phoneCount(): number {
    return this.phones.size;
  }

  async arenasOf(venueId: string) {
    return [...this.arenas.values()]
      .filter((a) => a.venueId === venueId)
      .sort((a, b) => byText(b.updatedAt, a.updatedAt) || byText(a.id, b.id));
  }
  async saveArena(row: ArenaRow) {
    this.arenas.set(row.id, row);
  }
  async deleteArena(venueId: string, id: string) {
    if (this.arenas.get(id)?.venueId !== venueId) return false;
    return this.arenas.delete(id);
  }

  async launchOf(venueId: string) {
    return this.launches.get(venueId) ?? { features: null, theme: null };
  }
  async saveLaunch(venueId: string, features: string | null) {
    this.launches.set(venueId, { ...(await this.launchOf(venueId)), features });
  }
  async saveTheme(venueId: string, theme: string | null) {
    this.launches.set(venueId, { ...(await this.launchOf(venueId)), theme });
  }

  private line(row: EventRow): EventLine {
    return {
      ...row,
      going: this.playersIn(this.going, row.id).length,
      drawn: Boolean(this.tournaments.get(row.id)?.json),
    };
  }
  private playersIn(of: ReadonlyMap<string, string>, id: string): string[] {
    const start = `${id}:`;
    return [...of.keys()]
      .filter((key) => key.startsWith(start))
      .map((key) => key.slice(start.length));
  }

  async insertEvent(row: EventRow) {
    this.events.set(row.id, row);
  }
  async changeEvent(id: string, change: EventChange) {
    const row = this.events.get(id);
    if (row) this.events.set(id, { ...row, ...change });
  }
  async setEventStatus(
    id: string,
    from: EventRow['status'],
    to: EventRow['status'],
  ) {
    const row = this.events.get(id);
    if (row?.status !== from) return false;
    this.events.set(id, { ...row, status: to });
    return true;
  }
  async deleteDraft(id: string) {
    if (this.events.get(id)?.status !== 'draft') return false;
    this.tournaments.delete(id);
    return this.events.delete(id);
  }
  async eventById(id: string) {
    const row = this.events.get(id);
    return row ? this.line(row) : null;
  }
  async eventsOf(venueId: string, since: string) {
    return [...this.events.values()]
      .filter((e) => e.venueId === venueId && e.end > since)
      .sort((a, b) => byText(a.start, b.start) || byText(a.id, b.id))
      .map((e) => this.line(e));
  }
  async tournamentOf(eventId: string) {
    return this.tournaments.get(eventId) ?? { json: null, rev: 0 };
  }
  async saveTournament(eventId: string, json: string | null, rev: number) {
    if ((await this.tournamentOf(eventId)).rev !== rev) return false;
    this.tournaments.set(eventId, { json, rev: rev + 1 });
    return true;
  }

  async goingOf(playerId: string, venueId: string) {
    return [...this.events.values()]
      .filter(
        (e) => e.venueId === venueId && this.going.has(`${e.id}:${playerId}`),
      )
      .map((e) => e.id)
      .sort(byText);
  }
  async addGoing(
    eventId: string,
    playerId: string,
    at: string,
    places: number,
  ) {
    const key = `${eventId}:${playerId}`;
    if (this.going.has(key)) return true;
    if (this.playersIn(this.going, eventId).length >= places) return false;
    this.going.set(key, at);
    return true;
  }
  async removeGoing(eventId: string, playerId: string) {
    this.going.delete(`${eventId}:${playerId}`);
  }
  async isFollowing(venueId: string, playerId: string) {
    return this.following.has(`${venueId}:${playerId}`);
  }
  async setFollowing(venueId: string, playerId: string, at: string | null) {
    const key = `${venueId}:${playerId}`;
    if (at) this.following.set(key, at);
    else this.following.delete(key);
  }
  async reach(venueId: string) {
    const followers = this.playersIn(this.following, venueId);
    return {
      followers: followers.length,
      phones: [...this.phones.values()].filter((p) =>
        followers.includes(p.playerId),
      ).length,
    };
  }

  private playersOf(audience: Audience): string[] {
    return audience.kind === 'followers'
      ? this.playersIn(this.following, audience.venueId)
      : this.playersIn(this.going, audience.eventId);
  }
  async insertNews(
    news: Pick<NewsRow, 'id' | 'eventId' | 'kind' | 'text' | 'at' | 'by'>,
    audience: Audience,
    notice: Pick<NoticeRow, 'kind' | 'data'>,
  ) {
    const announced = [...this.news.values()].some(
      (n) => n.eventId === news.eventId && n.kind === 'announced',
    );
    if (news.kind === 'announced' && announced) return false;
    const players = this.playersOf(audience);
    this.news.set(news.id, {
      ...news,
      people: players.length,
      after: '',
      phones: 0,
      missed: 0,
      done: false,
    });
    await this.insertNotices(
      players.map((playerId) => ({
        ...notice,
        id: newId(),
        playerId,
        createdAt: news.at,
        readAt: null,
      })),
    );
    return true;
  }
  async newsById(id: string) {
    return this.news.get(id) ?? null;
  }
  async newsOf(venueId: string, since: string) {
    const events = new Set(
      (await this.eventsOf(venueId, since)).map((e) => e.id),
    );
    return [...this.news.values()]
      .filter((n) => events.has(n.eventId))
      .sort((a, b) => byText(a.at, b.at) || byText(a.id, b.id));
  }
  async phonesFor(audience: Audience, after: string, limit: number) {
    const players = new Set(this.playersOf(audience));
    return [...this.phones.values()]
      .filter((p) => players.has(p.playerId) && p.endpoint > after)
      .sort((a, b) => byText(a.endpoint, b.endpoint))
      .slice(0, limit)
      .map((p) => ({ ...p, language: this.languageOf(p.playerId) }));
  }
  async claimNews(id: string, from: string, to: string, done: boolean) {
    const row = this.news.get(id);
    if (!row || row.done || row.after !== from) return false;
    this.news.set(id, { ...row, after: to, done });
    return true;
  }
  async countNews(id: string, phones: number, missed: number) {
    const row = this.news.get(id);
    if (row) {
      this.news.set(id, {
        ...row,
        phones: row.phones + phones,
        missed: row.missed + missed,
      });
    }
  }

  async savePhone(row: PhoneRow, most: number) {
    this.phones.set(row.endpoint, row);
    const mine = [...this.phones.values()]
      .filter((p) => p.playerId === row.playerId)
      .sort((a, b) => byText(b.at, a.at) || byText(a.endpoint, b.endpoint));
    for (const old of mine.slice(most)) this.phones.delete(old.endpoint);
  }
  async deletePhones(endpoints: readonly string[], playerId?: string) {
    for (const endpoint of endpoints) {
      if (!playerId || this.phones.get(endpoint)?.playerId === playerId) {
        this.phones.delete(endpoint);
      }
    }
  }

  /** What an erased player leaves here: nothing. */
  protected forgetPlayer(id: string) {
    for (const of of [this.going, this.following]) {
      for (const key of of.keys()) if (key.endsWith(`:${id}`)) of.delete(key);
    }
    for (const p of [...this.phones.values()]) {
      if (p.playerId === id) this.phones.delete(p.endpoint);
    }
  }
}
