import {
  EVENT_LIMITS,
  type EventBody,
  EventBodySchema,
  type EventNoticeKind,
  eventProblem,
  type EventsView,
  type EventView,
  FIRST_VENUE_BOOKING,
  FollowBodySchema,
  isArenaTheme,
  isId,
  localDay,
  moderate,
  newId,
  NewsBodySchema,
  type NewsKind,
  newsMessage,
  type NewsView,
  PHONES_PER_PLAYER,
  PushBodySchema,
  type PushMessage,
  PushOffSchema,
  storedLaunch,
  type TeamEventsView,
  type Venue,
  type VenueNow,
} from '@ah/products/lasertag/domain';
import {
  storedTournament,
  TournamentBodySchema,
  tournamentProblem,
  type TournamentView,
} from '@ah/products/lasertag/domain/tournament';
import { fail, parse } from './errors';
import type {
  Audience,
  EventChange,
  EventLine,
  NewsRow,
  PhoneRow,
} from './event-repository';
import type { PlayerRow } from './repository';
import type { VenueContext, VenueTools } from './venue-tools';

/** Wakes one phone; the Worker has a real one, the demo a pretend one. */
export interface PushSender {
  /** The key a browser needs before it can receive anything. */
  readonly publicKey: string;
  /** Never throws: `gone` is a phone that will never answer again. */
  send(
    phone: PhoneRow,
    message: PushMessage,
    ttlSeconds: number,
  ): Promise<'sent' | 'gone' | 'failed'>;
}

const DAY_MS = 86_400_000;
/** Players see two months back, results too; the team a year and more. */
const PLAYERS_BACK_MS = 60 * DAY_MS;
const TEAM_BACK_MS = 400 * DAY_MS;
/**
 * Phones woken per request: each one is a request of its own and a little
 * cryptography, and a Worker on the free plan has about 10 ms and 50
 * requests. The manager's page asks again until everyone was tried.
 */
export const PHONES_A_CALL = 8;
/** How long a push service keeps news for a phone that is off. */
const NEWS_LASTS_S = 2 * 86_400;

const NOTICE_OF: Readonly<Record<NewsKind, EventNoticeKind>> = {
  announced: 'event-announced',
  message: 'event-message',
  cancelled: 'event-cancelled',
};

interface EventContext extends VenueContext {
  readonly caller: (token: string | null) => Promise<PlayerRow>;
  readonly push: PushSender | null;
}

/**
 * Evenings in the removable arena (ADR-0070). Anyone can read what was
 * announced; a player says they are coming, or asks to hear about the next
 * ones. News goes to their inbox at once, and to the phones they turned on.
 */
