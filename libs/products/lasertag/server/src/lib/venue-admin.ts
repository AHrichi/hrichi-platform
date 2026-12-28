import {
  type BookingConfig,
  CalendarBodySchema,
  calendarBody,
  calendarProblem,
  CheckBodySchema,
  FIRST_VENUE_BOOKING,
  type Gear,
  GearStatusSchema,
  handleKey,
  isId,
  isSlotStart,
  KitsAddSchema,
  kitsOf,
  MapSizeSchema,
  newId,
  nextKitNumbers,
  StaffAddSchema,
  storedCalendar,
  type Venue,
  VENUE_LIMITS,
  type VenueView,
  withCalendar,
} from '@ah/products/lasertag/domain';
import { fail, parse } from './errors';
import type { VenueContext, VenueTools } from './venue-tools';

const DAY_MS = 86_400_000;

/**
 * Running the place (ADR-0069): the calendar and prices, the measured map,
 * the gear register, the team and the opening list. Everyone on the team
 * sees it all; only a manager changes it, except a kit's state, which
 * whoever finds it broken marks on the spot.
 */
export function venueAdminMethods(ctx: VenueContext, tools: VenueTools) {
  const { repo, now, staffVenue } = ctx;
  const { iso, managerAt, view, audit } = tools;

  /** Bookings still to come. */
  async function upcoming(venue: Venue, config: BookingConfig) {
    const from = now();
    const rows = await repo.bookingsAt(
      venue.id,
      from.toISOString(),
      new Date(from.getTime() + (config.daysAhead + 1) * DAY_MS).toISOString(),
    );
    return rows.filter((b) => b.status === 'confirmed');
  }

  return {
    async venue(token: string | null, slug: string): Promise<VenueView> {
      return view((await staffVenue(token, slug)).venue);
    },

    /**
     * Saves the hours, places and prices. Bookings already made keep their
     * time and price; `outside` says how many now fall outside the hours,
     * so someone can call those people.
     */
    async saveCalendar(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<{ readonly venue: VenueView; readonly outside: number }> {
      const { player, venue } = await managerAt(token, slug);
      const input = parse(CalendarBodySchema, body);
      const problem = calendarProblem(input);
      if (problem) {
        fail('SETTINGS_INVALID', 422, 'Check the calendar', problem);
      }
      const before =
        storedCalendar(await repo.calendarOf(venue.id)) ?? FIRST_VENUE_BOOKING;
      const next = withCalendar(before, input);
      const booked = await upcoming(venue, before);
      if (next.slotMin !== before.slotMin && booked.length > 0) {
        fail(
          'SETTINGS_INVALID',
          409,
          'People already booked slots of the old length',
          'slot-booked',
        );
      }
      await repo.saveCalendar(
        venue.id,
        JSON.stringify(calendarBody(next)),
        iso(),
      );
      await audit(venue, player, 'venue.calendar', null);
      return {
        venue: await view(venue),
        outside: booked.filter((b) => !isSlotStart(b.start, next)).length,
      };
    },

    async measureMap(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<VenueView> {
      const { player, venue } = await managerAt(token, slug);
      const { mapId, widthM, lengthM } = parse(MapSizeSchema, body);
      const maps = await repo.mapsOf(venue.id);
      if (!maps.some((m) => m.id === mapId)) {
        fail('NOT_FOUND', 404, 'No such map here');
      }
      await repo.setMapSize(mapId, { widthM, lengthM });
      await audit(venue, player, 'venue.map', mapId);
      return view(venue);
    },

    /** New vest and blaster pairs, numbered after the last one. */
    async addKits(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<VenueView> {
      const { player, venue } = await managerAt(token, slug);
      const { count } = parse(KitsAddSchema, body);
      const gear = await repo.gearOf(venue.id);
      if (kitsOf(gear).length + count > VENUE_LIMITS.kits) {
        fail('GEAR_REFUSED', 422, 'Too many kits for one venue', 'limit');
      }
      const rows = nextKitNumbers(gear, count).flatMap((n): Gear[] => {
        const label = String(n).padStart(2, '0');
        const vest = newId();
        const blaster = newId();
        const both = { venueId: venue.id, status: 'ready' as const };
        return [
          {
            ...both,
            id: vest,
            kind: 'vest',
            label: `V-${label}`,
            pairedWith: blaster,
          },
          {
            ...both,
            id: blaster,
            kind: 'blaster',
            label: `B-${label}`,
            pairedWith: vest,
          },
        ];
      });
      if ((await repo.insertGear(rows)) === 'conflict') {
        fail('GEAR_REFUSED', 409, 'Someone just added kits', 'again');
      }
      await audit(venue, player, 'gear.add', null);
      return view(venue);
    },

    /** Marks one vest or blaster ready, charging, in repair or not built. */
    async setGearStatus(
      token: string | null,
      gearId: string,
      body: unknown,
    ): Promise<VenueView> {
      const { status } = parse(GearStatusSchema, body);
      const gear = isId(gearId) ? await repo.gearById(gearId) : null;
      const at = gear ? await repo.venueById(gear.venueId) : null;
      if (!gear || !at) fail('NOT_FOUND', 404, 'No such gear');
      const { player, venue } = await staffVenue(token, at.slug);
      await repo.setGearStatus(gear.id, status);
      await audit(venue, player, `gear.${status}`, gear.id);
      return view(venue);
    },

    /** Ticks a line of the opening list, or takes the tick away. */
    async setCheck(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<VenueView> {
      const { player, venue } = await managerAt(token, slug);
      const { check, done } = parse(CheckBodySchema, body);
      await repo.setCheck(venue.id, check, done ? iso() : null, player.id);
      await audit(venue, player, done ? 'check.done' : 'check.undone', null);
      return view(venue);
    },

    async addStaff(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<VenueView> {
      const { player, venue } = await managerAt(token, slug);
      const input = parse(StaffAddSchema, body);
      const handle = input.handle.trim().replace(/^@/, '');
      const member = await repo.playerByHandleKey(handleKey(handle));
      if (!member) fail('NOT_FOUND', 404, 'No player with this handle');
      if (member.minor) {
        fail('STAFF_REFUSED', 422, 'The team is for adults', 'minor');
      }
      if (await repo.staffRole(venue.id, member.id)) {
        fail('STAFF_REFUSED', 409, 'Already on the team', 'already');
      }
      await repo.addStaff({
        venueId: venue.id,
        playerId: member.id,
        role: input.role,
        since: iso(),
      });
      await audit(venue, player, 'staff.add', member.id);
      return view(venue);
    },

    /** Takes someone off the team; the last manager stays. */
    async removeStaff(
      token: string | null,
      slug: string,
      playerId: string,
    ): Promise<VenueView> {
      const { player, venue } = await managerAt(token, slug);
      if (!isId(playerId) || !(await repo.staffRole(venue.id, playerId))) {
        fail('NOT_FOUND', 404, 'Not on the team');
      }
      if (!(await repo.removeStaff(venue.id, playerId))) {
        fail(
          'STAFF_REFUSED',
          409,
          'A venue keeps at least one manager',
          'last-manager',
        );
      }
      await audit(venue, player, 'staff.remove', playerId);
      return view(venue);
    },
  };
}
