import {
  ARENAS_PER_VENUE,
  type ArenaPlan,
  type ArenaSaved,
  ArenaSaveSchema,
  type ArenasView,
  ArenaUseSchema,
  isId,
  LaunchBodySchema,
  newId,
  planProblem,
  ThemeBodySchema,
  type Venue,
  type VenueView,
} from '@ah/products/lasertag/domain';
import { fail, parse } from './errors';
import type { VenueContext, VenueTools } from './venue-tools';

/**
 * The removable arena (ADR-0070): its drawings, the one set up now, what it
 * wears and which of the app's features are open. The whole team draws; a
 * manager decides what players see and play in.
 */
export function movableArenaMethods(ctx: VenueContext, tools: VenueTools) {
  const { repo, staffVenue } = ctx;
  const { iso, managerAt, view, audit } = tools;

  async function drawings(venue: Venue): Promise<ArenasView> {
    return {
      arenas: (await repo.arenasOf(venue.id)).map(
        ({ id, plan, updatedAt }) => ({ id, plan, updatedAt }),
      ),
    };
  }

  function standing(plan: ArenaPlan) {
    const problem = planProblem(plan);
    if (problem) {
      fail('SETTINGS_INVALID', 422, 'Something stands outside', problem);
    }
  }

  return {
    async arenas(token: string | null, slug: string): Promise<ArenasView> {
      return drawings((await staffVenue(token, slug)).venue);
    },

    async saveArena(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<ArenaSaved> {
      const { player, venue } = await staffVenue(token, slug);
      const { id, plan } = parse(ArenaSaveSchema, body);
      standing(plan);
      const kept = await repo.arenasOf(venue.id);
      if (id && !kept.some((a) => a.id === id)) {
        fail('NOT_FOUND', 404, 'No such drawing here');
      }
      if (!id && kept.length >= ARENAS_PER_VENUE) {
        fail('SETTINGS_INVALID', 409, 'Too many drawings', 'arenas-full');
      }
      const saved = id ?? newId();
      await repo.saveArena({
        id: saved,
        venueId: venue.id,
        plan,
        updatedAt: iso(),
        updatedBy: player.id,
      });
      await audit(venue, player, 'arena.save', saved);
      return { ...(await drawings(venue)), saved };
    },

    async deleteArena(
      token: string | null,
      slug: string,
      id: string,
    ): Promise<ArenasView> {
      const { player, venue } = await staffVenue(token, slug);
      if (!isId(id) || !(await repo.deleteArena(venue.id, id))) {
        fail('NOT_FOUND', 404, 'No such drawing here');
      }
      await audit(venue, player, 'arena.delete', id);
      return drawings(venue);
    },

    /**
     * Sets the arena up for the games to come. The map keeps its own copy
     * of the drawing, so changing the drawing later changes no game.
     */
    async useArena(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<VenueView> {
      const { player, venue } = await managerAt(token, slug);
      const { mapId, plan } = parse(ArenaUseSchema, body);
      if (plan) standing(plan);
      const maps = await repo.mapsOf(venue.id);
      if (!maps.some((m) => m.id === mapId)) {
        fail('NOT_FOUND', 404, 'No such map here');
      }
      await repo.setMapPlan(mapId, plan);
      await audit(venue, player, plan ? 'arena.use' : 'arena.clear', mapId);
      return view(venue);
    },

    /** Opens the app's features step by step; null opens them all. */
    async setLaunch(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<VenueView> {
      const { player, venue } = await managerAt(token, slug);
      const { features } = parse(LaunchBodySchema, body);
      await repo.saveLaunch(
        venue.id,
        features && JSON.stringify([...new Set(features)]),
      );
      await audit(venue, player, 'venue.launch', null);
      return view(venue);
    },

    /** What the arena wears until someone says otherwise. */
    async setTheme(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<VenueView> {
      const { player, venue } = await managerAt(token, slug);
      const { theme } = parse(ThemeBodySchema, body);
      await repo.saveTheme(venue.id, theme);
      await audit(venue, player, 'venue.theme', null);
      return view(venue);
    },
  };
}
