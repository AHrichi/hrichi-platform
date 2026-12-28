import type { ArenaThemeId } from '../booking/themes';
import type { ReadyMadeId } from './ready-made';

/**
 * How to dress the arena for each theme with cheap things (ADR-0070), and
 * the ready-made layout that suits it. The words are the team's guides'.
 */
export const DECOR = {
  circus: ['stripes', 'bunting', 'bulbs', 'drum-paint', 'ringmaster'],
  neon: ['tape', 'black-light', 'dark-cloth', 'edge-tape', 'music'],
  space: ['stars', 'foil', 'blue-light', 'silver-drums', 'countdown'],
  jungle: ['camouflage', 'leaves', 'green-light', 'crates', 'sounds'],
} as const satisfies Record<ArenaThemeId, readonly string[]>;
export type DecorId = (typeof DECOR)[ArenaThemeId][number];

export const THEME_ARENA: Readonly<Record<ArenaThemeId, ReadyMadeId>> = {
  circus: 'ring',
  neon: 'zigzag',
  space: 'halls',
  jungle: 'big-top',
};
