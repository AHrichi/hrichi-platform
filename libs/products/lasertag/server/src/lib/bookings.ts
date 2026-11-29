import {
  type BookingConfig,
  type BookingBody,
  BookingBodySchema,
  bookingProblem,
  type BookingRequest,
  type BookingView,
  campaignCode,
  can,
  clanTagKey,
  type Coupon,
  CouponBodySchema,
  couponProblem,
  type CouponProblem,
  type CouponView,
  FightAnswerSchema,
  FightBodySchema,
  FIGHT_PARTY,
  FightResultSchema,
  type FightView,
  FIRST_VENUE_BOOKING,
  formatCode,
  handleKey,
  hashCode,
  type InboxView,
  isId,
  localDay,
  newCode,
  newId,
  normalizeCode,
  NO_RULES,
  type NoticeView,
  priceWith,
  proposalProblem,
  quote,
  type QuoteView,
  slotStarts,
  type SlotsView,
  slotView,
  type Venue,
} from '@ah/products/lasertag/domain';
import { fail, parse } from './errors';
import { FIRST_VENUE } from './first-venue';
import type { BookingRow, CouponRow, FightRow } from './booking-repository';
import type { Notify } from './notices';
import type { LasertagRepository, PlayerRow } from './repository';

const MIN_MS = 60_000;
const DAY_MS = 86_400_000;
/** Bookings starting within this show a reminder in the inbox. */
const REMINDER_MS = DAY_MS;
const PERSONAL_CODE_LENGTH = 10;

interface BookingContext {
  readonly repo: LasertagRepository;
  readonly now: () => Date;
  readonly caller: (token: string | null) => Promise<PlayerRow>;
  readonly notify: Notify;
}

/** Each venue's calendar; a venue settings table replaces this later. */
const CALENDARS: Readonly<Record<string, BookingConfig>> = {
  [FIRST_VENUE.id]: FIRST_VENUE_BOOKING,
};

function configOf(venue: Venue): BookingConfig {
  return CALENDARS[venue.id] ?? FIRST_VENUE_BOOKING;
}

/** The booking code at the counter: `BQ-` and eight Crockford characters. */
const showCode = (code: string) => `BQ-${code}`;

/**
 * Bookings, coupons, clan fights and the inbox (P5). Payment is on site
 * in the PoC, so a booking holds the price it was quoted; online payment
 * (Flouci, Konnect) comes with the MVP.
 */
