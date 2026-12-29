import {
  type AppNumbers,
  NotesBodySchema,
  type NotesView,
  type Venue,
} from '@ah/products/lasertag/domain';
import { fail, parse } from './errors';
import type { VenueContext, VenueTools } from './venue-tools';

/**
 * Looking after the project and the app (ADR-0074). The notes hold money
 * and agreements, so only managers read them; how full the free plans are
 * is for the whole team.
 */
export function keepingMethods(
  ctx: VenueContext & { readonly newsOn: boolean },
  tools: VenueTools,
) {
  const { repo, staffVenue } = ctx;
  const { iso, managerAt, audit } = tools;

  async function notesAt(venue: Venue): Promise<NotesView> {
    const row = await repo.notesOf(venue.id);
    if (!row) return { text: '', rev: 0, updatedAt: null, by: null };
    const writer = await repo.playerById(row.updatedBy);
    return {
      text: row.text,
      rev: row.rev,
      updatedAt: row.updatedAt,
      by: writer?.handle ?? null,
    };
  }

  return {
    async notes(token: string | null, slug: string): Promise<NotesView> {
      return notesAt((await managerAt(token, slug)).venue);
    },

    async saveNotes(
      token: string | null,
      slug: string,
      body: unknown,
    ): Promise<NotesView> {
      const { player, venue } = await managerAt(token, slug);
      const { rev, text } = parse(NotesBodySchema, body);
      const saved = await repo.saveNotes(
        venue.id,
        text.trim(),
        rev,
        iso(),
        player.id,
      );
      if (!saved) {
        fail(
          'SETTINGS_INVALID',
          409,
          'Someone saved the notes first',
          'notes-moved',
        );
      }
      await audit(venue, player, 'venue.notes', null);
      return notesAt(venue);
    },

    async numbers(token: string | null, slug: string): Promise<AppNumbers> {
      const { venue } = await staffVenue(token, slug);
      return { ...(await repo.numbersOf(venue.id)), newsOn: ctx.newsOn };
    },
  };
}
