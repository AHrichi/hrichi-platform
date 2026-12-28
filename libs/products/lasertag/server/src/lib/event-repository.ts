import type {
  ArenaPlan,
  ArenaThemeId,
  EventKind,
  EventNoticeKind,
  EventStatus,
  Lang,
  NewsKind,
} from '@ah/products/lasertag/domain';

/** The removable arena as the service sees it (ADR-0070). */
export interface ArenaRow {
  readonly id: string;
  readonly venueId: string;
  readonly plan: ArenaPlan;
  readonly updatedAt: string;
  readonly updatedBy: string;
}

export interface EventRow {
  readonly id: string;
  readonly venueId: string;
  readonly kind: EventKind;
  readonly title: string;
  readonly place: string;
  readonly mapUrl: string | null;
  readonly start: string;
  readonly end: string;
  readonly places: number;
  readonly price: number | null;
  readonly theme: ArenaThemeId | null;
  readonly note: string;
  readonly status: EventStatus;
  readonly createdBy: string;
  readonly createdAt: string;
}
/** With what the store works out: who is coming, whether teams are drawn. */
export interface EventLine extends EventRow {
  readonly going: number;
  readonly drawn: boolean;
}
export type EventChange = Pick<
  EventRow,
  | 'kind'
  | 'title'
  | 'place'
  | 'mapUrl'
  | 'start'
  | 'end'
  | 'places'
  | 'price'
  | 'theme'
  | 'note'
>;

/** Who a piece of news is for. */
export type Audience =
  | { readonly kind: 'followers'; readonly venueId: string }
  | { readonly kind: 'going'; readonly eventId: string };

export interface NewsRow {
  readonly id: string;
  readonly eventId: string;
  readonly kind: NewsKind;
  readonly text: string;
  readonly at: string;
  readonly by: string;
  readonly people: number;
  /** The last phone tried, in the order of their addresses. */
  readonly after: string;
  readonly phones: number;
  readonly missed: number;
  readonly done: boolean;
}

export interface PhoneRow {
  readonly endpoint: string;
  readonly playerId: string;
  readonly p256dh: string;
  readonly auth: string;
  readonly at: string;
}

export interface EventRepository {
  /** A venue's drawings, the latest change first. */
  arenasOf(venueId: string): Promise<readonly ArenaRow[]>;
  /** Adds a drawing, or saves over the one with this id. */
  saveArena(row: ArenaRow): Promise<void>;
  deleteArena(venueId: string, id: string): Promise<boolean>;
  /** Sets a map up to a drawing, its size too; null: a plain room again. */
  setMapPlan(mapId: string, plan: ArenaPlan | null): Promise<void>;

  /** What is open (JSON) and what the arena wears; nulls until chosen. */
  launchOf(venueId: string): Promise<{
    readonly features: string | null;
    readonly theme: string | null;
  }>;
  saveLaunch(venueId: string, features: string | null): Promise<void>;
  saveTheme(venueId: string, theme: string | null): Promise<void>;

  insertEvent(row: EventRow): Promise<void>;
  changeEvent(id: string, change: EventChange): Promise<void>;
  /** False when the event wasn't `from` any more. */
  setEventStatus(
    id: string,
    from: EventStatus,
    to: EventStatus,
  ): Promise<boolean>;
  /** Removes a draft; false when it isn't one. */
  deleteDraft(id: string): Promise<boolean>;
  eventById(id: string): Promise<EventLine | null>;
  /** Events that end after `since`, the soonest first. */
  eventsOf(venueId: string, since: string): Promise<readonly EventLine[]>;
  tournamentOf(eventId: string): Promise<{
    readonly json: string | null;
    readonly rev: number;
  }>;
  /** False when someone saved another one since `rev`. */
  saveTournament(
    eventId: string,
    json: string | null,
    rev: number,
  ): Promise<boolean>;

  /** The player's events at the venue, by id. */
  goingOf(playerId: string, venueId: string): Promise<readonly string[]>;
  /** Takes a place; false when none is left. Again changes nothing. */
  addGoing(
    eventId: string,
    playerId: string,
    at: string,
    places: number,
  ): Promise<boolean>;
  removeGoing(eventId: string, playerId: string): Promise<void>;
  isFollowing(venueId: string, playerId: string): Promise<boolean>;
  /** `at` null stops following. */
  setFollowing(
    venueId: string,
    playerId: string,
    at: string | null,
  ): Promise<void>;
  /** Players who follow, and how many phones they turned on. */
  reach(venueId: string): Promise<{
    readonly followers: number;
    readonly phones: number;
  }>;

  /**
   * One piece of news, with a line in the inbox of everyone it is for, all
   * or nothing. False when the event was already announced.
   */
  insertNews(
    news: Pick<NewsRow, 'id' | 'eventId' | 'kind' | 'text' | 'at' | 'by'>,
    audience: Audience,
    notice: {
      readonly kind: EventNoticeKind;
      readonly data: Readonly<Record<string, string>>;
    },
  ): Promise<boolean>;
  newsById(id: string): Promise<NewsRow | null>;
  /** News of the events that end after `since`, the oldest first. */
  newsOf(venueId: string, since: string): Promise<readonly NewsRow[]>;
  /** The next phones to try, in the order of their addresses. */
  phonesFor(
    audience: Audience,
    after: string,
    limit: number,
  ): Promise<readonly (PhoneRow & { readonly language: Lang })[]>;
  /** Moves the news on before sending; false when someone else just did. */
  claimNews(
    id: string,
    from: string,
    to: string,
    done: boolean,
  ): Promise<boolean>;
  countNews(id: string, phones: number, missed: number): Promise<void>;

  /** Keeps the phone, for this player from now on; the last few of theirs. */
  savePhone(row: PhoneRow, most: number): Promise<void>;
  /** Forgets phones; only this player's when one is named. */
  deletePhones(endpoints: readonly string[], playerId?: string): Promise<void>;
}