export function bookingMethods(ctx: BookingContext) {
  const { repo, now, caller, notify } = ctx;
  const iso = () => now().toISOString();

  async function venueOr404(slug: string): Promise<Venue> {
    const venue = await repo.venueBySlug(slug);
    if (!venue) fail('NOT_FOUND', 404, 'No such venue');
    return venue;
  }

  async function staffAt(
    player: PlayerRow,
    venueId: string,
    managerOnly = false,
  ) {
    const role = await repo.staffRole(venueId, player.id);
    if (!role || (managerOnly && role !== 'manager')) {
      fail('FORBIDDEN', 403, 'Only the venue’s staff can do this');
    }
    return role;
  }

  async function useOf(venueId: string, start: string) {
    const end = new Date(Date.parse(start) + 1).toISOString();
    return (
      (await repo.slotUses(venueId, start, end)).get(start) ?? {
        kind: null,
        players: 0,
      }
    );
  }

  /** Coupons for the codes typed, each checked against the booking. */
  async function couponsFor(
    venue: Venue,
    player: PlayerRow,
    request: BookingRequest,
    codes: readonly string[],
  ) {
    const config = configOf(venue);
    const membership = await repo.membershipOf(player.id);
    const visitedBefore = await repo.hasVisited(player.id, venue.id);
    const found: { code: string; row: CouponRow | null }[] = [];
    for (const typed of codes) {
      // "BARQ-E2E-TEN" without its dashes is ten characters a personal code
      // could have: try both readings, personal first.
      let row: CouponRow | null = null;
      for (const code of [
        normalizeCode(typed, PERSONAL_CODE_LENGTH),
        campaignCode(typed),
      ]) {
        if (!code || row) continue;
        row = await repo.couponByHash(venue.id, await hashCode('coupon', code));
      }
      found.push({ code: typed.trim(), row });
    }
    const known = found.flatMap((f) => (f.row ? [f.row] : []));
    const accepted: Coupon[] = [];
    const refused: { code: string; problem: CouponProblem | 'unknown' }[] = [];
    for (const f of found) {
      if (!f.row) {
        refused.push({ code: f.code, problem: 'unknown' });
        continue;
      }
      const uses = await repo.couponUses(f.row.id, player.id);
      const problem = couponProblem(f.row, {
        request,
        config,
        playerId: player.id,
        clanId: membership?.clanId ?? null,
        visitedBefore,
        usesTotal: uses.total,
        usesByPlayer: uses.mine,
        together: known.length,
        othersStack: known.every((k) => k.id === f.row?.id || k.rules.stacks),
      });
      if (problem) refused.push({ code: f.code, problem });
      else accepted.push(f.row);
    }
    return { accepted, refused };
  }

  async function priced(
    venue: Venue,
    player: PlayerRow,
    request: BookingRequest,
    codes: readonly string[],
  ): Promise<{ view: QuoteView; coupons: Coupon[] }> {
    const { accepted, refused } = await couponsFor(
      venue,
      player,
      request,
      codes,
    );
    const priced = priceWith(quote(request, configOf(venue)), accepted);
    return {
      view: { ...priced, currency: venue.currency, refused },
      coupons: accepted,
    };
  }

  function requestOf(body: BookingBody): BookingRequest {
    const start = new Date(body.start);
    if (Number.isNaN(start.getTime())) {
      fail('BOOKING_REFUSED', 422, 'Pick a slot', 'not-a-slot');
    }
    return {
      start: start.toISOString(),
      kind: body.kind,
      party: body.party,
      packageId: body.packageId ?? null,
    };
  }

  async function handleOf(id: string): Promise<string> {
    return (await repo.playerById(id))?.handle ?? '?';
  }

  async function bookingView(
    b: BookingRow,
    player: PlayerRow,
  ): Promise<BookingView> {
    const venue = await repo.venueById(b.venueId);
    const config = venue ? configOf(venue) : FIRST_VENUE_BOOKING;
    const invites = await repo.invitesOf(b.id);
    return {
      id: b.id,
      code: showCode(b.code),
      venue: venue?.slug ?? '',
      start: b.start,
      end: new Date(
        Date.parse(b.start) + config.slotMin * MIN_MS,
      ).toISOString(),
      kind: b.kind,
      packageId: b.packageId,
      party: b.party,
      owner: await handleOf(b.ownerId),
      mine: b.ownerId === player.id,
      status: b.status,
      quote: { ...b.quote, currency: venue?.currency ?? 'TND', refused: [] },
      invited: await Promise.all(
        invites.map(async (i) => ({
          handle: await handleOf(i.playerId),
          answer: i.answer,
        })),
      ),
      myAnswer: invites.find((i) => i.playerId === player.id)?.answer ?? null,
      cancellableUntil: new Date(
        Date.parse(b.start) - config.cancelMin * MIN_MS,
      ).toISOString(),
      fightId: b.fightId,
    };
  }

  /** The booking if the caller owns it, is invited, or works at the venue. */
  async function visibleBooking(
    player: PlayerRow,
    id: string,
  ): Promise<BookingRow> {
    const b = isId(id) ? await repo.bookingById(id) : null;
    if (!b) fail('NOT_FOUND', 404, 'No such booking');
    if (b.ownerId === player.id) return b;
    if ((await repo.invitesOf(b.id)).some((i) => i.playerId === player.id))
      return b;
    if (await repo.staffRole(b.venueId, player.id)) return b;
    fail('NOT_FOUND', 404, 'No such booking');
  }

  /** Who to invite: friends by handle, or the clan; never strangers. */
  async function inviteesFor(
    player: PlayerRow,
    body: BookingBody,
  ): Promise<string[]> {
    const ids = new Set<string>();
    const friends = new Set(
      (await repo.friendshipsOf(player.id))
        .filter((f) => f.acceptedAt)
        .map((f) => (f.low === player.id ? f.high : f.low)),
    );
    for (const handle of body.invite ?? []) {
      const other = await repo.playerByHandleKey(
        handleKey(handle.replace(/^@/, '')),
      );
      if (!other || !friends.has(other.id)) {
        fail('BOOKING_REFUSED', 422, 'Invite friends only', 'not-a-friend');
      }
      ids.add(other.id);
    }
    if (body.inviteClan) {
      const membership = await repo.membershipOf(player.id);
      if (membership) {
        for (const m of await repo.membersOf(membership.clanId))
          ids.add(m.playerId);
      }
    }
    ids.delete(player.id);
    return [...ids];
  }

  async function createBooking(
    venue: Venue,
    player: PlayerRow,
    request: BookingRequest,
    coupons: readonly Coupon[],
    invitees: readonly string[],
    fightId: string | null,
  ): Promise<BookingRow> {
    const config = configOf(venue);
    const problem = bookingProblem(
      request,
      await useOf(venue.id, request.start),
      config,
      now(),
    );
    if (problem)
      fail('BOOKING_REFUSED', 409, 'This slot can’t take the booking', problem);
    const pricedQuote = priceWith(quote(request, config), coupons);
    for (let attempt = 0; attempt < 3; attempt++) {
      const row: BookingRow = {
        id: newId(),
        code: newCode(8),
        venueId: venue.id,
        start: request.start,
        kind: request.kind,
        packageId: request.packageId,
        party: request.party,
        ownerId: player.id,
        status: 'confirmed',
        quote: pricedQuote,
        createdAt: iso(),
        cancelledAt: null,
        fightId,
      };
      const result = await repo.insertBooking(
        row,
        invitees.map((playerId) => ({
          bookingId: row.id,
          playerId,
          answer: 'invited',
          at: iso(),
        })),
        coupons.map((c) => ({
          couponId: c.id,
          bookingId: row.id,
          playerId: player.id,
          at: iso(),
        })),
      );
      if (result === 'ok') {
        await notify(invitees, 'booking-invite', {
          bookingId: row.id,
          who: player.handle,
          start: row.start,
        });
        return row;
      }
      if (
        request.kind === 'private' &&
        (await useOf(venue.id, request.start)).kind
      ) {
        fail(
          'BOOKING_REFUSED',
          409,
          'This slot was just taken',
          'private-taken',
        );
      }
    }
    fail('UNAVAILABLE', 503, 'Try again');
  }

  async function fightView(f: FightRow, playerId: string): Promise<FightView> {
    const [a, b] = await Promise.all([
      repo.clanById(f.challengerId),
      repo.clanById(f.challengedId),
    ]);
    const membership = await repo.membershipOf(playerId);
    const side =
      membership?.clanId === f.challengerId
        ? 'challenger'
        : membership?.clanId === f.challengedId
          ? 'challenged'
          : null;
    const officer = membership
      ? can(membership.role, 'decide-requests')
      : false;
    return {
      id: f.id,
      challenger: { tag: a?.tag ?? '', name: a?.name ?? '' },
      challenged: { tag: b?.tag ?? '', name: b?.name ?? '' },
      slots: f.slots,
      status: f.status,
      slot: f.slot,
      bookingId: f.bookingId,
      result: f.result,
      side,
      canAnswer: f.status === 'proposed' && side === 'challenged' && officer,
      canCancel:
        (f.status === 'proposed' || f.status === 'accepted') &&
        side !== null &&
        officer,
    };
  }

  async function officersOf(clanId: string): Promise<string[]> {
    return (await repo.membersOf(clanId))
      .filter((m) => can(m.role, 'decide-requests'))
      .map((m) => m.playerId);
  }

  function couponView(row: CouponRow, uses: number, code?: string): CouponView {
    return {
      id: row.id,
      label: row.label,
      kind: row.kind,
      value: row.value,
      uses,
      maxUses: row.rules.maxUses,
      active: row.active,
      ...(code ? { code } : {}),
    };
  }

  const methods = {
    /** A day's slots at the venue, with seats left. */
    async slots(
      token: string | null,
      slug: string,
      day: string | null,
    ): Promise<SlotsView> {
      await caller(token);
      const venue = await venueOr404(slug);
      const config = configOf(venue);
      const d =
        day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : localDay(now(), config);
      const starts = slotStarts(d, config);
      const uses = starts.length
        ? await repo.slotUses(
            venue.id,
            starts[0],
            new Date(Date.parse(starts.at(-1) ?? starts[0]) + 1).toISOString(),
          )
        : new Map();
      return {
        day: d,
        slots: starts.map((s) =>
          slotView(s, uses.get(s) ?? { kind: null, players: 0 }, config, now()),
        ),
        prices: { open: config.prices.open, private: config.prices.private },
        privateMin: config.privateMin,
        currency: venue.currency,
      };
    },

    /** The price with coupons, and why a code didn't apply; books nothing. */
    async quote(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<QuoteView> {
      const player = await caller(token);
      const venue = await venueOr404(slug);
      const input = parse(BookingBodySchema, body);
      const request = requestOf(input);
      const problem = bookingProblem(
        request,
        await useOf(venue.id, request.start),
        configOf(venue),
        now(),
      );
      if (problem)
        fail(
          'BOOKING_REFUSED',
          409,
          'This slot can’t take the booking',
          problem,
        );
      return (await priced(venue, player, request, input.codes ?? [])).view;
    },

    async book(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<BookingView> {
      const player = await caller(token);
      const venue = await venueOr404(slug);
      const input = parse(BookingBodySchema, body);
      const request = requestOf(input);
      const { view, coupons } = await priced(
        venue,
        player,
        request,
        input.codes ?? [],
      );
      // A code that doesn't apply stops the booking: no surprise at the counter.
      const refused = view.refused[0];
      if (refused)
        fail('COUPON_INVALID', 422, 'A code doesn’t apply', refused.problem);
      const invitees = await inviteesFor(player, input);
      const row = await createBooking(
        venue,
        player,
        request,
        coupons,
        invitees,
        null,
      );
      return bookingView(row, player);
    },

    /** The caller's bookings and invitations, from a week ago on. */
    async myBookings(token: string | null): Promise<BookingView[]> {
      const player = await caller(token);
      const from = new Date(now().getTime() - 7 * DAY_MS).toISOString();
      const rows = await repo.bookingsOf(player.id, from);
      return Promise.all(rows.map((b) => bookingView(b, player)));
    },

    async booking(token: string | null, id: string): Promise<BookingView> {
      const player = await caller(token);
      return bookingView(await visibleBooking(player, id), player);
    },

    async answerInvite(
      token: string | null,
      id: string,
      accept: boolean,
    ): Promise<BookingView> {
      const player = await caller(token);
      const b = await visibleBooking(player, id);
      const invite = (await repo.invitesOf(b.id)).find(
        (i) => i.playerId === player.id,
      );
      if (!invite) fail('NOT_FOUND', 404, 'Not invited');
      await repo.setInvite({
        ...invite,
        answer: accept ? 'accepted' : 'declined',
        at: iso(),
      });
      return bookingView(b, player);
    },

    /** The owner cancels, free until two hours before. */
    async cancelBooking(
      token: string | null,
      id: string,
    ): Promise<BookingView> {
      const player = await caller(token);
      const b = await visibleBooking(player, id);
      if (b.ownerId !== player.id)
        fail('FORBIDDEN', 403, 'Only who booked can cancel');
      const venue = await repo.venueById(b.venueId);
      const config = venue ? configOf(venue) : FIRST_VENUE_BOOKING;
      if (Date.parse(b.start) - now().getTime() < config.cancelMin * MIN_MS) {
        fail(
          'BOOKING_REFUSED',
          409,
          'Too late to cancel here; call the venue',
          'too-late',
        );
      }
      await repo.cancelBooking(b.id, iso());
      if (b.fightId)
        await repo.updateFight(b.fightId, {
          status: 'cancelled',
          decidedAt: iso(),
        });
      return bookingView(
        { ...b, status: 'cancelled', cancelledAt: iso() },
        player,
      );
    },

    /** The counter's view of a day's bookings. */
    async venueBookings(
      token: string | null,
      slug: string,
      day: string | null,
    ): Promise<BookingView[]> {
      const player = await caller(token);
      const venue = await venueOr404(slug);
      await staffAt(player, venue.id);
      const config = configOf(venue);
      const d =
        day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : localDay(now(), config);
      const from = new Date(
        Date.parse(`${d}T00:00:00Z`) - config.utcOffsetMin * MIN_MS,
      );
      const rows = await repo.bookingsAt(
        venue.id,
        from.toISOString(),
        new Date(from.getTime() + DAY_MS).toISOString(),
      );
      return Promise.all(rows.map((b) => bookingView(b, player)));
    },

    /** Staff find a booking by the code on the player's screen. */
    async bookingByCode(
      token: string | null,
      slug: string,
      typed: string,
    ): Promise<BookingView> {
      const player = await caller(token);
      const venue = await venueOr404(slug);
      await staffAt(player, venue.id);
      const code = normalizeCode(typed.replace(/^BQ-?/i, ''), 8);
      const b = code ? await repo.bookingByCode(venue.id, code) : null;
      if (!b) fail('NOT_FOUND', 404, 'No booking with this code');
      return bookingView(b, player);
    },

    // Coupons (managers)
    async coupons(token: string | null, slug: string): Promise<CouponView[]> {
      const player = await caller(token);
      const venue = await venueOr404(slug);
      await staffAt(player, venue.id, true);
      const rows = await repo.couponsOf(venue.id);
      return Promise.all(
        rows.map(async (c) =>
          couponView(c, (await repo.couponUses(c.id, '')).total),
        ),
      );
    },

    async createCoupon(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<CouponView> {
      const player = await caller(token);
      const venue = await venueOr404(slug);
      await staffAt(player, venue.id, true);
      const input = parse(CouponBodySchema, body);
      const label = input.label.normalize('NFKC').trim();
      const percent = input.kind === 'percent';
      if (!label || (percent && (input.value < 1 || input.value > 100))) {
        fail('COUPON_INVALID', 422, 'Check the coupon', 'value');
      }
      let playerId: string | null = null;
      if (input.forHandle) {
        const other = await repo.playerByHandleKey(
          handleKey(input.forHandle.replace(/^@/, '')),
        );
        if (!other) fail('NOT_FOUND', 404, 'Nobody has this handle');
        playerId = other.id;
      }
      let clanId: string | null = null;
      if (input.forClanTag) {
        const clan = await repo.clanByTagKey(clanTagKey(input.forClanTag));
        if (!clan) fail('NOT_FOUND', 404, 'No such clan');
        clanId = clan.id;
      }
      const campaign = input.code ? campaignCode(input.code) : null;
      if (input.code && !campaign)
        fail('COUPON_INVALID', 422, 'Check the code', 'code');
      const code = campaign ?? newCode(PERSONAL_CODE_LENGTH);
      const row: CouponRow = {
        id: newId(),
        venueId: venue.id,
        label,
        kind: input.kind,
        value: input.value,
        rules: {
          ...NO_RULES,
          validFrom: input.validFrom ?? null,
          validTo: input.validTo ?? null,
          hours: input.hours ?? null,
          weekdays: input.weekdays ?? null,
          slotKinds: input.slotKinds ?? null,
          minParty: input.minParty ?? 1,
          firstVisitOnly: input.firstVisitOnly ?? false,
          maxUses: input.maxUses ?? null,
          perPlayer: input.perPlayer ?? 1,
          stacks: input.stacks ?? false,
          playerId,
          clanId,
        },
        codeHash: await hashCode('coupon', code),
        active: true,
        createdBy: player.id,
        createdAt: iso(),
      };
      if ((await repo.insertCoupon(row)) === 'taken') {
        fail('COUPON_INVALID', 409, 'An active coupon has this code', 'taken');
      }
      await repo.audit({
        at: iso(),
        venueId: venue.id,
        actorId: player.id,
        action: 'coupon.create',
        subjectId: row.id,
      });
      return couponView(row, 0, campaign ?? formatCode(code));
    },

    async setCouponActive(
      token: string | null,
      id: string,
      active: boolean,
    ): Promise<CouponView> {
      const player = await caller(token);
      const row = isId(id) ? await repo.couponById(id) : null;
      if (!row) fail('NOT_FOUND', 404, 'No such coupon');
      await staffAt(player, row.venueId, true);
      await repo.setCouponActive(row.id, active);
      return couponView(
        { ...row, active },
        (await repo.couponUses(row.id, '')).total,
      );
    },

    // Fights
    async challenge(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<FightView> {
      const player = await caller(token);
      const venue = await venueOr404(slug);
      const input = parse(FightBodySchema, body);
      const membership = await repo.membershipOf(player.id);
      if (!membership || !can(membership.role, 'decide-requests')) {
        fail('FORBIDDEN', 403, 'Clan officers only');
      }
      const target = await repo.clanByTagKey(clanTagKey(input.tag));
      if (!target) fail('NOT_FOUND', 404, 'No such clan');
      const slots = input.slots.map((s) => {
        const at = new Date(s);
        return Number.isNaN(at.getTime()) ? s : at.toISOString();
      });
      const problem = proposalProblem(membership.clanId, target.id, slots);
      if (problem) fail('FIGHT_REFUSED', 422, 'Check the challenge', problem);
      for (const slot of slots) {
        const p = bookingProblem(
          {
            start: slot,
            kind: 'private',
            party: FIGHT_PARTY,
            packageId: 'clan-war',
          },
          await useOf(venue.id, slot),
          configOf(venue),
          now(),
        );
        if (p) fail('BOOKING_REFUSED', 409, 'A proposed slot isn’t free', p);
      }
      const row: FightRow = {
        id: newId(),
        venueId: venue.id,
        challengerId: membership.clanId,
        challengedId: target.id,
        slots,
        status: 'proposed',
        slot: null,
        bookingId: null,
        result: null,
        createdBy: player.id,
        createdAt: iso(),
        decidedAt: null,
      };
      await repo.insertFight(row);
      const mine = await repo.clanById(membership.clanId);
      await notify(await officersOf(target.id), 'fight-challenge', {
        fightId: row.id,
        tag: mine?.tag ?? '',
      });
      return fightView(row, player.id);
    },

    async fights(token: string | null): Promise<FightView[]> {
      const player = await caller(token);
      const membership = await repo.membershipOf(player.id);
      if (!membership) return [];
      const rows = await repo.fightsOfClan(membership.clanId);
      return Promise.all(rows.map((f) => fightView(f, player.id)));
    },

    /** The challenged clan's officer picks a slot: both clans get the booking. */
    async acceptFight(
      token: string | null,
      id: string,
      body: unknown,
    ): Promise<FightView> {
      const player = await caller(token);
      const f = isId(id) ? await repo.fightById(id) : null;
      if (!f) fail('NOT_FOUND', 404, 'No such fight');
      const view = await fightView(f, player.id);
      if (!view.canAnswer)
        fail('FORBIDDEN', 403, 'The challenged clan’s officers answer');
      const slot = new Date(parse(FightAnswerSchema, body).slot).toISOString();
      if (!f.slots.includes(slot))
        fail('FIGHT_REFUSED', 422, 'Pick a proposed slot', 'not-a-proposal');
      const venue = await repo.venueById(f.venueId);
      if (!venue) fail('NOT_FOUND', 404, 'No such venue');
      const members = [
        ...(await repo.membersOf(f.challengerId)),
        ...(await repo.membersOf(f.challengedId)),
      ].map((m) => m.playerId);
      const booking = await createBooking(
        venue,
        player,
        {
          start: slot,
          kind: 'private',
          party: FIGHT_PARTY,
          packageId: 'clan-war',
        },
        [],
        members.filter((m) => m !== player.id),
        f.id,
      );
      await repo.updateFight(f.id, {
        status: 'accepted',
        slot,
        bookingId: booking.id,
        decidedAt: iso(),
      });
      const tag = (await repo.clanById(f.challengedId))?.tag ?? '';
      await notify(await officersOf(f.challengerId), 'fight-accepted', {
        fightId: f.id,
        tag,
        start: slot,
      });
      return fightView((await repo.fightById(f.id)) ?? f, player.id);
    },

    async declineFight(token: string | null, id: string): Promise<FightView> {
      const player = await caller(token);
      const f = isId(id) ? await repo.fightById(id) : null;
      if (!f) fail('NOT_FOUND', 404, 'No such fight');
      const view = await fightView(f, player.id);
      if (!view.canAnswer && !view.canCancel)
        fail('FORBIDDEN', 403, 'Not yours to answer');
      const status = view.canAnswer ? 'declined' : 'cancelled';
      if (f.bookingId) await repo.cancelBooking(f.bookingId, iso());
      await repo.updateFight(f.id, { status, decidedAt: iso() });
      return fightView({ ...f, status }, player.id);
    },

    /** Staff record who won, once the fight has started. */
    async fightResult(
      token: string | null,
      id: string,
      body: unknown,
    ): Promise<FightView> {
      const player = await caller(token);
      const f = isId(id) ? await repo.fightById(id) : null;
      if (!f) fail('NOT_FOUND', 404, 'No such fight');
      await staffAt(player, f.venueId);
      if (f.status !== 'accepted' || !f.slot) {
        fail(
          'FIGHT_REFUSED',
          409,
          'Only an accepted fight has a result',
          'not-proposed',
        );
      }
      if (Date.parse(f.slot) > now().getTime()) {
        fail('FIGHT_REFUSED', 409, 'The fight hasn’t started', 'not-started');
      }
      const { result } = parse(FightResultSchema, body);
      await repo.updateFight(f.id, { status: 'played', result });
      const both = [
        ...(await repo.membersOf(f.challengerId)),
        ...(await repo.membersOf(f.challengedId)),
      ].map((m) => m.playerId);
      const [a, b] = await Promise.all([
        repo.clanById(f.challengerId),
        repo.clanById(f.challengedId),
      ]);
      await notify(both, 'fight-result', {
        fightId: f.id,
        result,
        challenger: a?.tag ?? '',
        challenged: b?.tag ?? '',
      });
      return fightView({ ...f, status: 'played', result }, player.id);
    },

    // The inbox
    async inbox(token: string | null): Promise<InboxView> {
      const player = await caller(token);
      const rows = await repo.noticesOf(player.id, 50);
      const items: NoticeView[] = rows.map((n) => ({
        id: n.id,
        kind: n.kind,
        at: n.createdAt,
        read: n.readAt !== null,
        data: n.data,
      }));
      // Reminders are worked out on reading: nothing to schedule or store.
      const soon = (await repo.bookingsOf(player.id, iso())).filter(
        (b) =>
          b.status === 'confirmed' &&
          Date.parse(b.start) - now().getTime() <= REMINDER_MS,
      );
      const reminders: NoticeView[] = soon.map((b) => ({
        id: `reminder-${b.id}`,
        kind: 'booking-reminder',
        at: b.start,
        read: false,
        data: { bookingId: b.id, start: b.start },
      }));
      return {
        items: [...reminders, ...items],
        unread: reminders.length + items.filter((i) => !i.read).length,
      };
    },

    async readInbox(token: string | null): Promise<InboxView> {
      const player = await caller(token);
      await repo.markNoticesRead(player.id, iso());
      return methods.inbox(token);
    },
  };

  return methods;
}
