import { isArenaTheme } from '@ah/products/lasertag/domain';
import type { BarqCopy } from './copy.en';

/** What a banner says about the theme, the season's or the arena's own. */
export function themeLine(t: BarqCopy, id: string): string {
  if (isArenaTheme(id)) return t.evening.themes[id];
  const names: Readonly<Record<string, string>> = t.themes.names;
  return t.themes.banner(names[id] ?? id);
}
