/**
 * Clan fights (ADR-0033): one clan challenges another and proposes up to
 * three slots; the other accepts one, and a private "clan war" booking is
 * made for both. Venue staff record the result at the counter, and it
 * counts on both clans' records.
 */
export type FightStatus =
  'proposed' | 'accepted' | 'declined' | 'cancelled' | 'played';
export type FightResult = 'challenger' | 'challenged' | 'draw';
export const FIGHT_SLOTS_MAX = 3;
/** Each side brings about five: the booking holds ten seats. */
export const FIGHT_PARTY = 10;

export type FightProblem =
  | 'same-clan'
  | 'slots'
  | 'not-proposed'
  | 'not-a-proposal'
  | 'not-started'
  | 'already-played';

/** Proposals: one to three distinct slots. */
export function proposalProblem(
  challenger: string,
  challenged: string,
  slots: readonly string[],
): FightProblem | null {
  if (challenger === challenged) return 'same-clan';
  if (slots.length === 0 || slots.length > FIGHT_SLOTS_MAX) return 'slots';
  if (new Set(slots).size !== slots.length) return 'slots';
  return null;
}

export interface ClanRecord {
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
}

/** A clan's record from its played fights. */
export function clanRecord(
  clanId: string,
  fights: readonly {
    readonly challengerId: string;
    readonly challengedId: string;
    readonly result: FightResult | null;
  }[],
): ClanRecord {
  let wins = 0;
  let losses = 0;
  let draws = 0;
  for (const f of fights) {
    if (!f.result) continue;
    if (f.result === 'draw') draws += 1;
    else if ((f.result === 'challenger') === (f.challengerId === clanId))
      wins += 1;
    else losses += 1;
  }
  return { wins, losses, draws };
}