export function eventMethods(ctx: EventContext, tools: VenueTools) {
  const { repo, now, caller, staffVenue, push } = ctx;
  const { iso, managerAt, audit } = tools;
  const back = (ms: number) => new Date(now().getTime() - ms).toISOString();

  async function venueOr404(slug: string): Promise<Venue> {
    const venue = await repo.venueBySlug(slug);
    if (!venue) fail('NOT_FOUND', 404, 'No such venue');
    return venue;
  }

  async function eventOr404(id: string): Promise<EventLine> {
    const event = isId(id) ? await repo.eventById(id) : null;
    if (!event) fail('NOT_FOUND', 404, 'No such event');
    return event;
  }

  /** An event someone of its venue's team changes. */
  async function teamEvent(token: string | null, id: string, manager = true) {
    const event = await eventOr404(id);
    const home = await repo.venueById(event.venueId);
    if (!home) fail('NOT_FOUND', 404, 'No such venue');
    const at = await (manager ? managerAt : staffVenue)(token, home.slug);
    return { ...at, event };
  }

  const isPast = (event: EventLine) => Date.parse(event.end) <= now().getTime();
  const eventView = (e: EventLine): EventView => ({
    id: e.id,
    kind: e.kind,
    title: e.title,
    place: e.place,
    mapUrl: e.mapUrl,
    start: e.start,
    end: e.end,
    places: e.places,
    going: e.going,
    price: e.price,
    theme: e.theme,
    note: e.note,
    status: e.status,
    drawn: e.drawn,
  });
  const newsView = (n: NewsRow): NewsView => ({
    id: n.id,
    kind: n.kind,
    text: n.text,
    at: n.at,
    people: n.people,
    phones: n.phones,
    missed: n.missed,
    done: n.done,
  });

  async function playersView(
    venue: Venue,
    player: PlayerRow | null,
  ): Promise<EventsView> {
    const [events, going, following] = await Promise.all([
      repo.eventsOf(venue.id, back(PLAYERS_BACK_MS)),
      player ? repo.goingOf(player.id, venue.id) : [],
      player ? repo.isFollowing(venue.id, player.id) : false,
    ]);
    return {
      events: events.filter((e) => e.status !== 'draft').map(eventView),
      currency: venue.currency,
      mine: player && { going, following },
      pushKey: push?.publicKey ?? null,
    };
  }

  async function teamView(venue: Venue): Promise<TeamEventsView> {
    const since = back(TEAM_BACK_MS);
    const [events, news, reach] = await Promise.all([
      repo.eventsOf(venue.id, since),
      repo.newsOf(venue.id, since),
      repo.reach(venue.id),
    ]);
    return {
      events: events.map((e) => ({
        ...eventView(e),
        news: news.filter((n) => n.eventId === e.id).map(newsView),
      })),
      currency: venue.currency,
      followers: reach.followers,
      phones: reach.phones,
      pushOn: push !== null,
    };
  }

  function changeOf(body: EventBody): EventChange {
    const problem = eventProblem(body, now());
    if (problem) fail('SETTINGS_INVALID', 422, 'Check the date', problem);
    const { hours, ...rest } = body;
    const start = new Date(body.start);
    return {
      ...rest,
      start: start.toISOString(),
      end: new Date(start.getTime() + hours * 3_600_000).toISOString(),
    };
  }

  /** Writes the news down and puts it in the inboxes; phones come after. */
  async function publish(
    event: EventLine,
    kind: NewsKind,
    text: string,
    by: PlayerRow,
  ): Promise<boolean> {
    return repo.insertNews(
      { id: newId(), eventId: event.id, kind, text, at: iso(), by: by.id },
      audienceOf(event, kind),
      {
        kind: NOTICE_OF[kind],
        data: {
          eventId: event.id,
          title: event.title,
          place: event.place,
          start: event.start,
          ...(text ? { text } : {}),
        },
      },
    );
  }
  const audienceOf = (event: EventLine, kind: NewsKind): Audience =>
    kind === 'announced'
      ? { kind: 'followers', venueId: event.venueId }
      : { kind: 'going', eventId: event.id };

  /** News is for adults: a child hears about an evening from a parent. */
  function adult(player: PlayerRow) {
    if (player.minor) {
      fail('GUARDIAN_REQUIRED', 403, 'A parent can follow the events instead');
    }
  }

  return {
    /** What everyone's app asks first: what is open, and what's next. */
    async venueNow(slug: string): Promise<VenueNow> {
      const venue = await venueOr404(slug);
      const [opened, ahead] = await Promise.all([
        repo.launchOf(venue.id),
        repo.eventsOf(venue.id, iso()),
      ]);
      const events = ahead.filter((e) => e.status === 'announced');
      const today = localDay(now(), FIRST_VENUE_BOOKING);
      const dressed = events.find(
        (e) =>
          e.theme !== null &&
          localDay(new Date(e.start), FIRST_VENUE_BOOKING) <= today,
      );
      return {
        launch: storedLaunch(opened.features),
        theme:
          dressed?.theme ?? (isArenaTheme(opened.theme) ? opened.theme : null),
        next: events[0] ? eventView(events[0]) : null,
      };
    },

    /** Signed in or not: a visitor sees the events, not who is coming. */
    async events(token: string | null, slug: string): Promise<EventsView> {
      const venue = await venueOr404(slug);
      return playersView(venue, token ? await caller(token) : null);
    },

    async setGoing(
      token: string | null,
      id: string,
      body: unknown,
    ): Promise<EventsView> {
      const player = await caller(token);
      const { on } = parse(FollowBodySchema, body);
      const event = await eventOr404(id);
      const venue = await repo.venueById(event.venueId);
      if (!venue || event.status === 'draft') {
        fail('NOT_FOUND', 404, 'No such event');
      }
      if (!on) await repo.removeGoing(event.id, player.id);
      else if (event.status !== 'announced' || isPast(event)) {
        fail('BOOKING_REFUSED', 409, 'This event takes nobody any more');
      } else if (
        !(await repo.addGoing(event.id, player.id, iso(), event.places))
      ) {
        fail('BOOKING_REFUSED', 409, 'No place is left', 'full');
      }
      return playersView(venue, player);
    },

    /** Asks to hear about the next events, or stops. */
    async follow(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<EventsView> {
      const player = await caller(token);
      const { on } = parse(FollowBodySchema, body);
      const venue = await venueOr404(slug);
      if (on) adult(player);
      await repo.setFollowing(venue.id, player.id, on ? iso() : null);
      return playersView(venue, player);
    },

    async pushOn(
      token: string | null,
      body: unknown,
    ): Promise<{ readonly on: true }> {
      const player = await caller(token);
      const { endpoint, keys } = parse(PushBodySchema, body);
      adult(player);
      if (!push) fail('UNAVAILABLE', 503, 'News can’t reach phones yet');
      await repo.savePhone(
        { endpoint, playerId: player.id, ...keys, at: iso() },
        PHONES_PER_PLAYER,
      );
      return { on: true };
    },

    async pushOff(
      token: string | null,
      body: unknown,
    ): Promise<{ readonly on: false }> {
      const player = await caller(token);
      const { endpoint } = parse(PushOffSchema, body);
      await repo.deletePhones([endpoint], player.id);
      return { on: false };
    },

    // The team
    async teamEvents(
      token: string | null,
      slug: string,
    ): Promise<TeamEventsView> {
      return teamView((await staffVenue(token, slug)).venue);
    },

    /** A draft: nobody but the team sees it until it is announced. */
    async createEvent(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<TeamEventsView> {
      const { player, venue } = await managerAt(token, slug);
      const change = changeOf(parse(EventBodySchema, body));
      if ((await repo.eventsOf(venue.id, iso())).length >= EVENT_LIMITS.ahead) {
        fail('SETTINGS_INVALID', 409, 'Too many events ahead', 'events-full');
      }
      const id = newId();
      await repo.insertEvent({
        ...change,
        id,
        venueId: venue.id,
        status: 'draft',
        createdBy: player.id,
        createdAt: iso(),
      });
      await audit(venue, player, 'event.create', id);
      return teamView(venue);
    },

    async changeEvent(
      token: string | null,
      id: string,
      body: unknown,
    ): Promise<TeamEventsView> {
      const { player, venue, event } = await teamEvent(token, id);
      const input = parse(EventBodySchema, body);
      if (event.status === 'cancelled' || isPast(event)) {
        fail('SETTINGS_INVALID', 409, 'This event is over', 'event-over');
      }
      const change = changeOf(input);
      if (change.places < event.going) {
        fail(
          'SETTINGS_INVALID',
          409,
          'More people are coming than that',
          'places-taken',
        );
      }
      await repo.changeEvent(event.id, change);
      await audit(venue, player, 'event.change', event.id);
      return teamView(venue);
    },

    /** Only a draft goes away; an announced event is cancelled instead. */
    async deleteEvent(
      token: string | null,
      id: string,
    ): Promise<TeamEventsView> {
      const { player, venue, event } = await teamEvent(token, id);
      if (!(await repo.deleteDraft(event.id))) {
        fail('SETTINGS_INVALID', 409, 'People know about it', 'announced');
      }
      await audit(venue, player, 'event.delete', event.id);
      return teamView(venue);
    },

    /** Shows the event to everyone and tells those who follow. */
    async announce(token: string | null, id: string): Promise<TeamEventsView> {
      const { player, venue, event } = await teamEvent(token, id);
      if (event.status === 'cancelled' || isPast(event)) {
        fail('SETTINGS_INVALID', 409, 'This event is over', 'event-over');
      }
      await repo.setEventStatus(event.id, 'draft', 'announced');
      if (!(await publish(event, 'announced', '', player))) {
        fail('SETTINGS_INVALID', 409, 'Already announced', 'announced');
      }
      await audit(venue, player, 'event.announce', event.id);
      return teamView(venue);
    },

    /** A few words to the people who are coming. */
    async sendNews(
      token: string | null,
      id: string,
      body: unknown,
    ): Promise<TeamEventsView> {
      const { player, venue, event } = await teamEvent(token, id);
      const { text } = parse(NewsBodySchema, body);
      if (event.status !== 'announced' || isPast(event)) {
        fail('SETTINGS_INVALID', 409, 'This event is over', 'event-over');
      }
      const sent = await repo.newsOf(venue.id, iso());
      if (
        sent.filter((n) => n.eventId === event.id).length >=
        EVENT_LIMITS.newsPerEvent
      ) {
        fail('SETTINGS_INVALID', 409, 'Enough news for one event', 'news-full');
      }
      await publish(event, 'message', text, player);
      await audit(venue, player, 'event.news', event.id);
      return teamView(venue);
    },

    /** It won't happen: everyone who was coming reads why. */
    async cancelEvent(
      token: string | null,
      id: string,
      body: unknown,
    ): Promise<TeamEventsView> {
      const { player, venue, event } = await teamEvent(token, id);
      const { text } = parse(NewsBodySchema, body);
      if (
        isPast(event) ||
        !(await repo.setEventStatus(event.id, 'announced', 'cancelled'))
      ) {
        fail('SETTINGS_INVALID', 409, 'This event is over', 'event-over');
      }
      await publish(event, 'cancelled', text, player);
      await audit(venue, player, 'event.cancel', event.id);
      return teamView(venue);
    },

    /**
     * Wakes the next few phones with a piece of news. The page calls it
     * until it is done; two open pages never wake a phone twice, because
     * the news moves on before anything is sent.
     */
    async pushNews(token: string | null, newsId: string): Promise<NewsView> {
      const news = isId(newsId) ? await repo.newsById(newsId) : null;
      if (!news) fail('NOT_FOUND', 404, 'No such news');
      const { venue, event } = await teamEvent(token, news.eventId);
      if (!push) fail('UNAVAILABLE', 503, 'News can’t reach phones yet');
      if (news.done) return newsView(news);
      if (isPast(event)) {
        fail('SETTINGS_INVALID', 409, 'This event is over', 'event-over');
      }
      const phones = await repo.phonesFor(
        audienceOf(event, news.kind),
        news.after,
        PHONES_A_CALL,
      );
      const done = phones.length < PHONES_A_CALL;
      const after = phones.at(-1)?.endpoint ?? news.after;
      if (await repo.claimNews(news.id, news.after, after, done)) {
        const left = (Date.parse(event.end) - now().getTime()) / 1000;
        const lasts = Math.floor(Math.min(NEWS_LASTS_S, Math.max(600, left)));
        const results = await Promise.all(
          phones.map(({ language, ...phone }) =>
            push.send(
              phone,
              newsMessage(event, news, { language, timezone: venue.timezone }),
              lasts,
            ),
          ),
        );
        const sent = results.filter((r) => r === 'sent').length;
        await repo.deletePhones(
          phones.flatMap((p, i) => (results[i] === 'gone' ? [p.endpoint] : [])),
        );
        if (phones.length > 0) {
          await repo.countNews(news.id, sent, phones.length - sent);
        }
      }
      return newsView((await repo.newsById(news.id)) ?? news);
    },

    /** The teams, the games and the scores, once the teams are drawn. */
    async tournament(
      token: string | null,
      id: string,
    ): Promise<TournamentView> {
      const event = await eventOr404(id);
      if (event.status === 'draft') await teamEvent(token, id, false);
      const { json, rev } = await repo.tournamentOf(event.id);
      return { rev, tournament: storedTournament(json) };
    },

    /** Whoever keeps the scores that evening: anyone of the team. */
    async saveTournament(
      token: string | null,
      id: string,
      body: unknown,
    ): Promise<TournamentView> {
      const { player, venue, event } = await teamEvent(token, id, false);
      const { rev, tournament } = parse(TournamentBodySchema, body);
      if (tournament) {
        const problem = tournamentProblem(tournament);
        if (problem) {
          fail('SETTINGS_INVALID', 422, 'Check the teams', problem);
        }
        if (tournament.teams.some((name) => moderate(name))) {
          fail('NAME_INVALID', 422, 'Check the names', 'reserved');
        }
      }
      const json = tournament && JSON.stringify(tournament);
      if (!(await repo.saveTournament(event.id, json, rev))) {
        fail('SETTINGS_INVALID', 409, 'Someone saved a score first', 'stale');
      }
      await audit(venue, player, 'event.tournament', event.id);
      return { rev: rev + 1, tournament };
    },
  };
}
