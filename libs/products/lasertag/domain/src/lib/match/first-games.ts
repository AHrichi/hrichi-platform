import { MODES, type ModeId } from './log';

/** The games anyone understands at once: the first evenings play these. */
export const FIRST_MODES: readonly ModeId[] = [
  'team-deathmatch',
  'free-for-all',
];

/** What can be played: two games at first, every one once they are open. */
export const modesFor = (open: boolean): readonly ModeId[] =>
  open ? MODES : FIRST_MODES;

/** The games a theme puts first, among those that can be played. */
export function featuredModes(
  featured: readonly ModeId[],
  open: boolean,
): readonly ModeId[] {
  const playable = modesFor(open);
  const found = featured.filter((mode) => playable.includes(mode));
  return found.length > 0 ? found : playable.slice(0, 1);
}
