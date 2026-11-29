/**
 * Weeks and seasons, in UTC. A week starts on Monday; a season is eight
 * weeks from the first season's Monday, so every device and the server
 * agree on what "this week" and "this season" mean without asking anyone.
 * Weekly leaderboards reset on Monday, so a newcomer can top something.
 */
const DAY_MS = 86_400_000;
export const SEASON_WEEKS = 8;
/** Monday 2 November 2026: season 1 begins. */
export const FIRST_SEASON_START = Date.UTC(2026, 10, 2);

export interface Period {
  readonly start: string;
  readonly end: string;
}

export interface Season extends Period {
  readonly number: number;
}

export function weekOf(at: Date): Period & { readonly key: string } {
  const day = Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
  const weekday = (new Date(day).getUTCDay() + 6) % 7;
  const start = day - weekday * DAY_MS;
  return {
    key: new Date(start).toISOString().slice(0, 10),
    start: new Date(start).toISOString(),
    end: new Date(start + 7 * DAY_MS).toISOString(),
  };
}

export function seasonOf(at: Date): Season {
  const length = SEASON_WEEKS * 7 * DAY_MS;
  const index = Math.floor((at.getTime() - FIRST_SEASON_START) / length);
  const start = FIRST_SEASON_START + index * length;
  return {
    number: index + 1,
    start: new Date(start).toISOString(),
    end: new Date(start + length).toISOString(),
  };
}
