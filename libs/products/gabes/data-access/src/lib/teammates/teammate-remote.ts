import type {
  LatLon,
  Localized,
  Nudge,
  NudgeAnswer,
  NudgeKind,
  NudgeSaid,
  NudgeWords,
  Teammate,
} from '@ah/products/gabes/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
import { RemoteError } from '../remote-error';
import { callPostgrest } from '../supabase/postgrest';

/** A position as a phone gives it. */
export interface Reading extends LatLon {
  readonly accuracyM: number;
}

/**
 * The team, their nudges and their places (ADR-0066). The database decides
 * who sees whose place; a place is only ever one's own to share.
 */
export interface TeammateRemote {
  readonly demo: boolean;
  /** Everyone on the team, with what this person may know of them. */
  team(): Promise<readonly Teammate[]>;
  /** The last day's nudges to and from this person, the newest first. */
  nudges(): Promise<readonly Nudge[]>;
  /**
   * `hears` is false when no phone of theirs rings. Refused with
   * `too-soon` or `too-many`.
   */
  nudge(to: string, kind: NudgeKind): Promise<{ readonly hears: boolean }>;
  /** The same, with words from the lists. */
  nudgeWith(to: string, wordsId: string): Promise<{ readonly hears: boolean }>;
  /**
   * The same to everyone else who can open the app (ADR-0068), once a
   * minute. Refused with `too-soon`, `too-many` or `no-such-teammate`.
   */
  nudgeTeam(say: NudgeKind | Pick<NudgeWords, 'id'>): Promise<void>;
  /** What this person can say beyond the five: the team's, then theirs. */
  words(): Promise<readonly NudgeWords[]>;
  /** Its id. Refused with `too-many`; `everyone` needs `staff.manage`. */
  addWords(words: string, everyone: boolean): Promise<string>;
  /** False when it was gone already. */
  removeWords(id: string): Promise<boolean>;
  /** False when it was answered already. */
  answer(nudgeId: string, answer: NudgeAnswer): Promise<boolean>;
  /** Starts sharing this person's place; when it ends. */
  share(minutes: number): Promise<string>;
  /** Where they are; when sharing ends, or null when it already has. */
  here(at: Reading): Promise<string | null>;
  /** Stops, and the last place is deleted. */
  stopSharing(): Promise<void>;
}

const iso = (at: string) => new Date(at).toISOString();
const isoOrNull = (at: string | null) => (at ? iso(at) : null);

interface TeamRow {
  id: string;
  full_name: string;
  role_name: Localized;
  opens: boolean;
  hears: boolean;
  sees: boolean;
  seen_at: string | null;
  lat: number | null;
  lon: number | null;
  accuracy_m: number | null;
  placed_at: string | null;
  until: string | null;
}

interface NudgeRow {
  id: string;
  kind: NudgeSaid;
  words?: string | null;
  sender: string;
  sender_name: string;
  target: string;
  target_name: string;
  at: string;
  answer: NudgeAnswer | null;
  answered_at: string | null;
  round?: string | null;
}

export class SupabaseTeammates implements TeammateRemote {
  readonly demo = false;
  constructor(private readonly client: () => Promise<SupabaseClient>) {}

  async team(): Promise<readonly Teammate[]> {
    const db = await this.client();
    const rows = (await callPostgrest(db.rpc('teammates'))) as TeamRow[];
    return rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      role: r.role_name,
      opens: r.opens,
      hears: r.hears,
      sees: r.sees,
      seenAt: isoOrNull(r.seen_at),
      until: isoOrNull(r.until),
      place:
        r.lat !== null && r.lon !== null && r.placed_at !== null
          ? {
              lat: r.lat,
              lon: r.lon,
              accuracyM: r.accuracy_m ?? 0,
              at: iso(r.placed_at),
            }
          : null,
    }));
  }

  async nudges(): Promise<readonly Nudge[]> {
    const db = await this.client();
    const rows = (await callPostgrest(db.rpc('my_nudges'))) as NudgeRow[];
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      words: r.words ?? null,
      fromId: r.sender,
      fromName: r.sender_name,
      toId: r.target,
      toName: r.target_name,
      at: iso(r.at),
      answer: r.answer,
      answeredAt: isoOrNull(r.answered_at),
      round: r.round ?? null,
    }));
  }

  async nudge(
    to: string,
    kind: NudgeKind,
  ): Promise<{ readonly hears: boolean }> {
    const db = await this.client();
    const made = (await callPostgrest(
      db.rpc('nudge_teammate', { target: to, kind }),
    )) as { hears: boolean };
    return { hears: made.hears };
  }

  async nudgeWith(
    to: string,
    wordsId: string,
  ): Promise<{ readonly hears: boolean }> {
    const db = await this.client();
    const made = (await callPostgrest(
      db.rpc('nudge_with_words', { target: to, words: wordsId }),
    )) as { hears: boolean };
    return { hears: made.hears };
  }

  async nudgeTeam(say: NudgeKind | Pick<NudgeWords, 'id'>): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.rpc(
        'nudge_team',
        typeof say === 'string'
          ? { kind: say, words: null }
          : { kind: null, words: say.id },
      ),
    );
  }

  async words(): Promise<readonly NudgeWords[]> {
    const db = await this.client();
    return (await callPostgrest(db.rpc('my_nudge_words'))) as NudgeWords[];
  }

  async addWords(words: string, everyone: boolean): Promise<string> {
    const db = await this.client();
    const id = await callPostgrest(
      db.rpc('add_nudge_words', { words, everyone }),
    );
    if (typeof id !== 'string') throw new RemoteError('server', 'no-id');
    return id;
  }

  async removeWords(id: string): Promise<boolean> {
    const db = await this.client();
    return (await callPostgrest(db.rpc('remove_nudge_words', { id }))) === true;
  }

  async answer(nudgeId: string, answer: NudgeAnswer): Promise<boolean> {
    const db = await this.client();
    return (
      (await callPostgrest(
        db.rpc('answer_nudge', { nudge: nudgeId, answer }),
      )) === true
    );
  }

  async share(minutes: number): Promise<string> {
    const db = await this.client();
    const until = await callPostgrest(db.rpc('share_my_place', { minutes }));
    if (typeof until !== 'string') throw new RemoteError('server', 'no-end');
    return iso(until);
  }

  async here(at: Reading): Promise<string | null> {
    const db = await this.client();
    return isoOrNull(
      (await callPostgrest(
        db.rpc('here_is_my_place', {
          lat: at.lat,
          lon: at.lon,
          accuracy_m: Math.round(at.accuracyM * 10) / 10,
        }),
      )) as string | null,
    );
  }

  async stopSharing(): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.rpc('stop_sharing_my_place'));
  }
}
