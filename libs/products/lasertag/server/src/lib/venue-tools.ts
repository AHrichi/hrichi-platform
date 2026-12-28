import {
  FIRST_VENUE_BOOKING,
  type StaffRole,
  storedCalendar,
  storedLaunch,
  isArenaTheme,
  type TeamMember,
  type Venue,
  VENUE_CHECKS,
  type VenueCheck,
  type VenueView,
} from '@ah/products/lasertag/domain';
import { fail } from './errors';
import type { LasertagRepository, PlayerRow } from './repository';

export interface VenueContext {
  readonly repo: LasertagRepository;
  readonly now: () => Date;
  readonly staffVenue: (
    token: string | null,
    slug: string,
  ) => Promise<{
    readonly player: PlayerRow;
    readonly venue: Venue;
    readonly role: StaffRole;
  }>;
}

/** What everything a venue's team does shares: who may, and the view back. */
export function venueTools(ctx: VenueContext) {
  const { repo, now, staffVenue } = ctx;
  const iso = () => now().toISOString();

  async function managerAt(token: string | null, slug: string) {
    const at = await staffVenue(token, slug);
    if (at.role !== 'manager') {
      fail('FORBIDDEN', 403, 'Only a manager of the venue can do this');
    }
    return at;
  }

  async function teamOf(venue: Venue): Promise<TeamMember[]> {
    const rows = await repo.staffAt(venue.id);
    return Promise.all(
      rows.map(async (row) => ({
        playerId: row.playerId,
        handle: (await repo.playerById(row.playerId))?.handle ?? '?',
        role: row.role,
        since: row.since,
      })),
    );
  }

  async function view(venue: Venue): Promise<VenueView> {
    const [maps, gear, json, ticked, team, opened] = await Promise.all([
      repo.mapsOf(venue.id),
      repo.gearOf(venue.id),
      repo.calendarOf(venue.id),
      repo.checksOf(venue.id),
      teamOf(venue),
      repo.launchOf(venue.id),
    ]);
    const calendar = storedCalendar(json);
    return {
      venue,
      maps,
      gear,
      calendar: calendar ?? FIRST_VENUE_BOOKING,
      calendarSet: calendar !== null,
      checks: Object.fromEntries(
        [...ticked].filter(([id]) => VENUE_CHECKS.includes(id as VenueCheck)),
      ),
      team,
      launch: storedLaunch(opened.features),
      theme: isArenaTheme(opened.theme) ? opened.theme : null,
    };
  }

  const audit = (
    venue: Venue,
    actor: PlayerRow,
    action: string,
    subjectId: string | null,
  ) =>
    repo.audit({
      at: iso(),
      venueId: venue.id,
      actorId: actor.id,
      action,
      subjectId,
    });

  return { iso, managerAt, view, audit };
}
export type VenueTools = ReturnType<typeof venueTools>;
