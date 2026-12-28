import type { ThemeLook } from '../booking/themes';
import type { MatchLog, ModeId, TeamId } from '../match/log';

/**
 * The lobby screen (ADR-0033, P6): a TV in the lobby, driven by the
 * counter's computer. The counter's page sends what is happening over a
 * BroadcastChannel to the lobby window on the same machine (a second
 * screen), so the TV works with no internet and no sign-in, as the hub
 * will do on the venue's own network.
 */
export const LOBBY_CHANNEL = 'barq-lobby';

export interface LobbyLine {
  readonly slot: number;
  readonly name: string;
  readonly team: TeamId;
  readonly tags: number;
}

/** A moment worth shouting about on the big screen. */
export type LobbyCall =
  | { readonly kind: 'first-tag'; readonly name: string }
  | { readonly kind: 'streak'; readonly name: string; readonly count: number }
  | { readonly kind: 'infected'; readonly name: string };

export type LobbyMessage =
  | {
      readonly type: 'idle';
      /** The next slot that still has room, for "next game at 19:00". */
      readonly next: { readonly start: string; readonly seats: number } | null;
    }
  | {
      readonly type: 'live';
      readonly mode: ModeId;
      readonly clockS: number;
      readonly endS: number;
      readonly board: readonly LobbyLine[];
      readonly teamScores: Readonly<Record<string, number>>;
      readonly feed: readonly {
        readonly t: number;
        readonly shooter: string;
        readonly victim: string;
      }[];
      readonly call: LobbyCall | null;
    }
  | {
      readonly type: 'result';
      readonly mode: ModeId;
      readonly winner: string;
      readonly board: readonly LobbyLine[];
      readonly mvp: string | null;
    };

/** What the arena wears (ADR-0070): the TV itself may have no internet. */
export interface LobbyTheme {
  readonly id: string;
  readonly look: ThemeLook;
}

/** What the counter really sends: every message says the theme too. */
export type LobbyNews = LobbyMessage & {
  /** Missing from a counter page opened before themes could be chosen. */
  readonly theme?: LobbyTheme | null;
};

/** Streaks shouted from three tags in a row. */
export const STREAK_CALL = 3;

/**
 * The newest call up to time `t` (ms): the match's first tag, a streak of
 * three or more without being tagged, or an infection. Calls older than
 * four seconds are over.
 */
export function lobbyCall(
  log: MatchLog,
  names: readonly string[],
  t: number,
): LobbyCall | null {
  const streak = new Map<number, number>();
  let first = true;
  let call: { at: number; value: LobbyCall } | null = null;
  for (const e of log.events) {
    if (e[1] > t) break;
    if (e[0] === 'k') {
      const [, at, shooter, victim] = e;
      streak.set(victim, 0);
      const count = (streak.get(shooter) ?? 0) + 1;
      streak.set(shooter, count);
      if (first) {
        call = {
          at,
          value: { kind: 'first-tag', name: names[shooter] ?? '?' },
        };
        first = false;
      } else if (count >= STREAK_CALL) {
        call = {
          at,
          value: { kind: 'streak', name: names[shooter] ?? '?', count },
        };
      }
    } else if (e[0] === 'i') {
      call = {
        at: e[1],
        value: { kind: 'infected', name: names[e[2]] ?? '?' },
      };
    }
  }
  return call && t - call.at <= 4000 ? call.value : null;
}
